/**
 * Certificate Revocation & Profile Lifecycle Monitor (src/services/revocationMonitor.ts)
 *
 * Monitors X.509 signing certificates and provisioning profiles across devices (iOS, Android,
 * Desktop, Web) for expiration and real OCSP revocation state:
 *  - Builds genuine RFC 6960 DER `OCSPRequest` structures (`CertID` with SHA-1 or SHA-256
 *    `issuerNameHash`, `issuerKeyHash`, and `serialNumber`).
 *  - Parses genuine DER `OCSPResponse` / `BasicOCSPResponse` status records (`good`, `revoked`,
 *    `unknown`, `malformedRequest`, `tryLater`).
 *  - Enforces SSRF protection on OCSP responder URLs before performing outbound HTTP POSTs.
 *  - Strictly fail-closed (AFC-001): never claims a certificate is `GOOD` when OCSP is
 *    unreachable, issuer certificate is missing, or response status is non-zero.
 */

import crypto from 'node:crypto';
import type { ArtifactPlatform } from '../artifacts/artifactStore';
import {
  extractOcspUrlsFromX509,
  parseAsn1Der,
  type MobileProvisionProfile,
} from '../signing/profile';

export type OcspCertState =
  | 'GOOD'
  | 'REVOKED'
  | 'UNKNOWN'
  | 'EXPIRED'
  | 'UNCHECKED_OFFLINE'
  | 'ERROR_BLOCKED';

export interface OcspCheckResult {
  serialNumber: string;
  fingerprint256: string;
  responderUrl: string | null;
  status: OcspCertState;
  revocationReasonCode?: number;
  revocationTimeIso?: string;
  checkedAt: number;
  detail: string;
}

export interface MonitoredTargetRecord {
  id: string;
  platform: ArtifactPlatform;
  label: string;
  expiresAtMs: number;
  serialNumber?: string;
  fingerprint256?: string;
  ocspUrls: string[];
  lastOcspResult?: OcspCheckResult;
}

export interface RevocationAlert {
  severity: 'critical' | 'warning' | 'info';
  code:
    | 'CERT_REVOKED'
    | 'CERT_EXPIRED'
    | 'CERT_EXPIRING_SOON'
    | 'PROFILE_EXPIRED'
    | 'PROFILE_EXPIRING_SOON'
    | 'OCSP_UNCHECKED_BLOCKED';
  targetId: string;
  platform: ArtifactPlatform;
  message: string;
}

export type OcspHttpTransport = (
  url: string,
  derRequest: Uint8Array,
  timeoutMs: number
) => Promise<{ ok: boolean; status: number; body: Uint8Array }>;

const OID_SHA1 = '1.3.14.3.2.26';
const OID_SHA256 = '2.16.840.1.101.3.4.2.1';
const OID_BASIC_OCSP_RESPONSE = '1.3.6.1.5.5.7.48.1.1';

function derLength(len: number): Uint8Array {
  if (len < 0x80) return Uint8Array.of(len);
  const bytes: number[] = [];
  let rem = len;
  while (rem > 0) {
    bytes.unshift(rem & 0xff);
    rem >>>= 8;
  }
  return Uint8Array.of(0x80 | bytes.length, ...bytes);
}

