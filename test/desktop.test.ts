import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifyDesktopImage } from '../src/desktop';

describe('desktop image verification', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const payload = Buffer.from('sample image');
  const version = 'v0.4.0';
  const platform = 'linux-amd64';
  function fixture(product = 'SamuelClient', channel = 'release', protocol = 1) {
    const body = Buffer.from(JSON.stringify({
      product, version, platform, channel, protocol,
      sha256: createHash('sha256').update(payload).digest('hex'),
    }));
    const length = Buffer.alloc(4);
    length.writeUInt32BE(body.length);
    return Buffer.concat([payload, body, sign(null, body, privateKey), length, Buffer.from('HApeer01')]);
  }
  it('checks the digest, signing identity, channel, product, platform, version and protocol', () => {
    const valid = fixture();
    verifyDesktopImage(valid, version, platform, publicKey);
    expect(() => verifyDesktopImage(valid, version, platform)).toThrow();
    expect(() => verifyDesktopImage(valid, 'v0.4.1', platform, publicKey)).toThrow();
    expect(() => verifyDesktopImage(valid, version, 'windows-amd64', publicKey)).toThrow();
    const corrupt = fixture();
    corrupt[0] ^= 1;
    const forged = fixture();
    forged[forged.length - 76] ^= 1;
    for (const bad of [corrupt, forged, payload, fixture('MatchCoreArena'), fixture(undefined, 'development'),
      fixture(undefined, undefined, 2), valid.subarray(0, -1)]) {
      expect(() => verifyDesktopImage(bad, version, platform, publicKey)).toThrow();
    }
  });
});
