use crate::indexing::{Bm25Query, Fts5IndexManager, IndexingError};
use crate::storage::{VaultPool, VaultStorageError};
use rusqlite::params;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fmt;

#[derive(Debug)]
pub enum RetrievalError {
    Storage(VaultStorageError),
    Indexing(IndexingError),
    DimensionMismatch { expected: usize, actual: usize },
}

impl fmt::Display for RetrievalError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            RetrievalError::Storage(e) => write!(f, "Retrieval storage error: {}", e),
            RetrievalError::Indexing(e) => write!(f, "Retrieval indexing error: {}", e),
            RetrievalError::DimensionMismatch { expected, actual } => write!(
                f,
                "Embedding dimension mismatch: expected {}, got {}",
                expected, actual
            ),
        }
    }
}

impl std::error::Error for RetrievalError {}

impl From<VaultStorageError> for RetrievalError {
    fn from(err: VaultStorageError) -> Self {
        RetrievalError::Storage(err)
    }
}

impl From<IndexingError> for RetrievalError {
    fn from(err: IndexingError) -> Self {
        RetrievalError::Indexing(err)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VectorRecord {
    pub doc_id: String,
    pub model: String,
    pub vector: Vec<f32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HybridSearchConfig {
    pub rrf_k: f64,
    pub lexical_weight: f64,
    pub vector_weight: f64,
    pub limit: usize,
}

impl Default for HybridSearchConfig {
    fn default() -> Self {
        Self {
            rrf_k: 60.0,
            lexical_weight: 1.0,
            vector_weight: 1.0,
            limit: 10,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HybridHit {
    pub doc_id: String,
    pub rrf_score: f64,
    pub lexical_rank: Option<usize>,
    pub vector_rank: Option<usize>,
    pub cosine_distance: Option<f64>,
    pub snippet: Option<String>,
}

/// Hybrid retrieval router fusing SQLite FTS5 BM25 lexical ranks and cosine vector
/// distances using Reciprocal Rank Fusion (RRF).
pub struct HybridSearchRouter;

impl HybridSearchRouter {
    pub async fn upsert_embedding(
        pool: &VaultPool,
        record: VectorRecord,
    ) -> Result<(), RetrievalError> {
        let dims = record.vector.len() as i64;
        let encoded = serde_json::to_string(&record.vector).unwrap_or_else(|_| "[]".to_string());

        pool.with_writer(move |conn| {
            conn.execute(
                "
                INSERT INTO vault_embeddings (doc_id, model, dims, embedding)
                VALUES (?1, ?2, ?3, ?4)
                ON CONFLICT(doc_id) DO UPDATE SET
                  model = excluded.model,
                  dims = excluded.dims,
                  embedding = excluded.embedding,
                  updated_at = datetime('now')
                ",
                params![record.doc_id, record.model, dims, encoded],
            )?;
            Ok(())
        })
        .await?;

        Ok(())
    }

    pub async fn search_hybrid(
        pool: &VaultPool,
        query_text: &str,
        query_vector: Option<&[f32]>,
        config: HybridSearchConfig,
    ) -> Result<Vec<HybridHit>, RetrievalError> {
        let lexical_hits = if query_text.trim().is_empty() {
            Vec::new()
        } else {
            Fts5IndexManager::search_bm25(pool, Bm25Query::new(query_text, config.limit * 3))
                .await
                .unwrap_or_default()
        };

        let vector_candidates: Vec<(String, f64)> = if let Some(q_vec) = query_vector {
            let stored = pool
                .with_readonly(|conn| {
                    let mut stmt =
                        conn.prepare("SELECT doc_id, embedding FROM vault_embeddings")?;
                    let rows = stmt.query_map([], |row| {
                        let id: String = row.get(0)?;
                        let raw: String = row.get(1)?;
                        Ok((id, raw))
                    })?;
                    let mut out = Vec::new();
                    for r in rows {
                        out.push(r?);
                    }
                    Ok(out)
                })
                .await?;

            let mut scored = Vec::new();
            for (doc_id, raw_json) in stored {
                if let Ok(vec) = serde_json::from_str::<Vec<f32>>(&raw_json) {
                    if vec.len() == q_vec.len() && !vec.is_empty() {
                        let dist = cosine_distance(q_vec, &vec);
                        scored.push((doc_id, dist));
                    }
                }
            }
            scored.sort_by(|a, b| a.1.total_cmp(&b.1));
            scored.truncate(config.limit * 3);
            scored
        } else {
            Vec::new()
        };

        let mut merged: HashMap<String, HybridHit> = HashMap::new();

        for (idx, hit) in lexical_hits.into_iter().enumerate() {
            let rank = idx + 1;
            let contrib = config.lexical_weight / (config.rrf_k + rank as f64);
            let entry = merged.entry(hit.doc_id.clone()).or_insert_with(|| HybridHit {
                doc_id: hit.doc_id,
                rrf_score: 0.0,
                lexical_rank: None,
                vector_rank: None,
                cosine_distance: None,
                snippet: None,
            });
            entry.rrf_score += contrib;
            entry.lexical_rank = Some(rank);
            entry.snippet = Some(hit.snippet);
        }

        for (idx, (doc_id, dist)) in vector_candidates.into_iter().enumerate() {
            let rank = idx + 1;
            let contrib = config.vector_weight / (config.rrf_k + rank as f64);
            let entry = merged.entry(doc_id.clone()).or_insert_with(|| HybridHit {
                doc_id,
                rrf_score: 0.0,
                lexical_rank: None,
                vector_rank: None,
                cosine_distance: None,
                snippet: None,
            });
            entry.rrf_score += contrib;
            entry.vector_rank = Some(rank);
            entry.cosine_distance = Some(dist);
        }

        let mut out: Vec<HybridHit> = merged.into_values().collect();
        out.sort_by(|a, b| b.rrf_score.total_cmp(&a.rrf_score));
        out.truncate(config.limit.max(1));
        Ok(out)
    }
}

/// Computes `1.0 - cosine_similarity(a, b)` in `[0.0, 2.0]`.
pub fn cosine_distance(a: &[f32], b: &[f32]) -> f64 {
    let mut dot = 0.0f64;
    let mut norm_a = 0.0f64;
    let mut norm_b = 0.0f64;
    for (&x, &y) in a.iter().zip(b.iter()) {
        let xf = x as f64;
        let yf = y as f64;
        dot += xf * yf;
        norm_a += xf * xf;
        norm_b += yf * yf;
    }
    let denom = norm_a.sqrt() * norm_b.sqrt();
    if denom <= f64::EPSILON {
        1.0
    } else {
        (1.0 - (dot / denom)).clamp(0.0, 2.0)
    }
}