function derWrap(tag: number, content: Uint8Array): Uint8Array {
  const lenBytes = derLength(content.byteLength);
  const out = new Uint8Array(1 + lenBytes.byteLength + content.byteLength);
  out[0] = tag;
  out.set(lenBytes, 1);
  out.set(content, 1 + lenBytes.byteLength);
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

function derIntegerFromHex(hexStr: string): Uint8Array {
  const clean = hexStr.replace(/[^a-fA-F0-9]/g, '');
  const padded = clean.length % 2 === 1 ? `0${clean}` : clean || '00';
  const raw = Buffer.from(padded, 'hex');
  // Prepend 0x00 if MSB is set to keep INTEGER positive in DER
  const body = raw[0] & 0x80 ? Buffer.concat([Buffer.from([0x00]), raw]) : raw;
  return derWrap(0x02, new Uint8Array(body));
}

function extractX509SubjectAndSpkiKeyBytes(issuerDer: Uint8Array): {
  subjectDer: Uint8Array;
  publicKeyBitStringBytes: Uint8Array;
} {
  const certNode = parseAsn1Der(issuerDer, 0);
  const tbs = certNode.children?.[0];
  if (!tbs || !tbs.children || tbs.children.length < 7) {
    throw new Error('Malformed issuer X.509 TBSCertificate structure.');
  }
  // TBSCertificate: [0] version?, serialNumber, signature, issuer, validity, subject, subjectPublicKeyInfo
  const hasExplicitVersion = tbs.children[0].tagClass === 2 && tbs.children[0].tagNumber === 0;
  const idxOffset = hasExplicitVersion ? 0 : -1;
  const subjectNode = tbs.children[5 + idxOffset];
  const spkiNode = tbs.children[6 + idxOffset];
  const bitStringNode = spkiNode?.children?.[1];

  if (!subjectNode || !bitStringNode || bitStringNode.tagNumber !== 3 || bitStringNode.length < 2) {
    throw new Error('Issuer X.509 certificate missing Subject or SubjectPublicKeyInfo BIT STRING.');
  }

  // Subject DER includes tag+length+value; SPKI BIT STRING key hash excludes initial unused-bits octet
  const pubKeyPayload = issuerDer.subarray(bitStringNode.valueStart + 1, bitStringNode.valueEnd);
  return {
    subjectDer: subjectNode.bytes,
    publicKeyBitStringBytes: pubKeyPayload,
  };
}

/**
 * Builds a DER-encoded RFC 6960 `OCSPRequest` for `(leafCert, issuerCert)`.
 */
export function buildOcspRequestDer(params: {
  leafCert: crypto.X509Certificate;
  issuerCert: crypto.X509Certificate;
  hashAlgorithm?: 'sha1' | 'sha256';
}): Uint8Array {
  const alg = params.hashAlgorithm ?? 'sha1';
  const oid = alg === 'sha256' ? OID_SHA256 : OID_SHA1;

  const issuerDer = new Uint8Array(params.issuerCert.raw);
  const { subjectDer, publicKeyBitStringBytes } = extractX509SubjectAndSpkiKeyBytes(issuerDer);

  const issuerNameHash = new Uint8Array(crypto.createHash(alg).update(subjectDer).digest());
  const issuerKeyHash = new Uint8Array(
    crypto.createHash(alg).update(publicKeyBitStringBytes).digest()
  );
  const serialDer = derIntegerFromHex(params.leafCert.serialNumber);

  const algIdDer = derWrap(0x30, derConcat([derOid(oid), Uint8Array.from([0x05, 0x00])]));
  const certIdDer = derWrap(
    0x30,
    derConcat([
      algIdDer,
      derWrap(0x04, issuerNameHash),
      derWrap(0x04, issuerKeyHash),
      serialDer,
    ])
  );
  const singleRequestDer = derWrap(0x30, certIdDer);
  const requestListDer = derWrap(0x30, singleRequestDer);
  const tbsRequestDer = derWrap(0x30, requestListDer);
  return derWrap(0x30, tbsRequestDer);
}

/**
 * Parses a DER-encoded RFC 6960 `OCSPResponse` envelope and extracts the first SingleResponse status.
 */
export function parseOcspResponseDer(derBytes: Uint8Array): {
  responseStatus: number;
  certStatus: 'GOOD' | 'REVOKED' | 'UNKNOWN' | 'ERROR';
  revocationReasonCode?: number;
  revocationTimeIso?: string;
  detail: string;
} {
  if (!derBytes || derBytes.byteLength < 5) {
    return { responseStatus: -1, certStatus: 'ERROR', detail: 'Empty or truncated OCSP response.' };
  }

  const root = parseAsn1Der(derBytes, 0);
  if (!root.children || root.children.length === 0) {
    return { responseStatus: -1, certStatus: 'ERROR', detail: 'Malformed OCSPResponse SEQUENCE.' };
  }

  const statusNode = root.children[0];
  if (statusNode.tagClass !== 0 || statusNode.tagNumber !== 10 || statusNode.length < 1) {
    return { responseStatus: -1, certStatus: 'ERROR', detail: 'Missing OCSPResponseStatus ENUMERATED.' };
  }
  const responseStatus = derBytes[statusNode.valueStart];
  if (responseStatus !== 0) {
    return {
      responseStatus,
      certStatus: 'ERROR',
      detail: `OCSP responder returned non-successful status code ${responseStatus}.`,
    };
  }

  const responseBytesWrapper = root.children[1];
  const responseBytes = responseBytesWrapper?.children?.[0];
  if (!responseBytes?.children || responseBytes.children.length < 2) {
    return {
      responseStatus,
      certStatus: 'ERROR',
      detail: 'OCSP response missing responseBytes.',
    };
  }

  const octetNode = responseBytes.children[1];
  const basicBytes = derBytes.subarray(octetNode.valueStart, octetNode.valueEnd);
  const basicSeq = parseAsn1Der(basicBytes, 0);
  const tbsRespData = basicSeq.children?.[0];
  if (!tbsRespData?.children || tbsRespData.children.length < 3) {
    return {
      responseStatus,
      certStatus: 'ERROR',
      detail: 'BasicOCSPResponse missing tbsResponseData.',
    };
  }

  // Locate `responses SEQUENCE OF SingleResponse` inside tbsResponseData
  const responsesSeq = tbsRespData.children.find(
    (c) => c.tagClass === 0 && c.tagNumber === 16
  );
  const singleResponse = responsesSeq?.children?.[0];
  if (!singleResponse?.children || singleResponse.children.length < 3) {
    return {
      responseStatus,
      certStatus: 'UNKNOWN',
      detail: 'BasicOCSPResponse contains no SingleResponse records.',
    };
  }

  // SingleResponse ::= SEQUENCE { certID, certStatus CHOICE { good [0], revoked [1], unknown [2] }, thisUpdate, ... }
  const certStatusNode = singleResponse.children[1];
  if (certStatusNode.tagClass !== 2) {
    return {
      responseStatus,
      certStatus: 'ERROR',
      detail: 'Unexpected certStatus tag class in OCSP SingleResponse.',
    };
  }

  if (certStatusNode.tagNumber === 0) {
    return {
      responseStatus,
      certStatus: 'GOOD',
      detail: `OCSP responder (${OID_BASIC_OCSP_RESPONSE}) attested certificate GOOD.`,
    };
  }

  if (certStatusNode.tagNumber === 1) {
    let revocationTimeIso: string | undefined;
    let revocationReasonCode: number | undefined;
    const revChildren = certStatusNode.children || [];
    if (revChildren[0]) {
      revocationTimeIso = new TextDecoder().decode(
        basicBytes.subarray(revChildren[0].valueStart, revChildren[0].valueEnd)
      );
    }
    const reasonWrapper = revChildren[1];
    const reasonEnum = reasonWrapper?.children?.[0];
    if (reasonEnum && reasonEnum.length >= 1) {
      revocationReasonCode = basicBytes[reasonEnum.valueStart];
    }
    return {
      responseStatus,
      certStatus: 'REVOKED',
      revocationTimeIso,
      revocationReasonCode,
      detail: `Certificate REVOKED via OCSP${revocationTimeIso ? ` at ${revocationTimeIso}` : ''}.`,
    };
  }

  return {
    responseStatus,
    certStatus: 'UNKNOWN',
    detail: 'OCSP responder returned certStatus=UNKNOWN.',
  };
}

function isPrivateOrBlockedHost(hostname: string, allowLoopback: boolean): boolean {
  const h = hostname.toLowerCase();
  if (h === '169.254.169.254' || h.startsWith('169.254.') || h.endsWith('.internal') || h.endsWith('.local')) {
    return true;
  }
  const isLoopback = h === '127.0.0.1' || h === 'localhost' || h === '::1';
  if (isLoopback) return !allowLoopback;

  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) {
    return true;
  }
  return false;
}

