import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  buildMockableDerOcspResponse,
  buildOcspRequestDer,
  parseOcspResponseDer,
  RevocationMonitor,
  validateOcspResponderUrl,
} from './revocationMonitor';
import { parseAsn1Der } from '../signing/profile';

function derLen(len: number): Uint8Array {
  if (len < 0x80) return Uint8Array.of(len);
  const out: number[] = [];
  let rem = len;
  while (rem > 0) {
    out.unshift(rem & 0xff);
    rem >>>= 8;
  }
  return Uint8Array.of(0x80 | out.length, ...out);
}

function derWrap(tag: number, content: Uint8Array): Uint8Array {
  const lb = derLen(content.byteLength);
  const out = new Uint8Array(1 + lb.byteLength + content.byteLength);
  out[0] = tag;
  out.set(lb, 1);
  out.set(content, 1 + lb.byteLength);
  return out;
}

function derConcat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((s, p) => s + p.byteLength, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.byteLength;
  }
  return out;
}

function derOid(oid: string): Uint8Array {
  const parts = oid.split('.').map((n) => Number.parseInt(n, 10));
  const out: number[] = [parts[0] * 40 + parts[1]];
  for (let i = 2; i < parts.length; i += 1) {
    let v = parts[i];
    if (v === 0) {
      out.push(0);
      continue;
    }
    const enc: number[] = [];
    while (v > 0) {
      enc.unshift(v & 0x7f);
      v >>>= 7;
    }
    for (let j = 0; j < enc.length - 1; j += 1) enc[j] |= 0x80;
    out.push(...enc);
  }
  return derWrap(0x06, Uint8Array.from(out));
}

function makeTestCert(opts: {
  cn: string;
  issuerCn?: string;
  serial?: number[];
  ocspUrl?: string;
  notBeforeUtc?: string;
  notAfterUtc?: string;
}): crypto.X509Certificate {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const spkiDer = new Uint8Array(publicKey.export({ type: 'spki', format: 'der' }));

  const makeName = (cn: string) =>
    derWrap(
      0x30,
      derWrap(
        0x31,
        derWrap(0x30, derConcat([derOid('2.5.4.3'), derWrap(0x0c, new TextEncoder().encode(cn))]))
      )
    );

  const alg = derWrap(
    0x30,
    derConcat([derOid('1.2.840.113549.1.1.11'), Uint8Array.from([0x05, 0x00])])
  );
  const validity = derWrap(
    0x30,
    derConcat([
      derWrap(0x17, new TextEncoder().encode(opts.notBeforeUtc || '250101000000Z')),
      derWrap(0x17, new TextEncoder().encode(opts.notAfterUtc || '300101000000Z')),
    ])
  );

  const tbsParts: Uint8Array[] = [
    derWrap(0xa0, derWrap(0x02, Uint8Array.of(2))),
    derWrap(0x02, Uint8Array.from(opts.serial || [0x09, 0x87, 0x65])),
    alg,
    makeName(opts.issuerCn || opts.cn),
    validity,
    makeName(opts.cn),
    spkiDer,
  ];

  if (opts.ocspUrl) {
    const accessDesc = derWrap(
      0x30,
      derConcat([
        derOid('1.3.6.1.5.5.7.48.1'),
        derWrap(0x86, new TextEncoder().encode(opts.ocspUrl)),
      ])
    );
    const ext = derWrap(
      0x30,
      derConcat([derOid('1.3.6.1.5.5.7.1.1'), derWrap(0x04, derWrap(0x30, accessDesc))])
    );
    tbsParts.push(derWrap(0xa3, derWrap(0x30, ext)));
  }

  const tbs = derWrap(0x30, derConcat(tbsParts));
  const sig = new Uint8Array(crypto.sign('sha256', tbs, privateKey));
  const certDer = derWrap(0x30, derConcat([tbs, alg, derWrap(0x03, derConcat([Uint8Array.of(0), sig]))]));
  return new crypto.X509Certificate(Buffer.from(certDer));
}

