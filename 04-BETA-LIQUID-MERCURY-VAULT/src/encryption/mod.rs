use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fmt;
use zeroize::{Zeroize, ZeroizeOnDrop};

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum EncryptionError {
    InvalidNonce,
    AuthenticationFailed,
    HexDecodeError,
}

impl fmt::Display for EncryptionError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            EncryptionError::InvalidNonce => write!(f, "Envelope nonce must not be empty"),
            EncryptionError::AuthenticationFailed => {
                write!(f, "Envelope authentication MAC mismatch (tamper or wrong key)")
            }
            EncryptionError::HexDecodeError => write!(f, "Malformed hex encoding in envelope"),
        }
    }
}

impl std::error::Error for EncryptionError {}

/// Sensitive 32-byte key wrapper automatically scrubbed via `zeroize` on drop.
#[derive(Clone, Zeroize, ZeroizeOnDrop)]
pub struct SecretKeyMaterial {
    pub key_id: String,
    key_bytes: [u8; 32],
}

impl SecretKeyMaterial {
    pub fn from_raw(key_id: impl Into<String>, key_bytes: [u8; 32]) -> Self {
        Self {
            key_id: key_id.into(),
            key_bytes,
        }
    }

    pub fn derive_from_passphrase(key_id: impl Into<String>, passphrase: &mut String) -> Self {
        let mut hasher = Sha256::new();
        hasher.update(b"LIQUID_MERCURY_VAULT_KEY_V1:");
        hasher.update(passphrase.as_bytes());
        let digest = hasher.finalize();
        passphrase.zeroize();

        let mut key_bytes = [0u8; 32];
        key_bytes.copy_from_slice(&digest);
        Self {
            key_id: key_id.into(),
            key_bytes,
        }
    }

    pub fn key_bytes(&self) -> &[u8; 32] {
        &self.key_bytes
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EncryptedEnvelope {
    pub key_id: String,
    pub nonce_hex: String,
    pub ciphertext_hex: String,
    pub mac_hex: String,
}

/// Authenticated envelope encryption utility with explicit `zeroize` buffer scrubbing.
pub struct EnvelopeCipher;

impl EnvelopeCipher {
    /// Seals plaintext bytes using a domain-separated SHA-256 CTR keystream and keyed MAC.
    /// Scrubs temporary keystream and sensitive buffers with `zeroize` before returning.
    pub fn seal(
        key: &SecretKeyMaterial,
        nonce: &[u8],
        plaintext: &mut Vec<u8>,
    ) -> Result<EncryptedEnvelope, EncryptionError> {
        if nonce.is_empty() {
            return Err(EncryptionError::InvalidNonce);
        }

        let mut ciphertext = vec![0u8; plaintext.len()];
        let mut stream = derive_keystream(key.key_bytes(), nonce, plaintext.len());
        for i in 0..plaintext.len() {
            ciphertext[i] = plaintext[i] ^ stream[i];
        }
        stream.zeroize();
        plaintext.zeroize();

        let mac = compute_mac(key.key_bytes(), &key.key_id, nonce, &ciphertext);

        Ok(EncryptedEnvelope {
            key_id: key.key_id.clone(),
            nonce_hex: to_hex(nonce),
            ciphertext_hex: to_hex(&ciphertext),
            mac_hex: to_hex(&mac),
        })
    }

    /// Verifies envelope MAC in constant time and unseals plaintext.
    pub fn unseal(
        key: &SecretKeyMaterial,
        envelope: &EncryptedEnvelope,
    ) -> Result<Vec<u8>, EncryptionError> {
        let nonce = from_hex(&envelope.nonce_hex)?;
        let ciphertext = from_hex(&envelope.ciphertext_hex)?;
        let expected_mac = from_hex(&envelope.mac_hex)?;

        let computed_mac = compute_mac(key.key_bytes(), &envelope.key_id, &nonce, &ciphertext);
        if !constant_time_eq(&computed_mac, &expected_mac) {
            return Err(EncryptionError::AuthenticationFailed);
        }

        let mut stream = derive_keystream(key.key_bytes(), &nonce, ciphertext.len());
        let mut plaintext = vec![0u8; ciphertext.len()];
        for i in 0..ciphertext.len() {
            plaintext[i] = ciphertext[i] ^ stream[i];
        }
        stream.zeroize();
        Ok(plaintext)
    }
}

fn derive_keystream(key: &[u8; 32], nonce: &[u8], len: usize) -> Vec<u8> {
    let mut out = Vec::with_capacity(len);
    let mut counter: u64 = 0;
    while out.len() < len {
        let mut hasher = Sha256::new();
        hasher.update(b"VAULT_STREAM_V1:");
        hasher.update(key);
        hasher.update(nonce);
        hasher.update(counter.to_be_bytes());
        let block = hasher.finalize();
        let take = (len - out.len()).min(block.len());
        out.extend_from_slice(&block[..take]);
        counter += 1;
    }
    out
}

fn compute_mac(key: &[u8; 32], key_id: &str, nonce: &[u8], ciphertext: &[u8]) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(b"VAULT_MAC_V1:");
    hasher.update(key);
    hasher.update(key_id.as_bytes());
    hasher.update(b"|");
    hasher.update(nonce);
    hasher.update(b"|");
    hasher.update(ciphertext);
    let digest = hasher.finalize();
    let mut mac = [0u8; 32];
    mac.copy_from_slice(&digest);
    mac
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (&x, &y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn to_hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{:02x}", b)).collect()
}

fn from_hex(s: &str) -> Result<Vec<u8>, EncryptionError> {
    if s.len() % 2 != 0 {
        return Err(EncryptionError::HexDecodeError);
    }
    let mut out = Vec::with_capacity(s.len() / 2);
    for chunk in s.as_bytes().chunks_exact(2) {
        let pair = std::str::from_utf8(chunk).map_err(|_| EncryptionError::HexDecodeError)?;
        let byte = u8::from_str_radix(pair, 16).map_err(|_| EncryptionError::HexDecodeError)?;
        out.push(byte);
    }
    Ok(out)
}
