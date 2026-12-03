import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  checkDeviceUdidMembership,
  evaluateProfileForSigning,
  inspectPlatformIdentityMetadata,
  isValidAppleUdid,
  parseMobileProvision,
  parseXmlPlist,
  ProfileParseError,
} from './profile';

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

function buildSelfSignedX509Der(opts: {
  cn: string;
  notBeforeUtc: string; // YYMMDDHHMMSSZ
  notAfterUtc: string;
  ocspUrl?: string;
}): Uint8Array {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const spkiDer = new Uint8Array(publicKey.export({ type: 'spki', format: 'der' }));

  const nameSet = derWrap(
    0x31,
    derWrap(
      0x30,
      derConcat([derOid('2.5.4.3'), derWrap(0x0c, new TextEncoder().encode(opts.cn))])
    )
  );
  const nameSeq = derWrap(0x30, nameSet);
  const sha256WithRsa = derWrap(
    0x30,
    derConcat([derOid('1.2.840.113549.1.1.11'), Uint8Array.from([0x05, 0x00])])
  );
  const validity = derWrap(
    0x30,
    derConcat([
      derWrap(0x17, new TextEncoder().encode(opts.notBeforeUtc)),
      derWrap(0x17, new TextEncoder().encode(opts.notAfterUtc)),
    ])
  );

  const tbsParts: Uint8Array[] = [
    derWrap(0xa0, derWrap(0x02, Uint8Array.of(2))), // v3
    derWrap(0x02, Uint8Array.from([0x01, 0x23, 0x45])),
    sha256WithRsa,
    nameSeq,
    validity,
    nameSeq,
    spkiDer,
  ];

  if (opts.ocspUrl) {
    // AuthorityInfoAccess extension (1.3.6.1.5.5.7.1.1) -> SEQUENCE OF AccessDescription(id-ad-ocsp, URI)
    const accessDesc = derWrap(
      0x30,
      derConcat([
        derOid('1.3.6.1.5.5.7.48.1'),
        derWrap(0x86, new TextEncoder().encode(opts.ocspUrl)),
      ])
    );
    const aiaValue = derWrap(0x04, derWrap(0x30, accessDesc));
    const ext = derWrap(0x30, derConcat([derOid('1.3.6.1.5.5.7.1.1'), aiaValue]));
    tbsParts.push(derWrap(0xa3, derWrap(0x30, ext)));
  }

  const tbs = derWrap(0x30, derConcat(tbsParts));
  const sig = new Uint8Array(crypto.sign('sha256', tbs, privateKey));
  const sigBitString = derWrap(0x03, derConcat([Uint8Array.of(0x00), sig]));
  return derWrap(0x30, derConcat([tbs, sha256WithRsa, sigBitString]));
}

function wrapXmlInCmsSignedData(xmlText: string): Uint8Array {
  const plistOctets = derWrap(0x04, new TextEncoder().encode(xmlText));
  const encapContentInfo = derWrap(
    0x30,
    derConcat([derOid('1.2.840.113549.1.7.1'), derWrap(0xa0, plistOctets)])
  );
  const version = derWrap(0x02, Uint8Array.of(1));
  const digestAlgs = derWrap(
    0x31,
    derWrap(0x30, derConcat([derOid('2.16.840.1.101.3.4.2.1'), Uint8Array.from([0x05, 0x00])]))
  );
  const signerInfos = derWrap(0x31, new Uint8Array(0));
  const signedData = derWrap(
    0x30,
    derConcat([version, digestAlgs, encapContentInfo, signerInfos])
  );
  return derWrap(
    0x30,
    derConcat([derOid('1.2.840.113549.1.7.2'), derWrap(0xa0, signedData)])
  );
}