/**
 * Validates OCSP responder URL against SSRF rules.
 */
export function validateOcspResponderUrl(
  rawUrl: string,
  options: { allowLoopbackForTesting?: boolean } = {}
): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`Unsupported OCSP URL scheme: ${parsed.protocol}`);
  }
  if (isPrivateOrBlockedHost(parsed.hostname, Boolean(options.allowLoopbackForTesting))) {
    throw new Error(`SSRF policy rejected OCSP responder host: ${parsed.hostname}`);
  }
  return parsed;
}

export const defaultOcspTransport: OcspHttpTransport = async (url, derRequest, timeoutMs) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const ab = new ArrayBuffer(derRequest.byteLength);
    new Uint8Array(ab).set(derRequest);
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/ocsp-request',
        Accept: 'application/ocsp-response',
      },
      body: ab,
      signal: controller.signal,
    });
    const body = new Uint8Array(await res.arrayBuffer());
    return { ok: res.ok, status: res.status, body };
  } finally {
    clearTimeout(timer);
  }
};

export class RevocationMonitor {
  private readonly targets = new Map<string, MonitoredTargetRecord>();
  private readonly transport: OcspHttpTransport;
  private readonly allowLoopbackForTesting: boolean;
  private readonly warningWindowMs: number;

  constructor(options: {
    transport?: OcspHttpTransport;
    allowLoopbackForTesting?: boolean;
    warningWindowDays?: number;
  } = {}) {
    this.transport = options.transport || defaultOcspTransport;
    this.allowLoopbackForTesting = Boolean(options.allowLoopbackForTesting);
    this.warningWindowMs = Math.max(1, options.warningWindowDays ?? 14) * 24 * 60 * 60 * 1000;
  }

