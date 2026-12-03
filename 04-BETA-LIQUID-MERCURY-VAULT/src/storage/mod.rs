use rusqlite::hooks::{AuthAction, AuthContext, Authorization};
use rusqlite::{Connection, OpenFlags};
use serde::{Deserialize, Serialize};
use std::fmt;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tokio::sync::{Mutex, Semaphore};

/// Embedded canonical schema migration (`001_init.sql`).
pub const INIT_MIGRATION_SQL: &str = include_str!("../../databases/migrations/001_init.sql");

#[derive(Debug)]
pub enum VaultStorageError {
    Sqlite(rusqlite::Error),
    PoolClosed,
    InvalidPath(String),
}

impl fmt::Display for VaultStorageError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            VaultStorageError::Sqlite(e) => write!(f, "Vault SQLite error: {}", e),
            VaultStorageError::PoolClosed => write!(f, "Vault connection pool is closed"),
            VaultStorageError::InvalidPath(p) => write!(f, "Invalid vault database path: {}", p),
        }
    }
}

impl std::error::Error for VaultStorageError {}

impl From<rusqlite::Error> for VaultStorageError {
    fn from(err: rusqlite::Error) -> Self {
        VaultStorageError::Sqlite(err)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VaultStorageConfig {
    pub db_path: PathBuf,
    pub max_read_connections: usize,
    pub busy_timeout_ms: u64,
    pub wal_mode: bool,
}

impl Default for VaultStorageConfig {
    fn default() -> Self {
        Self {
            db_path: PathBuf::from(".liquid_mercury_vault.db"),
            max_read_connections: 4,
            busy_timeout_ms: 5_000,
            wal_mode: true,
        }
    }
}

/// Async SQLite connection pool managing a serialized WAL writer handle and bounded
/// read-only query connections constrained by a VDBE authorizer.
pub struct VaultPool {
    config: VaultStorageConfig,
    writer: Arc<Mutex<Connection>>,
    read_permits: Arc<Semaphore>,
}

impl VaultPool {
    /// Opens the vault SQLite database, enforces WAL pragmas, and runs `001_init.sql`.
    pub async fn open(config: VaultStorageConfig) -> Result<Self, VaultStorageError> {
        let writer_cfg = config.clone();
        let conn = tokio::task::spawn_blocking(move || -> Result<Connection, VaultStorageError> {
            let c = Connection::open(&writer_cfg.db_path)?;
            Self::configure_writer_pragmas(&c, &writer_cfg)?;
            c.execute_batch(INIT_MIGRATION_SQL)?;
            Ok(c)
        })
        .await
        .map_err(|_| VaultStorageError::PoolClosed)??;

        let max_reads = config.max_read_connections.max(1);
        Ok(Self {
            config,
            writer: Arc::new(Mutex::new(conn)),
            read_permits: Arc::new(Semaphore::new(max_reads)),
        })
    }

    /// Opens an in-memory WAL-emulated vault pool (ideal for isolated unit testing).
    pub fn open_in_memory() -> Result<Self, VaultStorageError> {
        let cfg = VaultStorageConfig {
            db_path: PathBuf::from(":memory:"),
            max_read_connections: 1,
            busy_timeout_ms: 2_000,
            wal_mode: false,
        };
        let conn = Connection::open_in_memory()?;
        Self::configure_writer_pragmas(&conn, &cfg)?;
        conn.execute_batch(INIT_MIGRATION_SQL)?;
        Ok(Self {
            config: cfg,
            writer: Arc::new(Mutex::new(conn)),
            read_permits: Arc::new(Semaphore::new(1)),
        })
    }

    pub fn db_path(&self) -> &Path {
        &self.config.db_path
    }

    fn configure_writer_pragmas(
        conn: &Connection,
        cfg: &VaultStorageConfig,
    ) -> Result<(), VaultStorageError> {
        conn.busy_timeout(std::time::Duration::from_millis(cfg.busy_timeout_ms))?;
        let journal = if cfg.wal_mode {
            "PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;"
        } else {
            ""
        };
        conn.execute_batch(&format!(
            "
            {journal}
            PRAGMA foreign_keys = ON;
            PRAGMA temp_store = MEMORY;
            "
        ))?;
        Ok(())
    }

    /// Executes an exclusive write closure against the serialized WAL writer handle.
    pub async fn with_writer<F, R>(&self, f: F) -> Result<R, VaultStorageError>
    where
        F: FnOnce(&mut Connection) -> Result<R, VaultStorageError> + Send + 'static,
        R: Send + 'static,
    {
        let mut guard = self.writer.lock().await;
        f(&mut guard)
    }

    /// Executes a read-only query under semaphore backpressure.
    /// For file-backed vaults, opens a dedicated hardened `SQLITE_OPEN_READ_ONLY` handle
    /// protected by a fail-closed VDBE authorizer (`Select`/`Read`/`Function` only).
    pub async fn with_readonly<F, R>(&self, f: F) -> Result<R, VaultStorageError>
    where
        F: FnOnce(&Connection) -> Result<R, VaultStorageError> + Send + 'static,
        R: Send + 'static,
    {
        let _permit = self
            .read_permits
            .acquire()
            .await
            .map_err(|_| VaultStorageError::PoolClosed)?;

        if self.config.db_path == Path::new(":memory:") {
            let guard = self.writer.lock().await;
            return f(&guard);
        }

        let path = self.config.db_path.clone();
        let timeout_ms = self.config.busy_timeout_ms;
        tokio::task::spawn_blocking(move || -> Result<R, VaultStorageError> {
            let conn = Connection::open_with_flags(
                path,
                OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
            )?;
            conn.busy_timeout(std::time::Duration::from_millis(timeout_ms))?;
            conn.execute_batch("PRAGMA query_only = ON; PRAGMA foreign_keys = ON;")?;
            install_readonly_vdbe_authorizer(&conn)?;
            f(&conn)
        })
        .await
        .map_err(|_| VaultStorageError::PoolClosed)?
    }
}

/// Fail-closed SQLite VDBE authorizer enforcing read-only Vault Query Plane access.
pub fn install_readonly_vdbe_authorizer(conn: &Connection) -> rusqlite::Result<()> {
    // Enforce query_only and attach FTS5 virtual table handle before installing the
    // VDBE authorizer (SQLite FTS5 xConnect runs internal `sqlite_master` declaration
    // checks once per connection on initial virtual-table attachment).
    conn.execute_batch("PRAGMA query_only = ON; PRAGMA foreign_keys = ON;")?;
    let _ = conn.execute_batch("SELECT rowid FROM vault_fts LIMIT 0;");

    conn.authorizer(Some(|ctx: AuthContext<'_>| match ctx.action {
        AuthAction::Select { .. }
        | AuthAction::Read { .. }
        | AuthAction::Function { .. }
        | AuthAction::Recursive { .. }
        | AuthAction::Transaction { .. }
        | AuthAction::Savepoint { .. } => Authorization::Allow,
        // FTS5 reads `PRAGMA data_version` (value = None) to sync its segment cache across WAL writes.
        AuthAction::Pragma {
            pragma_name,
            pragma_value: None,
        } if pragma_name.eq_ignore_ascii_case("data_version") => Authorization::Allow,
        _ => Authorization::Deny,
    }));
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::encryption::{EncryptedEnvelope, EnvelopeCipher, SecretKeyMaterial};
    use crate::indexing::{Bm25Query, Fts5IndexManager, VaultDocumentInput};
    use crate::provenance::{MerkleInventory, MerkleRecord};
    use crate::retrieval::{HybridSearchConfig, HybridSearchRouter, VectorRecord};

    #[tokio::test]
    async fn file_backed_wal_and_readonly_vdbe_authorizer_work_together() {
        let nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let db_path = std::env::temp_dir().join(format!("mercury_vault_test_{nanos}.db"));
        let cfg = VaultStorageConfig {
            db_path: db_path.clone(),
            max_read_connections: 2,
            busy_timeout_ms: 2_000,
            wal_mode: true,
        };

        let pool = VaultPool::open(cfg).await.expect("open file-backed vault");

        let sha = Fts5IndexManager::upsert_document(
            &pool,
            VaultDocumentInput {
                doc_id: "doc_1".to_string(),
                title: "Sovereign Substrate".to_string(),
                heading: "Rule S4".to_string(),
                body: "VDBE authorizer blocks mutations on readonly vault handles".to_string(),
                source: Some("docs/SOVEREIGN_SUBSTRATE.md".to_string()),
                source_type: "spec".to_string(),
            },
        )
        .await
        .expect("upsert document");
        assert_eq!(sha.len(), 64);

        // Read-only VDBE handle: SELECT succeeds (and PRAGMA query_only=ON succeeded before locking)
        let count: i64 = pool
            .with_readonly(|conn| {
                Ok(conn.query_row("SELECT COUNT(*) FROM vault_docs", [], |r| r.get(0))?)
            })
            .await
            .expect("readonly select");
        assert_eq!(count, 1);

        // Read-only VDBE handle: INSERT must be denied
        let insert_res = pool
            .with_readonly(|conn| {
                conn.execute(
                    "INSERT INTO vault_docs (doc_id, content_sha256) VALUES ('evil', '00')",
                    [],
                )?;
                Ok(())
            })
            .await;
        assert!(insert_res.is_err(), "INSERT must be denied on readonly handle");

        // Read-only VDBE handle: UPDATE must be denied
        let update_res = pool
            .with_readonly(|conn| {
                conn.execute(
                    "UPDATE vault_docs SET title = 'tampered' WHERE doc_id = 'doc_1'",
                    [],
                )?;
                Ok(())
            })
            .await;
        assert!(update_res.is_err(), "UPDATE must be denied on readonly handle");

        // Read-only VDBE handle: PRAGMA must be denied after authorizer lock
        let pragma_res = pool
            .with_readonly(|conn| {
                conn.execute_batch("PRAGMA query_only = OFF;")?;
                Ok(())
            })
            .await;
        assert!(pragma_res.is_err(), "PRAGMA must be denied after VDBE lock");

        // Read-only VDBE handle: ATTACH must be denied
        let attach_res = pool
            .with_readonly(|conn| {
                conn.execute_batch("ATTACH DATABASE ':memory:' AS evil;")?;
                Ok(())
            })
            .await;
        assert!(attach_res.is_err(), "ATTACH must be denied on readonly handle");

        // FTS5 BM25 + Hybrid vector search
        let hits = Fts5IndexManager::search_bm25(&pool, Bm25Query::new("VDBE authorizer", 5))
            .await
            .expect("bm25 search");
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].doc_id, "doc_1");

