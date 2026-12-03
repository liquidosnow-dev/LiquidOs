-- 001_init.sql
-- Tier 04 Beta Liquid Mercury Vault canonical schema
-- Covers: WAL metadata, vault documents, FTS5 virtual index, vector embeddings,
-- hash-chained audit log, sealed secret envelopes, and Merkle checkpoint metadata.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS vault_docs (
  id              INTEGER PRIMARY KEY,
  doc_id          TEXT    NOT NULL UNIQUE,
  title           TEXT    NOT NULL DEFAULT '',
  heading         TEXT    NOT NULL DEFAULT '',
  body            TEXT    NOT NULL DEFAULT '',
  source          TEXT,
  source_type     TEXT    NOT NULL DEFAULT 'workspace',
  content_sha256  TEXT    NOT NULL,
  created_at_utc  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at_utc  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_vault_docs_source ON vault_docs(source);
CREATE INDEX IF NOT EXISTS idx_vault_docs_source_type ON vault_docs(source_type);

-- FTS5 external-content full-text index (bundled SQLite with FTS5 enabled)
CREATE VIRTUAL TABLE IF NOT EXISTS vault_fts USING fts5(
  title,
  heading,
  body,
  source UNINDEXED,
  content='vault_docs',
  content_rowid='id',
  tokenize='unicode61 remove_diacritics 2'
);

CREATE TRIGGER IF NOT EXISTS vault_docs_ai AFTER INSERT ON vault_docs BEGIN
  INSERT INTO vault_fts(rowid, title, heading, body, source)
  VALUES (new.id, new.title, new.heading, new.body, new.source);
END;

CREATE TRIGGER IF NOT EXISTS vault_docs_ad AFTER DELETE ON vault_docs BEGIN
  INSERT INTO vault_fts(vault_fts, rowid, title, heading, body, source)
  VALUES ('delete', old.id, old.title, old.heading, old.body, old.source);
END;

CREATE TRIGGER IF NOT EXISTS vault_docs_au AFTER UPDATE ON vault_docs BEGIN
  INSERT INTO vault_fts(vault_fts, rowid, title, heading, body, source)
  VALUES ('delete', old.id, old.title, old.heading, old.body, old.source);
  INSERT INTO vault_fts(rowid, title, heading, body, source)
  VALUES (new.id, new.title, new.heading, new.body, new.source);
END;

-- Vector embedding store for hybrid FTS5 + vector distance retrieval
CREATE TABLE IF NOT EXISTS vault_embeddings (
  doc_id     TEXT    PRIMARY KEY REFERENCES vault_docs(doc_id) ON DELETE CASCADE,
  model      TEXT    NOT NULL,
  dims       INTEGER NOT NULL,
  embedding  TEXT    NOT NULL, -- JSON float32 vector array
  updated_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Encrypted secret envelopes (plaintext never stored unsealed)
CREATE TABLE IF NOT EXISTS vault_secrets (
  secret_id       TEXT    PRIMARY KEY,
  key_id          TEXT    NOT NULL,
  nonce_hex       TEXT    NOT NULL,
  ciphertext_hex  TEXT    NOT NULL,
  mac_hex         TEXT    NOT NULL,
  created_at_utc  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Canonical hash-chained audit log anchored at 64-zero GENESIS_HASH
CREATE TABLE IF NOT EXISTS audit_log (
  seq           INTEGER PRIMARY KEY,
  timestamp_ms  INTEGER NOT NULL,
  prev_hash     TEXT    NOT NULL,
  payload_json  TEXT    NOT NULL,
  entry_hash    TEXT    NOT NULL UNIQUE
);

-- Checkpoint Merkle root commitments
CREATE TABLE IF NOT EXISTS checkpoint_metadata (
  checkpoint_id    TEXT    PRIMARY KEY,
  checkpoint_seq   INTEGER NOT NULL UNIQUE,
  merkle_root      TEXT    NOT NULL,
  record_count     INTEGER NOT NULL,
  audit_tip_hash   TEXT    NOT NULL,
  created_at_ms    INTEGER NOT NULL
);
