import { createHash, createPublicKey, verify, type KeyObject } from 'node:crypto';
import { assetObjectKey, compareVersions, type ReleaseMetadata } from './manifest';
import type { StorageClient } from './storage';

// Same release key and trailer as SamuelClient/desktopipc. The independent
// OTA signing key must never authorize an unsigned desktop peer.
const releaseKey = createPublicKey({
  key: Buffer.from('302a300506032b6570032100' +
    '85147fd071f79fd8a142194f305f64e196b9509602b30d9e5827b35aaa693021', 'hex'),
  format: 'der',
  type: 'spki',
});

export function verifyDesktopImage(
  image: Buffer, version: string, platform: string, key: KeyObject = releaseKey,
): void {
  const footer = image.length - 76;
  if (footer <= 0 || !image.subarray(-8).equals(Buffer.from('HApeer01'))) {
    throw new Error('missing signed desktop image for ' + platform);
  }
  const size = image.readUInt32BE(footer + 64);
  if (!size || size > 1024 || size >= footer) throw new Error('invalid desktop manifest size');
  const body = image.subarray(footer - size, footer);
  const signature = image.subarray(footer, footer + 64);
  if (!verify(null, body, key, signature)) throw new Error('invalid desktop signature');
  const expected = JSON.stringify({
    product: 'SamuelClient', version, platform, channel: 'release', protocol: 1,
    sha256: createHash('sha256').update(image.subarray(0, footer - size)).digest('hex'),
  });
  if (!body.equals(Buffer.from(expected))) throw new Error('desktop identity or image mismatch for ' + platform);
}

export async function checkRollbackImages(
  storage: StorageClient, currentVersion: string, release: ReleaseMetadata,
): Promise<void> {
  if (compareVersions(currentVersion, 'v0.4.0') < 0) return;
  const required = new Set(['linux-amd64', 'windows-amd64']);
  for (const asset of release.assets) {
    const platform = asset.os + '-' + asset.arch;
    if (!required.delete(platform)) throw new Error('unexpected desktop platform ' + platform);
    const image = await storage.getObject(assetObjectKey(release.version, asset.os, asset.arch));
    if (!image || image.length !== asset.size || createHash('sha256').update(image).digest('hex') !== asset.sha256) {
      throw new Error('missing or corrupt rollback image for ' + platform);
    }
    verifyDesktopImage(image, release.version, platform);
  }
  if (required.size) throw new Error('incomplete desktop rollback');
}