describe('CMS .mobileprovision Parser, UDID Membership & Cross-Device Profile Gate', () => {
  it('parses real DER CMS SignedData + plist + embedded X509 certificates and verifies UDID membership', () => {
    const certDer = buildSelfSignedX509Der({
      cn: 'Apple Development: Omni Architect',
      notBeforeUtc: '250101000000Z',
      notAfterUtc: '300101000000Z',
      ocspUrl: 'http://ocsp.apple.com/ocsp03-wwdrca01',
    });
    const certB64 = Buffer.from(certDer).toString('base64');
    const modernUdid = '00008110-001A2B3C4D5E6F70';
    const legacyUdid = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';

    const plistXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>AppIDName</key><string>LiquidOS Omni</string>
  <key>ApplicationIdentifierPrefix</key><array><string>TEAM123456</string></array>
  <key>CreationDate</key><date>2026-01-01T00:00:00Z</date>
  <key>ExpirationDate</key><date>2028-01-01T00:00:00Z</date>
  <key>Name</key><string>Omni Dev Profile</string>
  <key>Platform</key><array><string>iOS</string></array>
  <key>ProvisionedDevices</key>
  <array>
    <string>${modernUdid}</string>
    <string>${legacyUdid}</string>
  </array>
  <key>TeamIdentifier</key><array><string>TEAM123456</string></array>
  <key>TeamName</key><string>LiquidOS Corp</string>
  <key>UUID</key><string>11111111-2222-3333-4444-555555555555</string>
  <key>DeveloperCertificates</key>
  <array>
    <data>${certB64}</data>
  </array>
  <key>Entitlements</key>
  <dict>
    <key>application-identifier</key><string>TEAM123456.io.liquidos.omni</string>
    <key>com.apple.developer.team-identifier</key><string>TEAM123456</string>
    <key>get-task-allow</key><true/>
    <key>aps-environment</key><string>development</string>
  </dict>
</dict>
</plist>`;

    const cmsBytes = wrapXmlInCmsSignedData(plistXml);
    const profile = parseMobileProvision(cmsBytes);

    expect(profile.uuid).toBe('11111111-2222-3333-4444-555555555555');
    expect(profile.teamIdentifiers).toEqual(['TEAM123456']);
    expect(profile.provisionedDevices).toHaveLength(2);
    expect(profile.developerCertificates).toHaveLength(1);
    expect(profile.developerCertificates[0].ocspUrls).toEqual([
      'http://ocsp.apple.com/ocsp03-wwdrca01',
    ]);
    expect(profile.cmsEnvelope.signatureStatus).toBe('STRUCTURAL_ONLY_APPLE_CA_NOT_RUN');

    // UDID checks
    expect(isValidAppleUdid(modernUdid)).toBe(true);
    expect(isValidAppleUdid(legacyUdid)).toBe(true);
    expect(isValidAppleUdid('not-a-udid')).toBe(false);

    const nowMid2026 = Date.parse('2026-06-01T00:00:00Z');
    const allowedUdid = checkDeviceUdidMembership(profile, modernUdid.toLowerCase(), nowMid2026);
    expect(allowedUdid.allowed).toBe(true);
    expect(allowedUdid.matchType).toBe('EXPLICIT_UDID');

    const deniedUdid = checkDeviceUdidMembership(
      profile,
      '00008110-FFFFFFFFFFFFFFFF',
      nowMid2026
    );
    expect(deniedUdid.allowed).toBe(false);
    expect(deniedUdid.matchType).toBe('DENIED_NOT_IN_PROFILE');

    // Full signing evaluation passes for matching bundle, team, UDID, and entitlement allowlist
    const validEval = evaluateProfileForSigning(profile, {
      expectedBundleId: 'io.liquidos.omni',
      expectedTeamId: 'TEAM123456',
      targetUdid: modernUdid,
      allowedEntitlements: ['get-task-allow', 'aps-environment'],
      nowMs: nowMid2026,
    });
    expect(validEval.valid).toBe(true);
    expect(validEval.status).toBe('VALID');
    expect(validEval.profileKind).toBe('development_adhoc');

    // Disallowed entitlement + bundle mismatch must fail closed
    const blockedEval = evaluateProfileForSigning(profile, {
      expectedBundleId: 'io.other.app',
      expectedTeamId: 'TEAM123456',
      allowedEntitlements: ['aps-environment'], // excludes get-task-allow
      nowMs: nowMid2026,
    });
    expect(blockedEval.valid).toBe(false);
    expect(blockedEval.status).toBe('BLOCKED');
    expect(blockedEval.findings.map((f) => f.code)).toEqual(
      expect.arrayContaining(['ERR_BUNDLE_ID_MISMATCH', 'ERR_DISALLOWED_ENTITLEMENT'])
    );

    // Cross-device metadata inspection
    const iosMeta = inspectPlatformIdentityMetadata({
      platform: 'ios',
      mobileprovisionBytes: cmsBytes,
      nowMs: nowMid2026,
    });
    expect(iosMeta.valid).toBe(true);
    expect(iosMeta.ocspUrls).toEqual(['http://ocsp.apple.com/ocsp03-wwdrca01']);

    const androidMeta = inspectPlatformIdentityMetadata({
      platform: 'android',
      certificatePemOrDer: certDer,
      nowMs: nowMid2026,
    });
    expect(androidMeta.valid).toBe(true);
    expect(androidMeta.subjectSummary).toContain('Omni Architect');
  });

  it('supports Enterprise ProvisionsAllDevices profiles and blocks expired profiles', () => {
    const plistXml = `<plist version="1.0"><dict>
      <key>UUID</key><string>ent-uuid-1</string>
      <key>Name</key><string>Enterprise InHouse</string>
      <key>TeamIdentifier</key><array><string>ENTTEAM99</string></array>
      <key>CreationDate</key><date>2025-01-01T00:00:00Z</date>
      <key>ExpirationDate</key><date>2027-01-01T00:00:00Z</date>
      <key>ProvisionsAllDevices</key><true/>
      <key>Entitlements</key><dict>
        <key>application-identifier</key><string>ENTTEAM99.io.liquidos.*</string>
      </dict>
    </dict></plist>`;

    const profile = parseMobileProvision(wrapXmlInCmsSignedData(plistXml));
    const ok = evaluateProfileForSigning(profile, {
      expectedBundleId: 'io.liquidos.wallet',
      expectedTeamId: 'ENTTEAM99',
      targetUdid: '00008110-1234567890ABCDEF',
      nowMs: Date.parse('2026-06-01T00:00:00Z'),
    });
    expect(ok.valid).toBe(true);
    expect(ok.udidCheck?.matchType).toBe('ENTERPRISE_ALL_DEVICES');

    const expired = evaluateProfileForSigning(profile, {
      expectedBundleId: 'io.liquidos.wallet',
      expectedTeamId: 'ENTTEAM99',
      targetUdid: '00008110-1234567890ABCDEF',
      nowMs: Date.parse('2028-01-01T00:00:00Z'),
    });
    expect(expired.valid).toBe(false);
    expect(expired.findings.some((f) => f.code === 'ERR_PROFILE_EXPIRED')).toBe(true);
  });

  it('rejects unwrapped XML plists and <!ENTITY> XXE payloads', () => {
    const plainXml = new TextEncoder().encode('<plist version="1.0"><dict/></plist>');
    expect(() => parseMobileProvision(plainXml)).toThrowError(ProfileParseError);

    const xxeXml = `<!DOCTYPE plist [<!ENTITY secret SYSTEM "file:///etc/passwd">]><plist><string>&secret;</string></plist>`;
    expect(() => parseXmlPlist(xxeXml)).toThrowError(/ENTITY/i);
  });
});
