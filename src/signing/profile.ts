/**
 * CMS `.mobileprovision` Parser, UDID Membership & Cross-Device Profile Gate
 * (src/signing/profile.ts)
 *
 * Parses real DER-encoded PKCS#7 / CMS SignedData `.mobileprovision` envelopes without
 * shelling out to macOS `security cms -D`, extracts the encapsulated XML Property List,
 * validates embedded X.509 developer certificates with Node `crypto.X509Certificate`,
 * enforces UDID membership, bundle-ID/wildcard matching, expiration, and entitlement
 * allowlists, and provides an explicit authority notice separating DER/plist parsing
 * from Apple Root CA cryptographic CMS trust verification.
 */

import crypto from 'node:crypto';
import type { ArtifactPlatform } from '../artifacts/artifactStore';

export class ProfileParseError extends Error {
  readonly code:
    | 'ERR_EMPTY_PROFILE'
    | 'ERR_NOT_CMS_SIGNED_DATA'
    | 'ERR_MALFORMED_ASN1'
    | 'ERR_PLIST_MISSING'
    | 'ERR_PLIST_UNSAFE_XML'
    | 'ERR_PLIST_MALFORMED';

  constructor(code: ProfileParseError['code'], message: string) {
    super(message);
    this.name = 'ProfileParseError';
    this.code = code;
  }
}

export interface Asn1Node {
  tagClass: number;
  constructed: boolean;
  tagNumber: number;
  headerLength: number;
  length: number;
  valueStart: number;
  valueEnd: number;
  bytes: Uint8Array;
  children?: Asn1Node[];
}

export interface ParsedDeveloperCertificate {
  subject: string;
  issuer: string;
  serialNumber: string;
  validFrom: string;
  validTo: string;
  validFromMs: number;
  validToMs: number;
  fingerprint256: string;
  ocspUrls: string[];
  rawDerBase64: string;
}

export interface MobileProvisionProfile {
  uuid: string;
  name: string;
  teamName: string;
  teamIdentifiers: string[];
  appIdName: string;
  applicationIdentifierPrefix: string[];
  creationDate: string;
  creationDateMs: number;
  expirationDate: string;
  expirationDateMs: number;
  platforms: string[];
  provisionedDevices: string[];
  provisionsAllDevices: boolean;
  entitlements: Record<string, unknown>;
  developerCertificates: ParsedDeveloperCertificate[];
  cmsEnvelope: {
    contentTypeOid: string;
    encapContentTypeOid: string;
    signerCount: number;
    signatureStatus: 'STRUCTURAL_ONLY_APPLE_CA_NOT_RUN';
  };
}

export interface ProfileUdidCheckResult {
  allowed: boolean;
  matchType:
    | 'EXPLICIT_UDID'
    | 'ENTERPRISE_ALL_DEVICES'
    | 'DENIED_NOT_IN_PROFILE'
    | 'DENIED_EXPIRED'
    | 'DENIED_INVALID_UDID';
  normalizedUdid: string;
  reason: string;
}

export interface ProfileSigningEvaluation {
  valid: boolean;
  status: 'VALID' | 'BLOCKED';
  findings: Array<{ code: string; message: string }>;
  profileKind: 'development_adhoc' | 'enterprise_in_house' | 'app_store_distribution';
  matchedApplicationIdentifier: string | null;
  udidCheck?: ProfileUdidCheckResult;
  activeCertificateCount: number;
}

const OID_SIGNED_DATA = '1.2.840.113549.1.7.2';
const OID_DATA = '1.2.840.113549.1.7.1';
const MAX_ASN1_DEPTH = 32;
const FORBIDDEN_RECORD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Parses a single ASN.1 DER TLV node and recursively decodes constructed containers.
 */
