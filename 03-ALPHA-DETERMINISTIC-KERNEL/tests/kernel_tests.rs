use alpha_deterministic_kernel::{
    constant_time_eq, AuditLedger, BoundedFrameParser, DaemonError, DeviceIdentity, FrameError,
    IdentityError, IpcCommand, IpcEnvelope, IpcResponse, KernelConfig, KernelDaemon, KernelMode,
    LedgerError, LiquidKernel, PeerCredGuard, SpscChannel, GENESIS_HASH, MAX_FRAME_SIZE,
};
use std::io::Cursor;
use std::sync::Arc;
use tokio::net::{TcpListener, TcpStream};

#[tokio::test]
async fn bounded_frame_parser_accepts_valid_and_rejects_empty_or_oversized() {
    let parser = BoundedFrameParser::default();
    assert_eq!(parser.max_frame_size(), MAX_FRAME_SIZE);

    // Valid JSON frame round-trip
    let mut wire = Vec::new();
    let payload = IpcEnvelope {
        bearer_token: "tok_test".to_string(),
        command: IpcCommand::Ping,
    };
    parser.write_json(&mut wire, &payload).await.expect("write frame");
    let decoded: IpcEnvelope = parser
        .read_json(&mut Cursor::new(&wire))
        .await
        .expect("read frame");
    assert_eq!(decoded.bearer_token, "tok_test");

    // Empty frame rejected
    let zero_prefix = 0u32.to_be_bytes();
    let empty_err = parser
        .read_frame(&mut Cursor::new(&zero_prefix))
        .await
        .expect_err("empty frame must error");
    assert!(matches!(empty_err, FrameError::EmptyFrame));

    // > 16 MiB frame rejected BEFORE allocation
    let too_big_prefix = ((MAX_FRAME_SIZE as u32) + 1).to_be_bytes();
    let big_err = parser
        .read_frame(&mut Cursor::new(&too_big_prefix))
        .await
        .expect_err("oversized frame must error");
    assert!(matches!(big_err, FrameError::FrameTooLarge { .. }));
}

#[test]
fn spsc_ring_enforces_fifo_capacity_and_64_byte_alignment() {
    assert_eq!(
        std::mem::align_of::<alpha_deterministic_kernel::ipc::spsc_ring::CachePadded<usize>>(),
        64
    );

    let (mut tx, mut rx) = SpscChannel::bounded::<u64, 4>();
    assert_eq!(tx.try_push(10), Ok(()));
    assert_eq!(tx.try_push(20), Ok(()));
    assert_eq!(tx.try_push(30), Ok(()));
    // Usable capacity is CAP - 1 = 3
    assert_eq!(tx.try_push(40), Err(40));

    assert_eq!(rx.try_pop(), Some(10));
    assert_eq!(rx.try_pop(), Some(20));
    assert_eq!(tx.try_push(40), Ok(()));
    assert_eq!(rx.try_pop(), Some(30));
    assert_eq!(rx.try_pop(), Some(40));
    assert_eq!(rx.try_pop(), None);
}

#[tokio::test]
async fn peer_cred_guard_and_constant_time_eq_enforce_identity() {
    assert!(constant_time_eq(b"secret_token", b"secret_token"));
    assert!(!constant_time_eq(b"secret_token", b"secret_tokEn"));
    assert!(!constant_time_eq(b"short", b"longer"));

    let guard = PeerCredGuard::default();
    assert_eq!(
        guard.verify_ucred(0, 0, Some(1), "dev", "aa"),
        Err(IdentityError::RootPeerRejected)
    );
    assert_eq!(
        guard.verify_ucred(2000, 2000, Some(2), "dev", "aa"),
        Err(IdentityError::UnauthorizedUid {
            observed_uid: 2000,
            expected_uid: 1000
        })
    );
    assert!(guard.verify_ucred(1000, 1000, Some(3), "dev", "aa").is_ok());

    #[cfg(unix)]
    {
        let (s1, _s2) = TcpStream::connect("127.0.0.1:0")
            .await
            .err()
            .map(|_| tokio::net::UnixStream::pair().expect("unix pair"))
            .unwrap();
        let cred = s1.peer_cred().expect("peer_cred");
        let dynamic_guard = PeerCredGuard::new(cred.uid());
        if cred.uid() == 0 {
            let mut non_root_guard = PeerCredGuard::new(0);
            non_root_guard.reject_root = false;
            assert!(non_root_guard.verify_unix_stream(&s1, "local", "00").is_ok());
        } else {
            assert!(dynamic_guard.verify_unix_stream(&s1, "local", "00").is_ok());
        }
    }
}

