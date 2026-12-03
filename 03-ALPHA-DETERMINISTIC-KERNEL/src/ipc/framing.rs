use serde::de::DeserializeOwned;
use serde::Serialize;
use std::fmt;
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt};

/// Rigid 16 MiB frame ceiling per Liquid OS Sovereign Substrate specification.
pub const MAX_FRAME_SIZE: usize = 16 * 1024 * 1024;

/// Errors raised during bounded 4-byte length-prefixed frame parsing or serialization.
#[derive(Debug)]
pub enum FrameError {
    Io(std::io::Error),
    EmptyFrame,
    FrameTooLarge { declared_size: usize, max_size: usize },
    Json(serde_json::Error),
}

impl fmt::Display for FrameError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            FrameError::Io(err) => write!(f, "IPC frame I/O error: {}", err),
            FrameError::EmptyFrame => write!(f, "IPC frame length prefix is zero (empty frame rejected)"),
            FrameError::FrameTooLarge {
                declared_size,
                max_size,
            } => write!(
                f,
                "IPC frame size {} bytes exceeds MAX_FRAME_SIZE ({} bytes)",
                declared_size, max_size
            ),
            FrameError::Json(err) => write!(f, "IPC JSON codec error: {}", err),
        }
    }
}

impl std::error::Error for FrameError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            FrameError::Io(err) => Some(err),
            FrameError::Json(err) => Some(err),
            _ => None,
        }
    }
}

impl From<std::io::Error> for FrameError {
    fn from(err: std::io::Error) -> Self {
        FrameError::Io(err)
    }
}

impl From<serde_json::Error> for FrameError {
    fn from(err: serde_json::Error) -> Self {
        FrameError::Json(err)
    }
}

/// Bounded length-prefixed frame parser (`[4-byte BE u32 length][payload <= 16 MiB]`).
/// Rejects empty or oversized frames before allocating payload memory.
#[derive(Debug, Clone, Copy)]
pub struct BoundedFrameParser {
    max_frame_size: usize,
}

impl Default for BoundedFrameParser {
    fn default() -> Self {
        Self {
            max_frame_size: MAX_FRAME_SIZE,
        }
    }
}

impl BoundedFrameParser {
    pub fn new(max_frame_size: usize) -> Self {
        Self {
            max_frame_size: max_frame_size.min(MAX_FRAME_SIZE).max(1),
        }
    }

    pub fn max_frame_size(&self) -> usize {
        self.max_frame_size
    }

    /// Reads one length-prefixed frame from an async reader.
    pub async fn read_frame<R>(&self, reader: &mut R) -> Result<Vec<u8>, FrameError>
    where
        R: AsyncRead + Unpin,
    {
        let mut prefix = [0u8; 4];
        reader.read_exact(&mut prefix).await?;
        let declared_size = u32::from_be_bytes(prefix) as usize;

        if declared_size == 0 {
            return Err(FrameError::EmptyFrame);
        }
        if declared_size > self.max_frame_size {
            return Err(FrameError::FrameTooLarge {
                declared_size,
                max_size: self.max_frame_size,
            });
        }

        let mut buf = vec![0u8; declared_size];
        reader.read_exact(&mut buf).await?;
        Ok(buf)
    }

    /// Reads and deserializes a JSON payload inside a bounded frame.
    pub async fn read_json<R, T>(&self, reader: &mut R) -> Result<T, FrameError>
    where
        R: AsyncRead + Unpin,
        T: DeserializeOwned,
    {
        let raw = self.read_frame(reader).await?;
        Ok(serde_json::from_slice(&raw)?)
    }

    /// Writes a length-prefixed raw frame after validating the 16 MiB ceiling.
    pub async fn write_frame<W>(&self, writer: &mut W, payload: &[u8]) -> Result<(), FrameError>
    where
        W: AsyncWrite + Unpin,
    {
        let len = payload.len();
        if len == 0 {
            return Err(FrameError::EmptyFrame);
        }
        if len > self.max_frame_size {
            return Err(FrameError::FrameTooLarge {
                declared_size: len,
                max_size: self.max_frame_size,
            });
        }

        let prefix = (len as u32).to_be_bytes();
        writer.write_all(&prefix).await?;
        writer.write_all(payload).await?;
        writer.flush().await?;
        Ok(())
    }

    /// Serializes a value to JSON and transmits it inside a bounded frame.
    pub async fn write_json<W, T>(&self, writer: &mut W, value: &T) -> Result<(), FrameError>
    where
        W: AsyncWrite + Unpin,
        T: Serialize,
    {
        let encoded = serde_json::to_vec(value)?;
        self.write_frame(writer, &encoded).await
    }
}