export function parseAsn1Der(
  input: Uint8Array,
  offset = 0,
  depth = 0
): Asn1Node {
  if (depth > MAX_ASN1_DEPTH) {
    throw new ProfileParseError('ERR_MALFORMED_ASN1', 'ASN.1 nesting depth exceeded limit.');
  }
  if (offset >= input.byteLength) {
    throw new ProfileParseError('ERR_MALFORMED_ASN1', 'Unexpected end of ASN.1 DER input.');
  }

  const firstTag = input[offset];
  const tagClass = (firstTag & 0xc0) >>> 6;
  const constructed = (firstTag & 0x20) !== 0;
  let tagNumber = firstTag & 0x1f;
  let cursor = offset + 1;

  if (tagNumber === 0x1f) {
    tagNumber = 0;
    let count = 0;
    while (cursor < input.byteLength) {
      const b = input[cursor++];
      tagNumber = (tagNumber << 7) | (b & 0x7f);
      count += 1;
      if (count > 4) {
        throw new ProfileParseError('ERR_MALFORMED_ASN1', 'ASN.1 high-tag-number overflow.');
      }
      if ((b & 0x80) === 0) break;
    }
  }

  if (cursor >= input.byteLength) {
    throw new ProfileParseError('ERR_MALFORMED_ASN1', 'Truncated ASN.1 length byte.');
  }

  const lenByte = input[cursor++];
  let length = 0;
  if ((lenByte & 0x80) === 0) {
    length = lenByte;
  } else {
    const octets = lenByte & 0x7f;
    if (octets === 0) {
      throw new ProfileParseError(
        'ERR_MALFORMED_ASN1',
        'Indefinite-length BER encoding is disallowed in DER parser.'
      );
    }
    if (octets > 4 || cursor + octets > input.byteLength) {
      throw new ProfileParseError('ERR_MALFORMED_ASN1', 'Invalid ASN.1 long-form length.');
    }
    for (let i = 0; i < octets; i += 1) {
      length = (length << 8) | input[cursor++];
    }
  }

  const headerLength = cursor - offset;
  const valueStart = cursor;
  const valueEnd = valueStart + length;
  if (valueEnd > input.byteLength || length < 0) {
    throw new ProfileParseError(
      'ERR_MALFORMED_ASN1',
      `ASN.1 value out of bounds (${valueEnd} > ${input.byteLength}).`
    );
  }

  const node: Asn1Node = {
    tagClass,
    constructed,
    tagNumber,
    headerLength,
    length,
    valueStart,
    valueEnd,
    bytes: input.subarray(offset, valueEnd),
  };

  if (constructed) {
    const children: Asn1Node[] = [];
    let childCursor = valueStart;
    while (childCursor < valueEnd) {
      const child = parseAsn1Der(input, childCursor, depth + 1);
      children.push(child);
      childCursor = child.valueEnd;
    }
    node.children = children;
  }

  return node;
}

export function decodeAsn1Oid(node: Asn1Node, source: Uint8Array): string {
  if (node.tagClass !== 0 || node.tagNumber !== 6 || node.length === 0) {
    throw new ProfileParseError('ERR_MALFORMED_ASN1', 'Expected ASN.1 OBJECT IDENTIFIER.');
  }
  const bytes = source.subarray(node.valueStart, node.valueEnd);
  const first = bytes[0];
  const parts: number[] = [Math.floor(first / 40), first % 40];
  let acc = 0;
  for (let i = 1; i < bytes.length; i += 1) {
    const b = bytes[i];
    acc = (acc << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) {
      parts.push(acc);
      acc = 0;
    }
  }
  return parts.join('.');
}

function collectOctetStringBytes(node: Asn1Node, source: Uint8Array): Uint8Array {
  if (node.tagClass === 0 && node.tagNumber === 4 && !node.constructed) {
    return source.subarray(node.valueStart, node.valueEnd);
  }
  if (node.constructed && node.children && node.children.length > 0) {
    const chunks = node.children.map((c) => collectOctetStringBytes(c, source));
    const total = chunks.reduce((s, c) => s + c.byteLength, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.byteLength;
    }
    return out;
  }
  throw new ProfileParseError('ERR_MALFORMED_ASN1', 'Expected OCTET STRING inside CMS eContent.');
}

/**
 * Extracts encapsulated plist XML bytes from a DER-encoded CMS SignedData `.mobileprovision`.
 */
