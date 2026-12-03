use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fmt;

/// 64-character zero genesis anchor per LIQ-LEDGER-CONTRACT-v1.0.
pub const GENESIS_HASH: &str =
    "0000000000000000000000000000000000000000000000000000000000000000";

/// Single hash-chained audit ledger entry.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AuditEntry {
    pub seq: u64,
    pub timestamp_ms: u64,
    pub prev_hash: String,
    pub payload_json: String,
    pub hash: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum LedgerError {
    SequenceMismatch { expected: u64, actual: u64 },
    PrevHashMismatch { seq: u64, expected: String, actual: String },
    DigestMismatch { seq: u64, expected: String, actual: String },
    Serialization(String),
}

impl fmt::Display for LedgerError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            LedgerError::SequenceMismatch { expected, actual } => write!(
                f,
                "Audit sequence mismatch: expected {}, observed {}",
                expected, actual
            ),
            LedgerError::PrevHashMismatch {
                seq,
                expected,
                actual,
            } => write!(
                f,
                "Audit prev_hash break at seq {}: expected {}, observed {}",
                seq, expected, actual
            ),
            LedgerError::DigestMismatch {
                seq,
                expected,
                actual,
            } => write!(
                f,
                "Audit digest tamper detected at seq {}: expected {}, observed {}",
                seq, expected, actual
            ),
            LedgerError::Serialization(msg) => write!(f, "Audit serialization error: {}", msg),
        }
    }
}

impl std::error::Error for LedgerError {}

/// Append-only SHA-256 hash-chained audit ledger.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct AuditLedger {
    entries: Vec<AuditEntry>,
}

impl AuditLedger {
    pub fn new() -> Self {
        Self {
            entries: Vec::new(),
        }
    }

    pub fn len(&self) -> usize {
        self.entries.len()
    }

    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }

    pub fn entries(&self) -> &[AuditEntry] {
        &self.entries
    }

    pub fn tip_hash(&self) -> &str {
        self.entries
            .last()
            .map(|e| e.hash.as_str())
            .unwrap_or(GENESIS_HASH)
    }

    /// Computes `SHA-256(seq || timestamp_ms || prev_hash || payload_json)`.
    pub fn compute_entry_hash(
        seq: u64,
        timestamp_ms: u64,
        prev_hash: &str,
        payload_json: &str,
    ) -> String {
        let mut hasher = Sha256::new();
        hasher.update(seq.to_string().as_bytes());
        hasher.update(b"|");
        hasher.update(timestamp_ms.to_string().as_bytes());
        hasher.update(b"|");
        hasher.update(prev_hash.as_bytes());
        hasher.update(b"|");
        hasher.update(payload_json.as_bytes());
        let digest = hasher.finalize();
        digest.iter().map(|b| format!("{:02x}", b)).collect()
    }

    /// Appends a new serializable event payload onto the hash chain.
    pub fn append<P: Serialize>(
        &mut self,
        timestamp_ms: u64,
        payload: &P,
    ) -> Result<&AuditEntry, LedgerError> {
        let payload_json =
            serde_json::to_string(payload).map_err(|e| LedgerError::Serialization(e.to_string()))?;
        let seq = (self.entries.len() as u64) + 1;
        let prev_hash = self.tip_hash().to_string();
        let hash = Self::compute_entry_hash(seq, timestamp_ms, &prev_hash, &payload_json);

        self.entries.push(AuditEntry {
            seq,
            timestamp_ms,
            prev_hash,
            payload_json,
            hash,
        });
        Ok(self.entries.last().expect("entry just pushed"))
    }

    /// Verifies genesis anchor, sequential indices, prev_hash continuity, and entry hashes.
    pub fn verify_chain(&self) -> Result<(), LedgerError> {
        let mut expected_prev = GENESIS_HASH.to_string();
        for (idx, entry) in self.entries.iter().enumerate() {
            let expected_seq = (idx as u64) + 1;
            if entry.seq != expected_seq {
                return Err(LedgerError::SequenceMismatch {
                    expected: expected_seq,
                    actual: entry.seq,
                });
            }
            if entry.prev_hash != expected_prev {
                return Err(LedgerError::PrevHashMismatch {
                    seq: entry.seq,
                    expected: expected_prev,
                    actual: entry.prev_hash.clone(),
                });
            }
            let recomputed = Self::compute_entry_hash(
                entry.seq,
                entry.timestamp_ms,
                &entry.prev_hash,
                &entry.payload_json,
            );
            if entry.hash != recomputed {
                return Err(LedgerError::DigestMismatch {
                    seq: entry.seq,
                    expected: recomputed,
                    actual: entry.hash.clone(),
                });
            }
            expected_prev = entry.hash.clone();
        }
        Ok(())
    }
}