  registerMobileProvision(profile: MobileProvisionProfile): void {
    this.targets.set(`profile:${profile.uuid}`, {
      id: `profile:${profile.uuid}`,
      platform: 'ios',
      label: profile.name || profile.uuid,
      expiresAtMs: profile.expirationDateMs,
      ocspUrls: [],
    });

    for (const cert of profile.developerCertificates) {
      this.targets.set(`cert:${cert.fingerprint256}`, {
        id: `cert:${cert.fingerprint256}`,
        platform: 'ios',
        label: cert.subject || cert.serialNumber,
        expiresAtMs: cert.validToMs,
        serialNumber: cert.serialNumber,
        fingerprint256: cert.fingerprint256,
        ocspUrls: cert.ocspUrls.slice(),
      });
    }
  }

  registerCertificate(params: {
    platform: ArtifactPlatform;
    cert: crypto.X509Certificate;
    label?: string;
  }): MonitoredTargetRecord {
    const rec: MonitoredTargetRecord = {
      id: `cert:${params.cert.fingerprint256}`,
      platform: params.platform,
      label: params.label || params.cert.subject,
      expiresAtMs: Date.parse(params.cert.validTo),
      serialNumber: params.cert.serialNumber,
      fingerprint256: params.cert.fingerprint256,
      ocspUrls: extractOcspUrlsFromX509(params.cert),
    };
    this.targets.set(rec.id, rec);
    return rec;
  }