export function extractCmsSignedDataPlistBytes(cmsBytes: Uint8Array): {
  plistBytes: Uint8Array;
  contentTypeOid: string;
  encapContentTypeOid: string;
  signerCount: number;
} {
  if (!cmsBytes || cmsBytes.byteLength === 0) {
    throw new ProfileParseError('ERR_EMPTY_PROFILE', 'Mobileprovision payload is empty.');
  }

  const root = parseAsn1Der(cmsBytes, 0);
  if (root.tagClass !== 0 || root.tagNumber !== 16 || !root.children || root.children.length < 2) {
    throw new ProfileParseError(
      'ERR_NOT_CMS_SIGNED_DATA',
      'Root ASN.1 element is not a valid CMS ContentInfo SEQUENCE.'
    );
  }

  const contentTypeOid = decodeAsn1Oid(root.children[0], cmsBytes);
  if (contentTypeOid !== OID_SIGNED_DATA) {
    throw new ProfileParseError(
      'ERR_NOT_CMS_SIGNED_DATA',
      `Unexpected CMS ContentType OID ${contentTypeOid} (expected SignedData ${OID_SIGNED_DATA}).`
    );
  }

  // content [0] EXPLICIT SignedData SEQUENCE
  const contentWrapper = root.children[1];
  const signedData = contentWrapper.children?.[0];
  if (!signedData || signedData.tagClass !== 0 || signedData.tagNumber !== 16 || !signedData.children) {
    throw new ProfileParseError('ERR_NOT_CMS_SIGNED_DATA', 'Missing SignedData SEQUENCE.');
  }

  // SignedData ::= SEQUENCE { version, digestAlgorithms, encapContentInfo, [0] certs?, [1] crls?, signerInfos }
  if (signedData.children.length < 4) {
    throw new ProfileParseError('ERR_NOT_CMS_SIGNED_DATA', 'SignedData missing required fields.');
  }

  const encapContentInfo = signedData.children[2];
  if (
    encapContentInfo.tagClass !== 0 ||
    encapContentInfo.tagNumber !== 16 ||
    !encapContentInfo.children ||
    encapContentInfo.children.length < 2
  ) {
    throw new ProfileParseError('ERR_PLIST_MISSING', 'CMS encapContentInfo missing payload.');
  }

  const encapContentTypeOid = decodeAsn1Oid(encapContentInfo.children[0], cmsBytes);
  if (encapContentTypeOid !== OID_DATA) {
    throw new ProfileParseError(
      'ERR_NOT_CMS_SIGNED_DATA',
      `Unexpected encapsulated content OID ${encapContentTypeOid} (expected id-data ${OID_DATA}).`
    );
  }

  const eContentWrapper = encapContentInfo.children[1];
  const plistNode = eContentWrapper.children?.[0];
  if (!plistNode) {
    throw new ProfileParseError('ERR_PLIST_MISSING', 'CMS eContent wrapper has no OCTET STRING.');
  }

  const plistBytes = collectOctetStringBytes(plistNode, cmsBytes);
  const lastChild = signedData.children[signedData.children.length - 1];
  const signerCount =
    lastChild && lastChild.tagClass === 0 && lastChild.tagNumber === 17
      ? lastChild.children?.length ?? 0
      : 0;

  return {
    plistBytes,
    contentTypeOid,
    encapContentTypeOid,
    signerCount,
  };
}

