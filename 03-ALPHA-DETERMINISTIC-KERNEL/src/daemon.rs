use crate::ipc::framing::{BoundedFrameParser, FrameError};
use crate::kernel::{KernelMode, KernelStatusSnapshot, LiquidKernel};
use crate::security::identity::constant_time_eq;
use serde::{Deserialize, Serialize};
use std::fmt;
use std::net::SocketAddr;
use std::sync::Arc;
use tokio::net::{TcpListener, TcpStream};
use tracing::{error, info, warn};

/// Strict loopback IPC address for the Alpha Deterministic Kernel.
pub const DEFAULT_LOOPBACK_ADDR: &str = "127.0.0.1:17373";

#[derive(Debug)]
pub enum DaemonError {
    NonLoopbackBindRejected(SocketAddr),
    InvalidBindAddress(String),
    EmptyBearerSecret,
    Io(std::io::Error),
    Frame(FrameError),
}

impl fmt::Display for DaemonError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            DaemonError::NonLoopbackBindRejected(addr) => write!(
                f,
                "Refusing to bind IPC daemon to non-loopback address {}",
                addr
            ),
            DaemonError::InvalidBindAddress(s) => write!(f, "Invalid bind address: {}", s),
            DaemonError::EmptyBearerSecret => {
                write!(f, "Fail-closed guard: bearer_token cannot be empty")
            }
            DaemonError::Io(e) => write!(f, "Daemon I/O error: {}", e),
            DaemonError::Frame(e) => write!(f, "Daemon frame error: {}", e),
        }
    }
}

impl std::error::Error for DaemonError {}

impl From<std::io::Error> for DaemonError {
    fn from(e: std::io::Error) -> Self {
        DaemonError::Io(e)
    }
}

impl From<FrameError> for DaemonError {
    fn from(e: FrameError) -> Self {
        DaemonError::Frame(e)
    }
}

/// Wire request envelope transported inside bounded 16 MiB IPC frames.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
pub enum IpcCommand {
    Ping,
    Status,
    RecordEvent {
        action: String,
        actor: String,
        detail: String,
    },
    SetMode {
        mode: KernelMode,
        actor: String,
        reason: String,
    },
    VerifyLedger,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IpcEnvelope {
    pub bearer_token: String,
    pub command: IpcCommand,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IpcResponse {
    pub ok: bool,
    pub error: Option<String>,
    pub status: Option<KernelStatusSnapshot>,
    pub tip_hash: Option<String>,
}

/// Loopback IPC daemon hosting `LiquidKernel` on `127.0.0.1:17373`.
pub struct KernelDaemon {
    kernel: Arc<LiquidKernel>,
    parser: BoundedFrameParser,
}

impl KernelDaemon {
    pub fn new(kernel: Arc<LiquidKernel>) -> Self {
        Self {
            kernel,
            parser: BoundedFrameParser::default(),
        }
    }

    /// Validates that the configured socket address is strictly loopback and a non-empty
    /// Bearer token is provisioned, then binds the TCP listener.
    pub async fn bind_loopback(&self) -> Result<TcpListener, DaemonError> {
        if self.kernel.config().bearer_token.trim().is_empty() {
            return Err(DaemonError::EmptyBearerSecret);
        }

        let raw_addr = &self.kernel.config().loopback_addr;
        let addr: SocketAddr = raw_addr
            .parse()
            .map_err(|_| DaemonError::InvalidBindAddress(raw_addr.clone()))?;

        if !addr.ip().is_loopback() {
            return Err(DaemonError::NonLoopbackBindRejected(addr));
        }

        let listener = TcpListener::bind(addr).await?;
        info!(bind_addr = %addr, "KernelDaemon bound strictly to loopback interface");
        Ok(listener)
    }

    /// Runs the accept loop until a fatal listener error occurs.
    pub async fn serve(self: Arc<Self>) -> Result<(), DaemonError> {
        let listener = self.bind_loopback().await?;
        loop {
            let (stream, peer_addr) = listener.accept().await?;
            if !peer_addr.ip().is_loopback() {
                warn!(%peer_addr, "Dropped non-loopback peer connection");
                continue;
            }
            let daemon = Arc::clone(&self);
            tokio::spawn(async move {
                if let Err(err) = daemon.handle_connection(stream).await {
                    error!(%peer_addr, error = %err, "IPC connection closed with error");
                }
            });
        }
    }

    /// Handles a single bounded-frame request/response exchange on an accepted loopback stream.
    pub async fn handle_connection(&self, mut stream: TcpStream) -> Result<(), DaemonError> {
        let req: IpcEnvelope = self.parser.read_json(&mut stream).await?;
        let expected = self.kernel.config().bearer_token.as_bytes();

        if !constant_time_eq(req.bearer_token.as_bytes(), expected) {
            let denied = IpcResponse {
                ok: false,
                error: Some("ERR_UNAUTHORIZED_BEARER".to_string()),
                status: None,
                tip_hash: None,
            };
            self.parser.write_json(&mut stream, &denied).await?;
            return Ok(());
        }

        let response = match req.command {
            IpcCommand::Ping => IpcResponse {
                ok: true,
                error: None,
                status: None,
                tip_hash: Some(self.kernel.status_snapshot().tip_hash),
            },
            IpcCommand::Status => IpcResponse {
                ok: true,
                error: None,
                status: Some(self.kernel.status_snapshot()),
                tip_hash: None,
            },
            IpcCommand::RecordEvent {
                action,
                actor,
                detail,
            } => {
                if self.kernel.mode() == KernelMode::Lockdown {
                    IpcResponse {
                        ok: false,
                        error: Some("ERR_KERNEL_LOCKDOWN".to_string()),
                        status: None,
                        tip_hash: None,
                    }
                } else {
                    match self.kernel.record_event(&action, &actor, &detail) {
                        Ok(entry) => IpcResponse {
                            ok: true,
                            error: None,
                            status: None,
                            tip_hash: Some(entry.hash),
                        },
                        Err(e) => IpcResponse {
                            ok: false,
                            error: Some(e.to_string()),
                            status: None,
                            tip_hash: None,
                        },
                    }
                }
            }
            IpcCommand::SetMode {
                mode,
                actor,
                reason,
            } => match self.kernel.transition_mode(mode, &actor, &reason) {
                Ok(entry) => IpcResponse {
                    ok: true,
                    error: None,
                    status: Some(self.kernel.status_snapshot()),
                    tip_hash: Some(entry.hash),
                },
                Err(e) => IpcResponse {
                    ok: false,
                    error: Some(e.to_string()),
                    status: None,
                    tip_hash: None,
                },
            },
            IpcCommand::VerifyLedger => match self.kernel.verify_ledger() {
                Ok(()) => IpcResponse {
                    ok: true,
                    error: None,
                    status: Some(self.kernel.status_snapshot()),
                    tip_hash: None,
                },
                Err(e) => IpcResponse {
                    ok: false,
                    error: Some(e.to_string()),
                    status: Some(self.kernel.status_snapshot()),
                    tip_hash: None,
                },
            },
        };

        self.parser.write_json(&mut stream, &response).await?;
        Ok(())
    }
}