#[test]
fn audit_ledger_verifies_chain_and_detects_tampering() {
    let mut ledger = AuditLedger::new();
    assert_eq!(ledger.tip_hash(), GENESIS_HASH);

    ledger.append(100, &"boot").expect("append 1");
    ledger.append(200, &"event").expect("append 2");
    assert_eq!(ledger.len(), 2);
    assert!(ledger.verify_chain().is_ok());

    // Tamper via serialized clone
    let mut json = serde_json::to_value(&ledger).expect("to value");
    json["entries"][0]["payload_json"] = serde_json::Value::String("\"tampered\"".to_string());
    let tampered: AuditLedger = serde_json::from_value(json).expect("from value");
    assert!(matches!(
        tampered.verify_chain(),
        Err(LedgerError::DigestMismatch { seq: 1, .. })
    ));
}

#[tokio::test]
async fn daemon_rejects_non_loopback_and_handles_authenticated_loopback_ipc() {
    let id = DeviceIdentity::new_local("node-alpha", 1000, 1000, "aa".repeat(32));

    // Reject non-loopback bind
    let bad_kernel = LiquidKernel::new(
        KernelConfig {
            loopback_addr: "0.0.0.0:17373".to_string(),
            authorized_uid: 1000,
            bearer_token: "test-bearer-secret".to_string(),
        },
        id.clone(),
    );
    let bad_daemon = KernelDaemon::new(bad_kernel);
    assert!(matches!(
        bad_daemon.bind_loopback().await,
        Err(DaemonError::NonLoopbackBindRejected(_))
    ));

    // Reject empty bearer
    let empty_secret_kernel = LiquidKernel::new(
        KernelConfig {
            loopback_addr: "127.0.0.1:17373".to_string(),
            authorized_uid: 1000,
            bearer_token: "   ".to_string(),
        },
        id.clone(),
    );
    assert!(matches!(
        KernelDaemon::new(empty_secret_kernel).bind_loopback().await,
        Err(DaemonError::EmptyBearerSecret)
    ));

    // Live loopback round-trip on ephemeral 127.0.0.1:0
    let kernel = LiquidKernel::new(
        KernelConfig {
            loopback_addr: "127.0.0.1:0".to_string(),
            authorized_uid: 1000,
            bearer_token: "loopback-secret-17373".to_string(),
        },
        id,
    );
    let daemon = Arc::new(KernelDaemon::new(Arc::clone(&kernel)));
    let listener: TcpListener = daemon.bind_loopback().await.expect("bind loopback");
    let addr = listener.local_addr().unwrap();

    let server_daemon = Arc::clone(&daemon);
    let handle = tokio::spawn(async move {
        for _ in 0..2 {
            let (stream, _) = listener.accept().await.unwrap();
            server_daemon.handle_connection(stream).await.unwrap();
        }
    });

    let parser = BoundedFrameParser::default();

    // 1. Wrong bearer rejected
    let mut client1 = TcpStream::connect(addr).await.unwrap();
    parser
        .write_json(
            &mut client1,
            &IpcEnvelope {
                bearer_token: "wrong-token".to_string(),
                command: IpcCommand::Ping,
            },
        )
        .await
        .unwrap();
    let resp1: IpcResponse = parser.read_json(&mut client1).await.unwrap();
    assert!(!resp1.ok);
    assert_eq!(resp1.error.as_deref(), Some("ERR_UNAUTHORIZED_BEARER"));

    // 2. Valid bearer gets status
    let mut client2 = TcpStream::connect(addr).await.unwrap();
    parser
        .write_json(
            &mut client2,
            &IpcEnvelope {
                bearer_token: "loopback-secret-17373".to_string(),
                command: IpcCommand::Status,
            },
        )
        .await
        .unwrap();
    let resp2: IpcResponse = parser.read_json(&mut client2).await.unwrap();
    assert!(resp2.ok);
    let status = resp2.status.expect("status");
    assert_eq!(status.mode, KernelMode::Active);
    assert!(status.ledger_valid);
    assert_eq!(status.ledger_len, 1);

    handle.await.unwrap();
}