function unescapeXmlText(raw: string): string {
  return raw
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

interface XmlToken {
  type: 'open' | 'close' | 'self' | 'text';
  tag?: string;
  value: string;
}

function tokenizePlistXml(xml: string): XmlToken[] {
  if (/<!ENTITY\b/i.test(xml)) {
    throw new ProfileParseError(
      'ERR_PLIST_UNSAFE_XML',
      'XML plist contains disallowed <!ENTITY declaration.'
    );
  }

  // Strip XML declaration, DOCTYPE plist header, and comments
  const cleaned = xml
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const tokens: XmlToken[] = [];
  let cursor = 0;
  while (cursor < cleaned.length) {
    const lt = cleaned.indexOf('<', cursor);
    if (lt < 0) {
      const tail = cleaned.slice(cursor);
      if (tail.trim()) tokens.push({ type: 'text', value: tail });
      break;
    }
    if (lt > cursor) {
      const text = cleaned.slice(cursor, lt);
      if (text.trim()) tokens.push({ type: 'text', value: text });
    }
    const gt = cleaned.indexOf('>', lt + 1);
    if (gt < 0) {
      throw new ProfileParseError('ERR_PLIST_MALFORMED', 'Unclosed XML tag inside plist.');
    }
    const rawTag = cleaned.slice(lt + 1, gt).trim();
    if (rawTag.startsWith('/')) {
      tokens.push({ type: 'close', tag: rawTag.slice(1).trim(), value: rawTag });
    } else if (rawTag.endsWith('/')) {
      const tag = rawTag.slice(0, -1).trim().split(/\s+/)[0];
      tokens.push({ type: 'self', tag, value: rawTag });
    } else {
      const tag = rawTag.split(/\s+/)[0];
      tokens.push({ type: 'open', tag, value: rawTag });
    }
    cursor = gt + 1;
  }

  return tokens;
}

/**
 * Parses an Apple XML Property List string into typed JS values safely (no XXE / proto pollution).
 */
export function parseXmlPlist(xml: string): unknown {
  const tokens = tokenizePlistXml(xml);
  let idx = 0;

  function peek(): XmlToken | undefined {
    return tokens[idx];
  }
  function next(): XmlToken | undefined {
    return tokens[idx++];
  }

  function readInnerText(expectedCloseTag: string): string {
    let text = '';
    while (idx < tokens.length) {
      const tok = next()!;
      if (tok.type === 'close' && tok.tag === expectedCloseTag) {
        return unescapeXmlText(text);
      }
      if (tok.type === 'text') {
        text += tok.value;
      } else {
        throw new ProfileParseError(
          'ERR_PLIST_MALFORMED',
          `Unexpected nested tag inside <${expectedCloseTag}>.`
        );
      }
    }
    throw new ProfileParseError('ERR_PLIST_MALFORMED', `Missing </${expectedCloseTag}> closing tag.`);
  }

  function parseValue(): unknown {
    const tok = next();
    if (!tok) {
      throw new ProfileParseError('ERR_PLIST_MALFORMED', 'Unexpected end of plist tokens.');
    }
    if (tok.type === 'self') {
      if (tok.tag === 'true') return true;
      if (tok.tag === 'false') return false;
      if (tok.tag === 'dict') return Object.create(null);
      if (tok.tag === 'array') return [];
      if (tok.tag === 'string') return '';
      if (tok.tag === 'data') return new Uint8Array(0);
      throw new ProfileParseError('ERR_PLIST_MALFORMED', `Unsupported self-closing tag <${tok.tag}/>.`);
    }
    if (tok.type !== 'open') {
      throw new ProfileParseError('ERR_PLIST_MALFORMED', `Unexpected plist token ${tok.value}.`);
    }

    switch (tok.tag) {
      case 'plist': {
        const inner = parseValue();
        const close = next();
        if (!close || close.type !== 'close' || close.tag !== 'plist') {
          throw new ProfileParseError('ERR_PLIST_MALFORMED', 'Missing </plist> closing tag.');
        }
        return inner;
      }
      case 'dict': {
        const obj: Record<string, unknown> = {};
        while (idx < tokens.length) {
          const p = peek()!;
          if (p.type === 'close' && p.tag === 'dict') {
            next();
            return obj;
          }
          const keyTok = next();
          if (!keyTok || keyTok.type !== 'open' || keyTok.tag !== 'key') {
            throw new ProfileParseError('ERR_PLIST_MALFORMED', 'Expected <key> inside <dict>.');
          }
          const key = readInnerText('key');
          const val = parseValue();
          if (!FORBIDDEN_RECORD_KEYS.has(key)) {
            Object.defineProperty(obj, key, {
              value: val,
              enumerable: true,
              writable: true,
              configurable: true,
            });
          }
        }
        throw new ProfileParseError('ERR_PLIST_MALFORMED', 'Unclosed <dict>.');
      }
      case 'array': {
        const arr: unknown[] = [];
        while (idx < tokens.length) {
          const p = peek()!;
          if (p.type === 'close' && p.tag === 'array') {
            next();
            return arr;
          }
          arr.push(parseValue());
        }
        throw new ProfileParseError('ERR_PLIST_MALFORMED', 'Unclosed <array>.');
      }
      case 'string':
        return readInnerText('string');
      case 'integer': {
        const raw = readInnerText('integer').trim();
        const n = Number.parseInt(raw, 10);
        if (!Number.isSafeInteger(n)) {
          throw new ProfileParseError('ERR_PLIST_MALFORMED', `Unsafe plist integer: ${raw}`);
        }
        return n;
      }
      case 'real': {
        const raw = readInnerText('real').trim();
        const n = Number(raw);
        if (!Number.isFinite(n)) {
          throw new ProfileParseError('ERR_PLIST_MALFORMED', `Invalid plist real: ${raw}`);
        }
        return n;
      }
      case 'date': {
        const raw = readInnerText('date').trim();
        if (Number.isNaN(Date.parse(raw))) {
          throw new ProfileParseError('ERR_PLIST_MALFORMED', `Invalid plist date: ${raw}`);
        }
        return raw;
      }
      case 'data': {
        const b64 = readInnerText('data').replace(/\s+/g, '');
        return new Uint8Array(Buffer.from(b64, 'base64'));
      }
      case 'true':
        readInnerText('true');
        return true;
      case 'false':
        readInnerText('false');
        return false;
      default:
        throw new ProfileParseError('ERR_PLIST_MALFORMED', `Unknown plist tag <${tok.tag}>.`);
    }
  }

  return parseValue();
}

export function extractOcspUrlsFromX509(cert: crypto.X509Certificate): string[] {
  const infoAccess = cert.infoAccess;
  if (!infoAccess) return [];
  const urls: string[] = [];
  for (const line of infoAccess.split('\n')) {
    const m = /OCSP\s*-\s*URI:(https?:\/\/\S+)/i.exec(line.trim());
    if (m && m[1]) {
      urls.push(m[1]);
    }
  }
  return urls;
}

function parseEmbeddedCertificates(rawCerts: unknown): ParsedDeveloperCertificate[] {
  if (!Array.isArray(rawCerts)) return [];
  const parsed: ParsedDeveloperCertificate[] = [];
  for (const item of rawCerts) {
    if (!(item instanceof Uint8Array) || item.byteLength === 0) continue;
    try {
      const cert = new crypto.X509Certificate(Buffer.from(item));
      parsed.push({
        subject: cert.subject,
        issuer: cert.issuer,
        serialNumber: cert.serialNumber,
        validFrom: cert.validFrom,
        validTo: cert.validTo,
        validFromMs: Date.parse(cert.validFrom),
        validToMs: Date.parse(cert.validTo),
        fingerprint256: cert.fingerprint256,
        ocspUrls: extractOcspUrlsFromX509(cert),
        rawDerBase64: Buffer.from(item).toString('base64'),
      });
    } catch {
      // Skip unparseable certificate bytes rather than crashing other certificates
    }
  }
  return parsed;
}

/**
 * Parses a binary `.mobileprovision` CMS SignedData file into structured profile metadata.
 */
export function parseMobileProvision(cmsBytes: Uint8Array): MobileProvisionProfile {
  const cms = extractCmsSignedDataPlistBytes(cmsBytes);
  const xmlText = new TextDecoder('utf-8', { fatal: false }).decode(cms.plistBytes);
  const parsed = parseXmlPlist(xmlText);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ProfileParseError('ERR_PLIST_MALFORMED', 'Top-level plist element must be <dict>.');
  }
  const d = parsed as Record<string, unknown>;

  const creationDate = String(d.CreationDate || '');
  const expirationDate = String(d.ExpirationDate || '');
  const creationDateMs = Date.parse(creationDate);
  const expirationDateMs = Date.parse(expirationDate);

  if (!d.UUID || Number.isNaN(expirationDateMs)) {
    throw new ProfileParseError(
      'ERR_PLIST_MALFORMED',
      'Mobileprovision plist missing required UUID or ExpirationDate.'
    );
  }

  return {
    uuid: String(d.UUID),
    name: String(d.Name || ''),
    teamName: String(d.TeamName || ''),
    teamIdentifiers: Array.isArray(d.TeamIdentifier) ? d.TeamIdentifier.map(String) : [],
    appIdName: String(d.AppIDName || ''),
    applicationIdentifierPrefix: Array.isArray(d.ApplicationIdentifierPrefix)
      ? d.ApplicationIdentifierPrefix.map(String)
      : [],
    creationDate,
    creationDateMs: Number.isNaN(creationDateMs) ? 0 : creationDateMs,
    expirationDate,
    expirationDateMs,
    platforms: Array.isArray(d.Platform) ? d.Platform.map(String) : [],
    provisionedDevices: Array.isArray(d.ProvisionedDevices)
      ? d.ProvisionedDevices.map((u) => String(u).trim())
      : [],
    provisionsAllDevices: d.ProvisionsAllDevices === true,
    entitlements:
      d.Entitlements && typeof d.Entitlements === 'object' && !Array.isArray(d.Entitlements)
        ? (d.Entitlements as Record<string, unknown>)
        : {},
    developerCertificates: parseEmbeddedCertificates(d.DeveloperCertificates),
    cmsEnvelope: {
      contentTypeOid: cms.contentTypeOid,
      encapContentTypeOid: cms.encapContentTypeOid,
      signerCount: cms.signerCount,
      signatureStatus: 'STRUCTURAL_ONLY_APPLE_CA_NOT_RUN',
    },
  };
}

