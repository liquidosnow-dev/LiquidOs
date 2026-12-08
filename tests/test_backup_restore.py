"""SQLite WAL backup & restore proof tests (T22, T24, T25)."""
from __future__ import annotations

import hashlib
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path

from an_nexus.annex import AnnexError, verify_annex_file
from an_nexus.db_migration import apply_default_vault_migrations, pending_migrations

REPO_ROOT = Path(__file__).resolve().parents[1]


class BackupAndRestoreTests(unittest.TestCase):
    def test_wal_backup_survives_corruption_and_restores_fts5_and_migrations(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            primary_db = root / "mercury_vault.db"
            backup_db = root / "mercury_vault.backup.db"
            restored_db = root / "mercury_vault.restored.db"

            conn = sqlite3.connect(str(primary_db))
            conn.execute("PRAGMA journal_mode = WAL;")
            conn.execute("PRAGMA synchronous = NORMAL;")

            mig1 = apply_default_vault_migrations(conn, repo_root=REPO_ROOT)
            self.assertIn("001_vault_fts_migration.sql", mig1.applied)
            self.assertEqual(pending_migrations(conn, REPO_ROOT / "scripts"), [])

            # Re-running migration must be idempotent
            mig2 = apply_default_vault_migrations(conn, repo_root=REPO_ROOT)
            self.assertEqual(mig2.applied, [])
            self.assertIn("001_vault_fts_migration.sql", mig2.skipped)

            conn.execute(
                "INSERT INTO vault_docs (doc_id, title, heading, body, source, source_type) VALUES (?, ?, ?, ?, ?, ?)",
                (
                    "doc-1",
                    "Sovereign Fail-Closed Boundary",
                    "Security Proof",
                    "Ed25519 verification and SQLite WAL atomic backup integrity.",
                    "audit/test",
                    "manual",
                ),
            )
            conn.commit()

            # Online atomic SQLite backup while WAL is open
            with sqlite3.connect(str(backup_db)) as dst:
                conn.backup(dst)
            conn.close()

            backup_sha = hashlib.sha256(backup_db.read_bytes()).hexdigest()

            # Simulate corruption/loss of original primary database & WAL
            primary_db.write_bytes(b"CORRUPTED_HEADER_NOT_SQLITE_0000")
            wal_file = root / "mercury_vault.db-wal"
            if wal_file.exists():
                wal_file.unlink()
            with self.assertRaises(sqlite3.DatabaseError):
                bad = sqlite3.connect(str(primary_db))
                bad.execute("SELECT count(*) FROM vault_docs").fetchall()
                bad.close()

            # Restore from verified backup
            with sqlite3.connect(str(backup_db)) as src, sqlite3.connect(str(restored_db)) as dst:
                src.backup(dst)

            verify_conn = sqlite3.connect(str(restored_db))
            integrity = verify_conn.execute("PRAGMA integrity_check;").fetchone()[0]
            self.assertEqual(integrity, "ok")

            rows = verify_conn.execute(
                "SELECT title FROM vault_fts WHERE vault_fts MATCH 'Sovereign'"
            ).fetchall()
            joined = verify_conn.execute(
                "SELECT d.doc_id, d.title FROM vault_docs d JOIN vault_fts f ON d.id = f.rowid WHERE vault_fts MATCH 'Fail'"
            ).fetchall()
            verify_conn.close()

            self.assertGreaterEqual(len(rows), 1)
            self.assertEqual(joined, [("doc-1", "Sovereign Fail-Closed Boundary")])
            self.assertEqual(len(backup_sha), 64)

    def test_annex_backup_and_tamper_detection(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            annex_path = Path(td) / "annex.json"
            good_digest = hashlib.sha256(b"backup-manifest-v1").hexdigest()
            ledger = {
                "schema": "an-nexus.annex-a.v4",
                "entries": [
                    {"id": "MERCURY-VAULT-BACKUP", "jcs_sha256": good_digest},
                ],
            }
            annex_path.write_text(json.dumps(ledger), encoding="utf-8")
            entries = verify_annex_file(annex_path)
            self.assertEqual(len(entries), 1)

            # Tamper digest -> fail closed
            tampered_path = Path(td) / "annex.tampered.json"
            ledger["entries"][0]["jcs_sha256"] = "not-a-valid-hex64"
            tampered_path.write_text(json.dumps(ledger), encoding="utf-8")
            with self.assertRaises(AnnexError):
                verify_annex_file(tampered_path)


if __name__ == "__main__":
    unittest.main()