  /**
   * Executes a real OCSP revocation query for `(leafCert, issuerCert)`.
   * Always fails closed (`UNCHECKED_OFFLINE` / `ERROR_BLOCKED`) on network or issuer gaps.
   */
  async checkCertificateOcsp(params: {
    leafCert: crypto.X509Certificate;
    issuerCert?: crypto.X509Certificate;
    responderUrlOverride?: string;
    platform?: ArtifactPlatform;
    timeoutMs?: number;
    nowMs?: number;
  }): Promise<OcspCheckResult> {
    const nowMs = params.nowMs ?? Date.now();
    const validToMs = Date.parse(params.leafCert.validTo);
    const validFromMs = Date.parse(params.leafCert.validFrom);
    const ocspUrls = params.responderUrlOverride
      ? [params.responderUrlOverride]
      : extractOcspUrlsFromX509(params.leafCert);
    const responderUrl = ocspUrls[0] || null;

    if (nowMs > validToMs || nowMs < validFromMs) {
      return {
        serialNumber: params.leafCert.serialNumber,
        fingerprint256: params.leafCert.fingerprint256,
        responderUrl,
        status: 'EXPIRED',
        checkedAt: nowMs,
        detail: `Certificate validity window (${params.leafCert.validFrom}..${params.leafCert.validTo}) is not active.`,
      };
    }

    if (!responderUrl) {
      return {
        serialNumber: params.leafCert.serialNumber,
        fingerprint256: params.leafCert.fingerprint256,
        responderUrl: null,
        status: 'UNCHECKED_OFFLINE',
        checkedAt: nowMs,
        detail: 'Certificate contains no Authority Information Access OCSP URI; revocation unverified.',
      };
    }

    let validatedUrl: URL;
    try {
      validatedUrl = validateOcspResponderUrl(responderUrl, {
        allowLoopbackForTesting: this.allowLoopbackForTesting,
      });
    } catch (err: any) {
      return {
        serialNumber: params.leafCert.serialNumber,
        fingerprint256: params.leafCert.fingerprint256,
        responderUrl,
        status: 'ERROR_BLOCKED',
        checkedAt: nowMs,
        detail: err?.message || 'OCSP URL blocked by SSRF policy.',
      };
    }

    if (!params.issuerCert) {
      return {
        serialNumber: params.leafCert.serialNumber,
        fingerprint256: params.leafCert.fingerprint256,
        responderUrl: validatedUrl.toString(),
        status: 'UNCHECKED_OFFLINE',
        checkedAt: nowMs,
        detail: 'Issuer certificate required to construct RFC 6960 CertID hashes; revocation unverified.',
      };
    }

    let requestDer: Uint8Array;
    try {
      requestDer = buildOcspRequestDer({
        leafCert: params.leafCert,
        issuerCert: params.issuerCert,
      });
    } catch (err: any) {
      return {
        serialNumber: params.leafCert.serialNumber,
        fingerprint256: params.leafCert.fingerprint256,
        responderUrl: validatedUrl.toString(),
        status: 'ERROR_BLOCKED',
        checkedAt: nowMs,
        detail: `Failed to build OCSP request: ${err?.message || 'ASN.1 error'}`,
      };
    }

    try {
      const httpRes = await this.transport(
        validatedUrl.toString(),
        requestDer,
        params.timeoutMs ?? 5000
      );
      if (!httpRes.ok) {
        return {
          serialNumber: params.leafCert.serialNumber,
          fingerprint256: params.leafCert.fingerprint256,
          responderUrl: validatedUrl.toString(),
          status: 'UNCHECKED_OFFLINE',
          checkedAt: nowMs,
          detail: `OCSP responder HTTP ${httpRes.status}; fail-closed UNCHECKED_OFFLINE.`,
        };
      }

      const parsed = parseOcspResponseDer(httpRes.body);
      const status: OcspCertState =
        parsed.certStatus === 'GOOD'
          ? 'GOOD'
          : parsed.certStatus === 'REVOKED'
          ? 'REVOKED'
          : parsed.certStatus === 'UNKNOWN'
          ? 'UNKNOWN'
          : 'ERROR_BLOCKED';

      const result: OcspCheckResult = {
        serialNumber: params.leafCert.serialNumber,
        fingerprint256: params.leafCert.fingerprint256,
        responderUrl: validatedUrl.toString(),
        status,
        revocationReasonCode: parsed.revocationReasonCode,
        revocationTimeIso: parsed.revocationTimeIso,
        checkedAt: nowMs,
        detail: parsed.detail,
      };

      const existing = this.targets.get(`cert:${params.leafCert.fingerprint256}`);
      if (existing) {
        existing.lastOcspResult = result;
      } else {
        this.targets.set(`cert:${params.leafCert.fingerprint256}`, {
          id: `cert:${params.leafCert.fingerprint256}`,
          platform: params.platform ?? 'generic',
          label: params.leafCert.subject,
          expiresAtMs: validToMs,
          serialNumber: params.leafCert.serialNumber,
          fingerprint256: params.leafCert.fingerprint256,
          ocspUrls,
          lastOcspResult: result,
        });
      }

      return result;
    } catch (err: any) {
      return {
        serialNumber: params.leafCert.serialNumber,
        fingerprint256: params.leafCert.fingerprint256,
        responderUrl: validatedUrl.toString(),
        status: 'UNCHECKED_OFFLINE',
        checkedAt: nowMs,
        detail: `OCSP transport unreachable (${err?.message || 'network failure'}); fail-closed UNCHECKED_OFFLINE.`,
      };
    }
  }

