use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MerkleRecord {
    pub record_id: String,
    pub content_sha256: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CheckpointCommitment {
    pub checkpoint_id: String,
    pub checkpoint_seq: u64,
    pub merkle_root: String,
    pub record_count: usize,
    pub audit_tip_hash: String,
    pub created_at_ms: u64,
}

/// Domain-separated SHA-256 Merkle tree commitment builder for Vault record inventories.
pub struct MerkleInventory;

impl MerkleInventory {
    pub fn hash_leaf(record: &MerkleRecord) -> String {
        let mut hasher = Sha256::new();
        hasher.update(b"MERCURY_VAULT_LEAF_V1:");
        hasher.update(record.record_id.as_bytes());
        hasher.update(b"\0");
        hasher.update(record.content_sha256.as_bytes());
        hasher.finalize().iter().map(|b| format!("{:02x}", b)).collect()
    }

    pub fn hash_node(left: &str, right: &str) -> String {
        let mut hasher = Sha256::new();
        hasher.update(b"MERCURY_VAULT_NODE_V1:");
        hasher.update(left.as_bytes());
        hasher.update(b":");
        hasher.update(right.as_bytes());
        hasher.finalize().iter().map(|b| format!("{:02x}", b)).collect()
    }

    /// Computes a canonical domain-separated Merkle root sorted by `record_id`.
    pub fn compute_root(records: &[MerkleRecord]) -> String {
        if records.is_empty() {
            let mut hasher = Sha256::new();
            hasher.update(b"MERCURY_VAULT_EMPTY_V1");
            return hasher.finalize().iter().map(|b| format!("{:02x}", b)).collect();
        }

        let mut sorted: Vec<&MerkleRecord> = records.iter().collect();
        sorted.sort_by(|a, b| a.record_id.cmp(&b.record_id));

        let mut level: Vec<String> = sorted.into_iter().map(Self::hash_leaf).collect();
        while level.len() > 1 {
            let mut next = Vec::with_capacity((level.len() + 1) / 2);
            for pair in level.chunks(2) {
                let left = &pair[0];
                let right = if pair.len() == 2 { &pair[1] } else { &pair[0] };
                next.push(Self::hash_node(left, right));
            }
            level = next;
        }
        level.into_iter().next().expect("non-empty Merkle root")
    }

    pub fn build_commitment(
        checkpoint_id: impl Into<String>,
        checkpoint_seq: u64,
        records: &[MerkleRecord],
        audit_tip_hash: impl Into<String>,
        created_at_ms: u64,
    ) -> CheckpointCommitment {
        CheckpointCommitment {
            checkpoint_id: checkpoint_id.into(),
            checkpoint_seq,
            merkle_root: Self::compute_root(records),
            record_count: records.len(),
            audit_tip_hash: audit_tip_hash.into(),
            created_at_ms,
        }
    }
}
