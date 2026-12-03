pub mod encryption;
pub mod indexing;
pub mod provenance;
pub mod retrieval;
pub mod storage;

pub use encryption::{EncryptedEnvelope, EncryptionError, EnvelopeCipher, SecretKeyMaterial};
pub use indexing::{Bm25Hit, Bm25Query, Fts5IndexManager, IndexingError, VaultDocumentInput};
pub use provenance::{CheckpointCommitment, MerkleInventory, MerkleRecord};
pub use retrieval::{HybridHit, HybridSearchConfig, HybridSearchRouter, RetrievalError, VectorRecord};
pub use storage::{VaultPool, VaultStorageConfig, VaultStorageError, INIT_MIGRATION_SQL};
