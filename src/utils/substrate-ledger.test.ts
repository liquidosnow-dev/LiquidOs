/**
 * Vitest Test Suite for Incremental Merkle Frontier Peaks (src/utils/substrate-ledger.test.ts)
 */

import crypto from 'node:crypto';
import { describe, it, expect } from 'vitest';
import {
  createIncrementalMerkleTree,
  appendMerkleLeaf,
  getMerkleRoot,
  getActivePeaks,
  foldPeaksWithOddDuplication,
  rfc6962LeafHash,
  rfc6962NodeHash,
  buildReferenceRfc6962Root,
  createSovereignLedger,
  appendToSovereignLedger,
  verifySovereignLedger,
  EMPTY_MERKLE_ROOT,
} from './substrate-ledger';

describe('Incremental Merkle Frontier Peaks & Substrate Ledger', () => {
  it('correctly computes RFC 6962 domain-separated leaf and node hashes', () => {
    const leaf = rfc6962LeafHash('test data');
    const expectedLeaf = crypto
      .createHash('sha256')
      .update(Buffer.from([0x00]))
      .update(Buffer.from('test data', 'utf8'))
      .digest('hex');
    expect(leaf).toBe(expectedLeaf);

    const rawBytes = new Uint8Array([0x00, 0x7f, 0x80, 0xff, 0xde, 0xad, 0xbe, 0xef]);
    const expectedBinaryLeaf = crypto
      .createHash('sha256')
      .update(Buffer.from([0x00]))
      .update(rawBytes)
      .digest('hex');
    expect(rfc6962LeafHash(rawBytes)).toBe(expectedBinaryLeaf);

    const left = 'a'.repeat(64);
    const right = 'b'.repeat(64);
    const node = rfc6962NodeHash(left, right);
    const expectedNode = crypto
      .createHash('sha256')
      .update(Buffer.from([0x01]))
      .update(Buffer.from(left, 'hex'))
      .update(Buffer.from(right, 'hex'))
      .digest('hex');
    expect(node).toBe(expectedNode);
    expect(node).not.toBe(leaf);
  });

  it('initializes empty tree with canonical empty root', () => {
    const tree = createIncrementalMerkleTree();
    expect(tree.size).toBe(0);
    expect(tree.peaks.length).toBe(0);
    expect(EMPTY_MERKLE_ROOT).toBe(crypto.createHash('sha256').update('').digest('hex'));
    expect(getMerkleRoot(tree)).toBe(EMPTY_MERKLE_ROOT);
  });

  it('achieves bit-exact parity with canonical RFC 6962 tree on powers of 2', () => {
    const sizes = [1, 2, 4, 8, 16, 32, 64];

    for (const size of sizes) {
      const tree = createIncrementalMerkleTree();
      const leaves: string[] = [];

      for (let i = 0; i < size; i++) {
        const item = `rfc_leaf_${i}`;
        leaves.push(item);
        appendMerkleLeaf(tree, item);
      }

      const referenceRoot = buildReferenceRfc6962Root(leaves);
      const frontierRoot = getMerkleRoot(tree);

      expect(frontierRoot).toBe(referenceRoot);
      // For any power of 2, there must be exactly 1 active complete peak
      const peaks = getActivePeaks(tree);
      expect(peaks.length).toBe(1);
    }
  });

  it('applies odd-leaf duplication folding when active peak count is odd', () => {
    // 3 leaves: 2 + 1 (2 peaks: height 1 and height 0 -> even peak count = 2)
    // 5 leaves: 4 + 1 (2 peaks)
    // 7 leaves: 4 + 2 + 1 (3 peaks -> odd peak count = 3!)
    const tree = createIncrementalMerkleTree();
    for (let i = 0; i < 7; i++) {
      appendMerkleLeaf(tree, `leaf_${i}`);
    }

    const peaks = getActivePeaks(tree);
    expect(peaks.length).toBe(3); // 4 + 2 + 1 = 3 peaks

    // Manual odd-duplication verification:
    // Level 0: [P0, P1, P2] -> duplicate P2 -> [P0, P1, P2, P2]
    // Level 1: [node(P0, P1), node(P2, P2)]
    // Root: node(Level1[0], Level1[1])
    const manualFolded = foldPeaksWithOddDuplication(peaks);
    expect(getMerkleRoot(tree)).toBe(manualFolded);
  });

  it('executes 5,000 appends with high throughput and O(1) cached root reads', () => {
    const tree = createIncrementalMerkleTree();
    const count = 5000;
    const start = performance.now();

    for (let i = 0; i < count; i++) {
      appendMerkleLeaf(tree, `bench_data_${i}`);
    }

    const elapsedMs = performance.now() - start;
    expect(tree.size).toBe(count);

    // O(1) root read
    const rootStart = performance.now();
    const root = getMerkleRoot(tree);
    const rootReadMs = performance.now() - rootStart;

    expect(typeof root).toBe('string');
    expect(root.length).toBe(64);
    expect(rootReadMs).toBeLessThan(1); // O(1) instant
    expect(elapsedMs).toBeLessThan(1500); // Well under threshold (~10k ops/s target)
  });

  it('records tamper-evident entries in SovereignSubstrateLedger and validates integrity', () => {
    const ledger = createSovereignLedger();
    const step1 = appendToSovereignLedger(ledger, 'vault_sql', 'Vault Query', { sql: 'SELECT 1' });
    const step2 = appendToSovereignLedger(step1.ledger, 'proxy_health', 'Egress', { healthy: true });

    const check = verifySovereignLedger(step2.ledger);
    expect(check.valid).toBe(true);
    expect(step2.ledger.entries.length).toBe(2);

    // Verify root chaining
    expect(step2.entry.rootHash).toBe(getMerkleRoot(step2.ledger.tree));
  });
});
