use crate::audit::ledger::{AuditEntry, AuditLedger, LedgerError};
use crate::ipc::spsc_ring::{SpscChannel, SpscConsumer, SpscProducer};
use crate::security::identity::{DeviceIdentity, DEFAULT_AUTHORIZED_UID};
use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};
use tracing::{error, info, warn};

/// GLOBAL-MODE-001 kernel operational fencing states.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum KernelMode {
    Active,
    Restricted,
    Lockdown,
}

/// Static configuration for `LiquidKernel`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KernelConfig {
    pub loopback_addr: String,
    pub authorized_uid: u32,
    pub bearer_token: String,
}

impl Default for KernelConfig {
    fn default() -> Self {
        Self {
            loopback_addr: crate::daemon::DEFAULT_LOOPBACK_ADDR.to_string(),
            authorized_uid: DEFAULT_AUTHORIZED_UID,
            bearer_token: String::new(),
        }
    }
}

/// Telemetry/audit event dispatched through the 64-byte aligned SPSC ring buffer.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KernelEvent {
    pub action: String,
    pub actor: String,
    pub detail: String,
    pub timestamp_ms: u64,
}

/// Public read-only status snapshot returned by the IPC daemon.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KernelStatusSnapshot {
    pub mode: KernelMode,
    pub identity: DeviceIdentity,
    pub ledger_len: usize,
    pub tip_hash: String,
    pub ledger_valid: bool,
}

/// Deterministic kernel state container coordinating identity, fencing mode,
/// hash-chained audit ledger, and SPSC event dispatch.
pub struct LiquidKernel {
    config: KernelConfig,
    identity: DeviceIdentity,
    mode: Mutex<KernelMode>,
    ledger: Mutex<AuditLedger>,
    event_tx: Mutex<SpscProducer<KernelEvent, 1024>>,
    event_rx: Mutex<Option<SpscConsumer<KernelEvent, 1024>>>,
}

impl LiquidKernel {
    pub fn new(config: KernelConfig, identity: DeviceIdentity) -> Arc<Self> {
        let (tx, rx) = SpscChannel::bounded::<KernelEvent, 1024>();
        let mut ledger = AuditLedger::new();
        let boot_event = KernelEvent {
            action: "kernel_boot".to_string(),
            actor: identity.device_id.clone(),
            detail: format!("loopback={} uid={}", config.loopback_addr, config.authorized_uid),
            timestamp_ms: now_ms(),
        };
        if let Err(err) = ledger.append(boot_event.timestamp_ms, &boot_event) {
            error!("Failed to record kernel_boot entry: {}", err);
        }

        info!(
            device_id = %identity.device_id,
            uid = identity.uid,
            "Initialized LiquidKernel"
        );

        Arc::new(Self {
            config,
            identity,
            mode: Mutex::new(KernelMode::Active),
            ledger: Mutex::new(ledger),
            event_tx: Mutex::new(tx),
            event_rx: Mutex::new(Some(rx)),
        })
    }

    pub fn config(&self) -> &KernelConfig {
        &self.config
    }

    pub fn identity(&self) -> &DeviceIdentity {
        &self.identity
    }

    pub fn mode(&self) -> KernelMode {
        *self.mode.lock().expect("mode mutex poisoned")
    }

    /// Takes ownership of the single-consumer SPSC event receiver once.
    pub fn take_event_consumer(&self) -> Option<SpscConsumer<KernelEvent, 1024>> {
        self.event_rx.lock().expect("event_rx mutex poisoned").take()
    }

    /// Transitions `GLOBAL-MODE-001` state and appends a ledger record.
    pub fn transition_mode(&self, next_mode: KernelMode, actor: &str, reason: &str) -> Result<AuditEntry, LedgerError> {
        {
            let mut mode = self.mode.lock().expect("mode mutex poisoned");
            *mode = next_mode;
        }
        warn!(?next_mode, actor, reason, "Kernel mode transition");
        self.record_event("mode_transition", actor, &format!("{:?}: {}", next_mode, reason))
    }

    /// Appends a payload to the hash-chained audit ledger and enqueues it onto the SPSC ring.
    pub fn record_event(
        &self,
        action: &str,
        actor: &str,
        detail: &str,
    ) -> Result<AuditEntry, LedgerError> {
        let event = KernelEvent {
            action: action.to_string(),
            actor: actor.to_string(),
            detail: detail.to_string(),
            timestamp_ms: now_ms(),
        };

        let entry = {
            let mut ledger = self.ledger.lock().expect("ledger mutex poisoned");
            ledger.append(event.timestamp_ms, &event)?.clone()
        };

        if let Ok(mut tx) = self.event_tx.lock() {
            if tx.try_push(event).is_err() {
                warn!("SPSC event ring full; audit entry {} persisted to ledger only", entry.seq);
            }
        }

        Ok(entry)
    }

    /// Verifies the full hash chain; triggers fail-closed Lockdown on tampering.
    pub fn verify_ledger(&self) -> Result<(), LedgerError> {
        let check = {
            let ledger = self.ledger.lock().expect("ledger mutex poisoned");
            ledger.verify_chain()
        };
        if check.is_err() {
            let mut mode = self.mode.lock().expect("mode mutex poisoned");
            *mode = KernelMode::Lockdown;
            error!("Audit ledger verification failed; entering fail-closed LOCKDOWN");
        }
        check
    }

    pub fn status_snapshot(&self) -> KernelStatusSnapshot {
        let ledger = self.ledger.lock().expect("ledger mutex poisoned");
        let ledger_valid = ledger.verify_chain().is_ok();
        let mode = if ledger_valid {
            *self.mode.lock().expect("mode mutex poisoned")
        } else {
            KernelMode::Lockdown
        };
        KernelStatusSnapshot {
            mode,
            identity: self.identity.clone(),
            ledger_len: ledger.len(),
            tip_hash: ledger.tip_hash().to_string(),
            ledger_valid,
        }
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}