/**
 * Validates iOS UDID syntax (40-hex legacy or `XXXXXXXX-XXXXXXXXXXXXXXXX` modern Apple Silicon).
 */
export function isValidAppleUdid(rawUdid: string): boolean {
  const s = String(rawUdid || '').trim();
  return /^[a-fA-F0-9]{40}$/.test(s) || /^[a-fA-F0-9]{8}-[a-fA-F0-9]{16}$/.test(s);
}

/**
 * Checks whether a target device UDID is authorized by a `.mobileprovision` profile.
 */
export function checkDeviceUdidMembership(
  profile: MobileProvisionProfile,
  targetUdid: string,
  nowMs = Date.now()
): ProfileUdidCheckResult {
  const normalizedUdid = String(targetUdid || '').trim().toLowerCase();
  if (!isValidAppleUdid(normalizedUdid)) {
    return {
      allowed: false,
      matchType: 'DENIED_INVALID_UDID',
      normalizedUdid,
      reason: `Invalid Apple UDID format: "${targetUdid}".`,
    };
  }

  if (nowMs > profile.expirationDateMs) {
    return {
      allowed: false,
      matchType: 'DENIED_EXPIRED',
      normalizedUdid,
      reason: `Provisioning profile "${profile.name}" expired at ${profile.expirationDate}.`,
    };
  }

  if (profile.provisionsAllDevices) {
    return {
      allowed: true,
      matchType: 'ENTERPRISE_ALL_DEVICES',
      normalizedUdid,
      reason: `Enterprise profile "${profile.name}" authorizes all devices (ProvisionsAllDevices=true).`,
    };
  }

  const matched = profile.provisionedDevices.some(
    (d) => d.trim().toLowerCase() === normalizedUdid
  );
  if (matched) {
    return {
      allowed: true,
      matchType: 'EXPLICIT_UDID',
      normalizedUdid,
      reason: `UDID ${normalizedUdid} is listed in profile "${profile.name}".`,
    };
  }

  return {
    allowed: false,
    matchType: 'DENIED_NOT_IN_PROFILE',
    normalizedUdid,
    reason: `UDID ${normalizedUdid} is NOT provisioned in "${profile.name}" (${profile.provisionedDevices.length} registered devices).`,
  };
}

