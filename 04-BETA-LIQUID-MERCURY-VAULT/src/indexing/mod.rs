use crate::storage::{VaultPool, VaultStorageError};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fmt;

#[derive(Debug)]
pub enum IndexingError {
    Storage(VaultStorageError),
    Sqlite(rusqlite::Error),
    EmptyQuery,
}

impl fmt::Display for IndexingError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            IndexingError::Storage(e) => write!(f, "Indexing storage error: {}", e),
            IndexingError::Sqlite(e) => write!(f, "Indexing SQLite error: {}", e),
            IndexingError::EmptyQuery => write!(f, "FTS5 query contains no searchable tokens"),
        }
    }
}

impl std::error::Error for IndexingError {}

impl From<VaultStorageError> for IndexingError {
    fn from(err: VaultStorageError) -> Self {
        IndexingError::Storage(err)
    }
}

impl From<rusqlite::Error> for IndexingError {
    fn from(err: rusqlite::Error) -> Self {
        IndexingError::Sqlite(err)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VaultDocumentInput {
    pub doc_id: String,
    pub title: String,
    pub heading: String,
    pub body: String,
    pub source: Option<String>,
    pub source_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Bm25Hit {
    pub doc_id: String,
    pub title: String,
    pub heading: String,
    pub source: Option<String>,
    pub bm25_score: f64,
    pub snippet: String,
}

/// Parameterized FTS5 + BM25 query builder with weighted columns `(title, heading, body)`.
#[derive(Debug, Clone)]
pub struct Bm25Query {
    pub raw_query: String,
    pub title_weight: f64,
    pub heading_weight: f64,
    pub body_weight: f64,
    pub limit: usize,
}

impl Bm25Query {
    pub fn new(raw_query: impl Into<String>, limit: usize) -> Self {
        Self {
            raw_query: raw_query.into(),
            title_weight: 5.0,
            heading_weight: 2.5,
            body_weight: 1.0,
            limit: limit.clamp(1, 250),
        }
    }

    /// Normalizes free-text input into safe double-quoted FTS5 MATCH terms joined by OR/AND.
    pub fn build_match_expression(&self) -> Result<String, IndexingError> {
        let terms: Vec<String> = self
            .raw_query
            .split(|c: char| !c.is_alphanumeric() && c != '_' && c != '-')
            .map(str::trim)
            .filter(|t| !t.is_empty())
            .map(|t| format!("\"{}\"", t.replace('"', "\"\"")))
            .collect();

        if terms.is_empty() {
            return Err(IndexingError::EmptyQuery);
        }
        Ok(terms.join(" OR "))
    }

    pub fn build_sql(&self) -> &'static str {
        "
        SELECT
          d.doc_id,
          d.title,
          d.heading,
          d.source,
          bm25(vault_fts, ?2, ?3, ?4) AS score,
          snippet(vault_fts, 2, '[', ']', '...', 16) AS frag
        FROM vault_fts
        JOIN vault_docs d ON d.id = vault_fts.rowid
        WHERE vault_fts MATCH ?1
        ORDER BY score ASC
        LIMIT ?5
        "
    }
}

/// Manages FTS5 document ingestion and BM25 lexical queries over `VaultPool`.
pub struct Fts5IndexManager;

impl Fts5IndexManager {
    pub fn ensure_fts_table(conn: &Connection) -> Result<(), IndexingError> {
        conn.execute_batch(
            "
            CREATE VIRTUAL TABLE IF NOT EXISTS vault_fts USING fts5(
              title,
              heading,
              body,
              source UNINDEXED,
              content='vault_docs',
              content_rowid='id',
              tokenize='unicode61 remove_diacritics 2'
            );
            ",
        )?;
        Ok(())
    }

    pub async fn upsert_document(
        pool: &VaultPool,
        doc: VaultDocumentInput,
    ) -> Result<String, IndexingError> {
        let content_sha256 = compute_doc_digest(&doc);
        let sha_ret = content_sha256.clone();

        pool.with_writer(move |conn| {
            conn.execute(
                "
                INSERT INTO vault_docs (doc_id, title, heading, body, source, source_type, content_sha256)
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
                ON CONFLICT(doc_id) DO UPDATE SET
                  title = excluded.title,
                  heading = excluded.heading,
                  body = excluded.body,
                  source = excluded.source,
                  source_type = excluded.source_type,
                  content_sha256 = excluded.content_sha256,
                  updated_at_utc = datetime('now')
                ",
                params![
                    doc.doc_id,
                    doc.title,
                    doc.heading,
                    doc.body,
                    doc.source,
                    doc.source_type,
                    content_sha256,
                ],
            )?;
            Ok(())
        })
        .await?;

        Ok(sha_ret)
    }

    pub async fn search_bm25(
        pool: &VaultPool,
        query: Bm25Query,
    ) -> Result<Vec<Bm25Hit>, IndexingError> {
        let match_expr = query.build_match_expression()?;
        let sql = query.build_sql();
        let w_title = query.title_weight;
        let w_heading = query.heading_weight;
        let w_body = query.body_weight;
        let limit = query.limit as i64;

        let hits = pool
            .with_readonly(move |conn| {
                let mut stmt = conn.prepare(sql)?;
                let rows = stmt.query_map(
                    params![match_expr, w_title, w_heading, w_body, limit],
                    |row| {
                        Ok(Bm25Hit {
                            doc_id: row.get(0)?,
                            title: row.get(1)?,
                            heading: row.get(2)?,
                            source: row.get(3)?,
                            bm25_score: row.get(4)?,
                            snippet: row.get(5)?,
                        })
                    },
                )?;
                let mut out = Vec::new();
                for r in rows {
                    out.push(r?);
                }
                Ok(out)
            })
            .await?;

        Ok(hits)
    }
}

fn compute_doc_digest(doc: &VaultDocumentInput) -> String {
    let mut hasher = Sha256::new();
    hasher.update(doc.doc_id.as_bytes());
    hasher.update(b"\0");
    hasher.update(doc.title.as_bytes());
    hasher.update(b"\0");
    hasher.update(doc.heading.as_bytes());
    hasher.update(b"\0");
    hasher.update(doc.body.as_bytes());
    hasher.finalize().iter().map(|b| format!("{:02x}", b)).collect()
}