describe('RevocationMonitor & RFC 6960 DER OCSP Engine', () => {
  const nowMid2026 = Date.parse('2026-06-01T00:00:00Z');

  it('constructs valid RFC 6960 DER OCSPRequest and parses GOOD/REVOKED/UNKNOWN OCSPResponse payloads', async () => {
    const issuerCert = makeTestCert({ cn: 'Apple WWDR Test CA' });
    const leafCert = makeTestCert({
      cn: 'iPhone Distribution: Omni Test',
      issuerCn: 'Apple WWDR Test CA',
      serial: [0x11, 0x22, 0x33, 0x44],
      ocspUrl: 'http://ocsp.apple.com/ocsp03-wwdr',
    });

    const reqDer = buildOcspRequestDer({ leafCert, issuerCert });
    const reqAst = parseAsn1Der(reqDer, 0);
    expect(reqAst.tagNumber).toBe(16); // OCSPRequest SEQUENCE
    expect(reqDer.byteLength).toBeGreaterThan(60);

    // 1. GOOD response
    const goodMonitor = new RevocationMonitor({
      transport: async (url, derBody) => {
        expect(url).toBe('http://ocsp.apple.com/ocsp03-wwdr');
        expect(derBody.byteLength).toBe(reqDer.byteLength);
        return {
          ok: true,
          status: 200,
          body: buildMockableDerOcspResponse({ responseStatus: 0, certStatus: 'GOOD' }),
        };
      },
    });
    goodMonitor.registerCertificate({ platform: 'ios', cert: leafCert });

    const goodRes = await goodMonitor.checkCertificateOcsp({
      leafCert,
      issuerCert,
      nowMs: nowMid2026,
    });
    expect(goodRes.status).toBe('GOOD');
    expect(goodMonitor.assertSafeForSigning(nowMid2026, true).allowed).toBe(true);

    // 2. REVOKED response blocks signing cleanly
    const revokedMonitor = new RevocationMonitor({
      transport: async () => ({
        ok: true,
        status: 200,
        body: buildMockableDerOcspResponse({
          responseStatus: 0,
          certStatus: 'REVOKED',
          revocationTimeGeneralized: '20260515120000Z',
          revocationReason: 1, // keyCompromise
        }),
      }),
    });
    revokedMonitor.registerCertificate({ platform: 'ios', cert: leafCert });

    const revRes = await revokedMonitor.checkCertificateOcsp({
      leafCert,
      issuerCert,
      nowMs: nowMid2026,
    });
    expect(revRes.status).toBe('REVOKED');
    expect(revRes.revocationReasonCode).toBe(1);
    expect(revRes.revocationTimeIso).toBe('20260515120000Z');

    const gate = revokedMonitor.assertSafeForSigning(nowMid2026, true);
    expect(gate.allowed).toBe(false);
    expect(gate.alerts[0].code).toBe('CERT_REVOKED');

    // 3. UNKNOWN + non-zero OCSPResponseStatus (tryLater=3)
    const unknownParsed = parseOcspResponseDer(
      buildMockableDerOcspResponse({ responseStatus: 0, certStatus: 'UNKNOWN' })
    );
    expect(unknownParsed.certStatus).toBe('UNKNOWN');

    const tryLaterParsed = parseOcspResponseDer(
      buildMockableDerOcspResponse({ responseStatus: 3, certStatus: 'GOOD' })
    );
    expect(tryLaterParsed.certStatus).toBe('ERROR');
    expect(tryLaterParsed.responseStatus).toBe(3);
  });

  it('fails closed on offline responders, missing issuer certificates, and SSRF OCSP endpoints', async () => {
    const issuerCert = makeTestCert({ cn: 'Android Keystore CA' });
    const offlineLeaf = makeTestCert({
      cn: 'Android Upload Key',
      issuerCn: 'Android Keystore CA',
      ocspUrl: 'https://pki.goog/ocsp',
    });

    const offlineMonitor = new RevocationMonitor({
      transport: async () => {
        throw new Error('ECONNREFUSED');
      },
    });
    offlineMonitor.registerCertificate({ platform: 'android', cert: offlineLeaf });

    const offlineRes = await offlineMonitor.checkCertificateOcsp({
      leafCert: offlineLeaf,
      issuerCert,
      nowMs: nowMid2026,
    });
    expect(offlineRes.status).toBe('UNCHECKED_OFFLINE');
    // Under strict OCSP enforcement, unchecked cert must NOT be allowed for signing
    expect(offlineMonitor.assertSafeForSigning(nowMid2026, true).allowed).toBe(false);

    // Missing issuer fails closed to UNCHECKED_OFFLINE
    const noIssuerRes = await offlineMonitor.checkCertificateOcsp({
      leafCert: offlineLeaf,
      nowMs: nowMid2026,
    });
    expect(noIssuerRes.status).toBe('UNCHECKED_OFFLINE');

    // SSRF rejection for private/metadata OCSP URLs
    expect(() => validateOcspResponderUrl('http://169.254.169.254/latest')).toThrow(/SSRF/);
    expect(() => validateOcspResponderUrl('http://10.0.0.12/ocsp')).toThrow(/SSRF/);
    expect(() => validateOcspResponderUrl('http://192.168.1.50/ocsp')).toThrow(/SSRF/);

    const ssrfLeaf = makeTestCert({
      cn: 'Hostile Cert',
      ocspUrl: 'http://169.254.169.254/ocsp',
    });
    const ssrfRes = await offlineMonitor.checkCertificateOcsp({
      leafCert: ssrfLeaf,
      issuerCert,
      nowMs: nowMid2026,
    });
    expect(ssrfRes.status).toBe('ERROR_BLOCKED');
  });

  it('flags expired and soon-to-expire certificates across platforms', () => {
    const expiredCert = makeTestCert({
      cn: 'Expired Cert',
      notBeforeUtc: '240101000000Z',
      notAfterUtc: '250101000000Z',
    });
    const expiringSoonCert = makeTestCert({
      cn: 'Soon Expiring Cert',
      notBeforeUtc: '250101000000Z',
      notAfterUtc: '260610000000Z', // 9 days after nowMid2026
    });

    const monitor = new RevocationMonitor({ warningWindowDays: 14 });
    monitor.registerCertificate({ platform: 'ios', cert: expiredCert });
    monitor.registerCertificate({ platform: 'desktop', cert: expiringSoonCert });

    const gate = monitor.assertSafeForSigning(nowMid2026, false);
    expect(gate.allowed).toBe(false);
    expect(gate.alerts.map((a) => a.code)).toEqual(
      expect.arrayContaining(['CERT_EXPIRED', 'CERT_EXPIRING_SOON'])
    );
  });
});