function matchAppleAppIdentifier(pattern: string, teamId: string, bundleId: string): boolean {
  const expectedPrefix = `${teamId}.`;
  if (!pattern.startsWith(expectedPrefix)) return false;
  const suffix = pattern.slice(expectedPrefix.length);
  if (suffix === '*') return true;
  if (suffix.endsWith('.*')) {
    const base = suffix.slice(0, -1); // retains trailing '.'
    return bundleId.startsWith(base);
  }
  return suffix === bundleId;
}

/**
 * Validates full provisioning profile suitability against target bundle ID, team ID, UDID,
 * active developer certificates, and entitlement allowlist before signing runs.
 */
export function evaluateProfileForSigning(
  profile: MobileProvisionProfile,
  opts: {
    expectedBundleId: string;
    expectedTeamId?: string;
    targetUdid?: string;
    allowedEntitlements?: string[];
    nowMs?: number;
  }
): ProfileSigningEvaluation {
  const nowMs = opts.nowMs ?? Date.now();
  const findings: Array<{ code: string; message: string }> = [];

  if (nowMs > profile.expirationDateMs) {
    findings.push({
      code: 'ERR_PROFILE_EXPIRED',
      message: `Profile "${profile.name}" expired at ${profile.expirationDate}.`,
    });
  }

  const teamId =
    opts.expectedTeamId ||
    String(profile.entitlements['com.apple.developer.team-identifier'] || profile.teamIdentifiers[0] || '');

  if (opts.expectedTeamId && !profile.teamIdentifiers.includes(opts.expectedTeamId)) {
    findings.push({
      code: 'ERR_TEAM_ID_MISMATCH',
      message: `Profile teamIdentifiers [${profile.teamIdentifiers.join(', ')}] do not include expected "${opts.expectedTeamId}".`,
    });
  }

  const appIdEntitlement =
    typeof profile.entitlements['application-identifier'] === 'string'
      ? profile.entitlements['application-identifier']
      : null;

  if (!appIdEntitlement || !teamId || !matchAppleAppIdentifier(appIdEntitlement, teamId, opts.expectedBundleId)) {
    findings.push({
      code: 'ERR_BUNDLE_ID_MISMATCH',
      message: `Profile application-identifier "${appIdEntitlement || 'missing'}" does not cover "${teamId}.${opts.expectedBundleId}".`,
    });
  }

  if (opts.allowedEntitlements) {
    const allowedSet = new Set([
      ...opts.allowedEntitlements,
      'application-identifier',
      'com.apple.developer.team-identifier',
      'keychain-access-groups',
    ]);
    for (const key of Object.keys(profile.entitlements)) {
      if (!allowedSet.has(key)) {
        findings.push({
          code: 'ERR_DISALLOWED_ENTITLEMENT',
          message: `Profile entitlement "${key}" is outside contract allowlist.`,
        });
      }
    }
  }

  const activeCerts = profile.developerCertificates.filter(
    (c) => nowMs >= c.validFromMs && nowMs <= c.validToMs
  );
  if (profile.developerCertificates.length > 0 && activeCerts.length === 0) {
    findings.push({
      code: 'ERR_ALL_CERTS_EXPIRED',
      message: 'All embedded DeveloperCertificates in provisioning profile are expired or not yet valid.',
    });
  }

  let udidCheck: ProfileUdidCheckResult | undefined;
  const profileKind: ProfileSigningEvaluation['profileKind'] = profile.provisionsAllDevices
    ? 'enterprise_in_house'
    : profile.provisionedDevices.length > 0
    ? 'development_adhoc'
    : 'app_store_distribution';

  if (opts.targetUdid) {
    if (profileKind === 'app_store_distribution') {
      udidCheck = {
        allowed: true,
        matchType: 'EXPLICIT_UDID',
        normalizedUdid: opts.targetUdid.trim().toLowerCase(),
        reason: 'App Store distribution profile does not restrict individual test UDIDs.',
      };
    } else {
      udidCheck = checkDeviceUdidMembership(profile, opts.targetUdid, nowMs);
      if (!udidCheck.allowed) {
        findings.push({
          code: udidCheck.matchType,
          message: udidCheck.reason,
        });
      }
    }
  }

  return {
    valid: findings.length === 0,
    status: findings.length === 0 ? 'VALID' : 'BLOCKED',
    findings,
    profileKind,
    matchedApplicationIdentifier: appIdEntitlement,
    udidCheck,
    activeCertificateCount: activeCerts.length,
  };
}

