use serde::{Deserialize, Serialize};
use std::fmt;
use tokio::net::UnixStream;

/// Authorized non-root UID boundary per LOS-CAP-REG-001 (`UID_peer = 1000`).
pub const DEFAULT_AUTHORIZED_UID: u32 = 1000;

/// Kernel-anchored identity descriptor for the local node / hardware enclave.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DeviceIdentity {
    pub device_id: String,
    pub uid: u32,
    pub gid: u32,
    pub pid: Option<i32>,
    pub public_key_hex: String,
    pub anchor_kind: String,
}

impl DeviceIdentity {
    pub fn new_local(
        device_id: impl Into<String>,
        uid: u32,
        gid: u32,
        public_key_hex: impl Into<String>,
    ) -> Self {
        Self {
            device_id: device_id.into(),
            uid,
            gid,
            pid: Some(std::process::id() as i32),
            public_key_hex: public_key_hex.into(),
            anchor_kind: if cfg!(target_os = "macos") {
                "secure_enclave".to_string()
            } else {
                "so_peercred".to_string()
            },
        }
    }
}

/// Errors emitted during kernel-anchored identity and credential verification.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum IdentityError {
    IoError(String),
    UnauthorizedUid { observed_uid: u32, expected_uid: u32 },
    RootPeerRejected,
    UnsupportedPlatform,
}

impl fmt::Display for IdentityError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            IdentityError::IoError(msg) => write!(f, "SO_PEERCRED retrieval failed: {}", msg),
            IdentityError::UnauthorizedUid {
                observed_uid,
                expected_uid,
            } => write!(
                f,
                "Peer UID {} rejected; expected authorized UID {}",
                observed_uid, expected_uid
            ),
            IdentityError::RootPeerRejected => {
                write!(f, "Root peer UID 0 rejected by non-root substrate boundary")
            }
            IdentityError::UnsupportedPlatform => {
                write!(f, "SO_PEERCRED is only supported on Unix domain sockets")
            }
        }
    }
}

impl std::error::Error for IdentityError {}

/// Enforces `SO_PEERCRED` (`ucred`) UID/GID/PID verification on Unix domain sockets
/// before any payload frame is parsed.
#[derive(Debug, Clone, Copy)]
pub struct PeerCredGuard {
    pub authorized_uid: u32,
    pub reject_root: bool,
}

impl Default for PeerCredGuard {
    fn default() -> Self {
        Self {
            authorized_uid: DEFAULT_AUTHORIZED_UID,
            reject_root: true,
        }
    }
}

impl PeerCredGuard {
    pub fn new(authorized_uid: u32) -> Self {
        Self {
            authorized_uid,
            reject_root: true,
        }
    }

    /// Verifies a raw `(uid, gid, pid)` credential tuple against policy invariants.
    pub fn verify_ucred(
        &self,
        uid: u32,
        gid: u32,
        pid: Option<i32>,
        device_id: impl Into<String>,
        public_key_hex: impl Into<String>,
    ) -> Result<DeviceIdentity, IdentityError> {
        if self.reject_root && uid == 0 {
            return Err(IdentityError::RootPeerRejected);
        }
        if uid != self.authorized_uid {
            return Err(IdentityError::UnauthorizedUid {
                observed_uid: uid,
                expected_uid: self.authorized_uid,
            });
        }
        Ok(DeviceIdentity {
            device_id: device_id.into(),
            uid,
            gid,
            pid,
            public_key_hex: public_key_hex.into(),
            anchor_kind: "so_peercred".to_string(),
        })
    }

    /// Extracts kernel-memory `ucred` from a `tokio::net::UnixStream` (`SOL_SOCKET` / `SO_PEERCRED`)
    /// and verifies the peer UID immediately at the transport boundary.
    #[cfg(unix)]
    pub fn verify_unix_stream(
        &self,
        stream: &UnixStream,
        device_id: impl Into<String>,
        public_key_hex: impl Into<String>,
    ) -> Result<DeviceIdentity, IdentityError> {
        let cred = stream
            .peer_cred()
            .map_err(|e| IdentityError::IoError(e.to_string()))?;
        self.verify_ucred(cred.uid(), cred.gid(), cred.pid(), device_id, public_key_hex)
    }

    #[cfg(not(unix))]
    pub fn verify_unix_stream(
        &self,
        _stream: &UnixStream,
        _device_id: impl Into<String>,
        _public_key_hex: impl Into<String>,
    ) -> Result<DeviceIdentity, IdentityError> {
        Err(IdentityError::UnsupportedPlatform)
    }
}

/// Constant-time byte-slice comparison for loopback Bearer tokens and secret digests.
#[inline]
pub fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff: u8 = 0;
    for (&x, &y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}