        HybridSearchRouter::upsert_embedding(
            &pool,
            VectorRecord {
                doc_id: "doc_1".to_string(),
                model: "test-embed".to_string(),
                vector: vec![1.0, 0.0, 0.0],
            },
        )
        .await
        .expect("upsert embedding");

        let hybrid = HybridSearchRouter::search_hybrid(
            &pool,
            "Sovereign",
            Some(&[1.0, 0.0, 0.0]),
            HybridSearchConfig::default(),
        )
        .await
        .expect("hybrid search");
        assert_eq!(hybrid.len(), 1);
        assert_eq!(hybrid[0].doc_id, "doc_1");

        drop(pool);
        let _ = std::fs::remove_file(&db_path);
        let _ = std::fs::remove_file(db_path.with_extension("db-wal"));
        let _ = std::fs::remove_file(db_path.with_extension("db-shm"));
    }

    #[test]
    fn encryption_zeroize_and_merkle_provenance_roundtrip() {
        let mut passphrase = "oracle-vault-secret".to_string();
        let key = SecretKeyMaterial::derive_from_passphrase("vk_1", &mut passphrase);
        assert!(passphrase.is_empty());

        let mut plaintext = b"deterministic-secret-payload".to_vec();
        let mut env = EnvelopeCipher::seal(&key, b"nonce_01", &mut plaintext).expect("seal");
        assert!(plaintext.iter().all(|&b| b == 0));

        let unsealed = EnvelopeCipher::unseal(&key, &env).expect("unseal");
        assert_eq!(unsealed, b"deterministic-secret-payload");

        env.ciphertext_hex = "ff".repeat(28);
        assert!(EnvelopeCipher::unseal(&key, &env).is_err());

        let r1 = vec![
            MerkleRecord {
                record_id: "b".to_string(),
                content_sha256: "22".repeat(32),
            },
            MerkleRecord {
                record_id: "a".to_string(),
                content_sha256: "11".repeat(32),
            },
        ];
        let r2 = vec![r1[1].clone(), r1[0].clone()];
        assert_eq!(MerkleInventory::compute_root(&r1), MerkleInventory::compute_root(&r2));
    }

    #[tokio::test]
    async fn schema_tables_for_secrets_audit_and_checkpoints_roundtrip() {
        let pool = VaultPool::open_in_memory().expect("open in-memory vault");
        let mut passphrase = "vault-schema-passphrase".to_string();
        let key = SecretKeyMaterial::derive_from_passphrase("vk_schema", &mut passphrase);
        let mut plaintext = b"api_secret_payload".to_vec();
        let env = EnvelopeCipher::seal(&key, b"nonce_schema", &mut plaintext).expect("seal");

        let commitment = MerkleInventory::build_commitment(
            "ckpt_001",
            1,
            &[MerkleRecord {
                record_id: "doc_1".to_string(),
                content_sha256: "aa".repeat(32),
            }],
            "bb".repeat(32),
            1_700_000_000_000,
        );

        let env_clone = env.clone();
        let ckpt_clone = commitment.clone();
        pool.with_writer(move |conn| {
            conn.execute(
                "INSERT INTO vault_secrets (secret_id, key_id, nonce_hex, ciphertext_hex, mac_hex) VALUES (?1, ?2, ?3, ?4, ?5)",
                rusqlite::params![
                    "sec_1",
                    env_clone.key_id,
                    env_clone.nonce_hex,
                    env_clone.ciphertext_hex,
                    env_clone.mac_hex,
                ],
            )?;
            conn.execute(
                "INSERT INTO audit_log (seq, timestamp_ms, prev_hash, payload_json, entry_hash) VALUES (?1, ?2, ?3, ?4, ?5)",
                rusqlite::params![1i64, 1_700_000_000_000i64, "0".repeat(64), "{\"op\":\"seal\"}", "bb".repeat(32)],
            )?;
            conn.execute(
                "INSERT INTO checkpoint_metadata (checkpoint_id, checkpoint_seq, merkle_root, record_count, audit_tip_hash, created_at_ms) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                rusqlite::params![
                    ckpt_clone.checkpoint_id,
                    ckpt_clone.checkpoint_seq as i64,
                    ckpt_clone.merkle_root,
                    ckpt_clone.record_count as i64,
                    ckpt_clone.audit_tip_hash,
                    ckpt_clone.created_at_ms as i64,
                ],
            )?;
            Ok(())
        })
        .await
        .expect("write schema rows");

        let (loaded_env, loaded_root): (EncryptedEnvelope, String) = pool
            .with_readonly(|conn| {
                let loaded_env = conn.query_row(
                    "SELECT key_id, nonce_hex, ciphertext_hex, mac_hex FROM vault_secrets WHERE secret_id = 'sec_1'",
                    [],
                    |r| {
                        Ok(EncryptedEnvelope {
                            key_id: r.get(0)?,
                            nonce_hex: r.get(1)?,
                            ciphertext_hex: r.get(2)?,
                            mac_hex: r.get(3)?,
                        })
                    },
                )?;
                let loaded_root: String = conn.query_row(
                    "SELECT merkle_root FROM checkpoint_metadata WHERE checkpoint_seq = 1",
                    [],
                    |r| r.get(0),
                )?;
                Ok((loaded_env, loaded_root))
            })
            .await
            .expect("read schema rows");

        assert_eq!(EnvelopeCipher::unseal(&key, &loaded_env).expect("unseal"), b"api_secret_payload");
        assert_eq!(loaded_root, commitment.merkle_root);
    }
}