/**
 * Interoperable cross-device profile summary bridging iOS `.mobileprovision`, Android upload/signing
 * X.509 certificates, and Web/PWA targets under one unified status type.
 */
export function inspectPlatformIdentityMetadata(params: {
  platform: ArtifactPlatform;
  mobileprovisionBytes?: Uint8Array;
  certificatePemOrDer?: string | Uint8Array;
  nowMs?: number;
}): {
  platform: ArtifactPlatform;
  valid: boolean;
  expiresAtMs: number | null;
  ocspUrls: string[];
  subjectSummary: string;
} {
  const nowMs = params.nowMs ?? Date.now();
  if (params.platform === 'ios' && params.mobileprovisionBytes) {
    const prof = parseMobileProvision(params.mobileprovisionBytes);
    const ocspUrls = Array.from(
      new Set(prof.developerCertificates.flatMap((c) => c.ocspUrls))
    );
    return {
      platform: 'ios',
      valid: nowMs <= prof.expirationDateMs,
      expiresAtMs: prof.expirationDateMs,
      ocspUrls,
      subjectSummary: `${prof.name} (${prof.uuid})`,
    };
  }

  if (params.certificatePemOrDer) {
    const cert = new crypto.X509Certificate(
      typeof params.certificatePemOrDer === 'string'
        ? params.certificatePemOrDer
        : Buffer.from(params.certificatePemOrDer)
    );
    const fromMs = Date.parse(cert.validFrom);
    const toMs = Date.parse(cert.validTo);
    return {
      platform: params.platform,
      valid: nowMs >= fromMs && nowMs <= toMs,
      expiresAtMs: toMs,
      ocspUrls: extractOcspUrlsFromX509(cert),
      subjectSummary: cert.subject,
    };
  }

  return {
    platform: params.platform,
    valid: params.platform === 'web_wasm',
    expiresAtMs: null,
    ocspUrls: [],
    subjectSummary: params.platform === 'web_wasm' ? 'WebCrypto/Ed25519 origin target' : 'Unconfigured',
  };
}