  /**
   * Audits all registered certificates and profiles for revocation, expiry, and upcoming expiration.
   */
  evaluateAlerts(nowMs = Date.now(), requireOnlineOcsp = false): RevocationAlert[] {
    const alerts: RevocationAlert[] = [];

    for (const rec of this.targets.values()) {
      const isProfile = rec.id.startsWith('profile:');
      if (rec.lastOcspResult?.status === 'REVOKED') {
        alerts.push({
          severity: 'critical',
          code: 'CERT_REVOKED',
          targetId: rec.id,
          platform: rec.platform,
          message: `Certificate "${rec.label}" is REVOKED (${rec.lastOcspResult.detail}).`,
        });
        continue;
      }

      if (nowMs > rec.expiresAtMs) {
        alerts.push({
          severity: 'critical',
          code: isProfile ? 'PROFILE_EXPIRED' : 'CERT_EXPIRED',
          targetId: rec.id,
          platform: rec.platform,
          message: `${isProfile ? 'Profile' : 'Certificate'} "${rec.label}" expired.`,
        });
      } else if (rec.expiresAtMs - nowMs <= this.warningWindowMs) {
        alerts.push({
          severity: 'warning',
          code: isProfile ? 'PROFILE_EXPIRING_SOON' : 'CERT_EXPIRING_SOON',
          targetId: rec.id,
          platform: rec.platform,
          message: `${isProfile ? 'Profile' : 'Certificate'} "${rec.label}" expires within warning window.`,
        });
      }

      if (
        requireOnlineOcsp &&
        !isProfile &&
        rec.lastOcspResult?.status !== 'GOOD'
      ) {
        alerts.push({
          severity: 'critical',
          code: 'OCSP_UNCHECKED_BLOCKED',
          targetId: rec.id,
          platform: rec.platform,
          message: `Certificate "${rec.label}" lacks verified OCSP GOOD attestation (${rec.lastOcspResult?.status || 'NOT_CHECKED'}).`,
        });
      }
    }

    return alerts;
  }

  /**
   * Fail-closed signing gate: blocks if any monitored target has critical revocation/expiry alerts.
   */
  assertSafeForSigning(nowMs = Date.now(), requireOnlineOcsp = false): {
    allowed: boolean;
    alerts: RevocationAlert[];
  } {
    const alerts = this.evaluateAlerts(nowMs, requireOnlineOcsp);
    const hasCritical = alerts.some((a) => a.severity === 'critical');
    return {
      allowed: !hasCritical,
      alerts,
    };
  }
}

/**
 * Helper to encode a DER OCSPResponse (useful for both OCSP responder relays and deterministic unit tests).
 */
export function buildMockableDerOcspResponse(params: {
  responseStatus: number;
  certStatus: 'GOOD' | 'REVOKED' | 'UNKNOWN';
  revocationTimeGeneralized?: string;
  revocationReason?: number;
}): Uint8Array {
  let certStatusDer: Uint8Array;
  if (params.certStatus === 'GOOD') {
    certStatusDer = derWrap(0x80, new Uint8Array(0)); // [0] IMPLICIT NULL
  } else if (params.certStatus === 'REVOKED') {
    const timeBytes = derWrap(
      0x18,
      new TextEncoder().encode(params.revocationTimeGeneralized || '20261201000000Z')
    );
    const reasonParts: Uint8Array[] = [timeBytes];
    if (typeof params.revocationReason === 'number') {
      reasonParts.push(
        derWrap(0xa0, derWrap(0x0a, Uint8Array.of(params.revocationReason)))
      );
    }
    certStatusDer = derWrap(0xa1, derConcat(reasonParts));
  } else {
    certStatusDer = derWrap(0x82, new Uint8Array(0)); // [2] IMPLICIT NULL
  }

  const dummyCertId = derWrap(0x30, Uint8Array.from([0x05, 0x00]));
  const thisUpdate = derWrap(0x18, new TextEncoder().encode('20261202000000Z'));
  const singleResponse = derWrap(0x30, derConcat([dummyCertId, certStatusDer, thisUpdate]));
  const responsesSeq = derWrap(0x30, singleResponse);
  const responderId = derWrap(0xa2, derWrap(0x04, Uint8Array.from([1, 2, 3, 4])));
  const producedAt = derWrap(0x18, new TextEncoder().encode('20261202000000Z'));
  const tbsRespData = derWrap(0x30, derConcat([responderId, producedAt, responsesSeq]));
  const sigAlg = derWrap(0x30, derConcat([derOid(OID_SHA256), Uint8Array.from([0x05, 0x00])]));
  const sigBits = derWrap(0x03, Uint8Array.from([0x00, 0x01, 0x02]));
  const basicOcsp = derWrap(0x30, derConcat([tbsRespData, sigAlg, sigBits]));

  const respBytes = derWrap(
    0x30,
    derConcat([derOid(OID_BASIC_OCSP_RESPONSE), derWrap(0x04, basicOcsp)])
  );
  const respStatus = derWrap(0x0a, Uint8Array.of(params.responseStatus));
  if (params.responseStatus !== 0) {
    return derWrap(0x30, respStatus);
  }
  return derWrap(0x30, derConcat([respStatus, derWrap(0xa0, respBytes)]));
}
