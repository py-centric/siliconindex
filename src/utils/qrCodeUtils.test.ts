import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue.ts';
import { buildShareableBuildUrl, parseShareableBuildUrl } from './buildShare.ts';
import { buildShareableTextSnippet, embedBuildMetadataInPng, extractBuildMetadataFromPng, generateBuildQrDataUrl } from './qrCodeUtils.ts';

describe('qrCodeUtils', () => {
  const sampleBuild = {
    name: 'Liquid Glass 4K Rig',
    cpuId: 'cpu-ryzen-9-9950x3d',
    motherboardId: 'mb-msi-x870e-tomahawk',
    gpuId: 'gpu-rtx-5090-fe',
    ramId: 'ram-gskill-trident-64gb-6000',
    psuId: 'psu-corsair-hx1200i-atx31',
    caseId: 'case-fractal-north-xl',
  };

  it('generates a valid QR PNG data URL and round-trips embedded build metadata', async () => {
    const shareUrl = buildShareableBuildUrl('https://siliconindex.app/', sampleBuild, 'US');
    const dataUrl = await generateBuildQrDataUrl(shareUrl, false);
    assert.ok(dataUrl.startsWith('data:image/png;base64,'));

    const rawBytes = Uint8Array.from(
      Buffer.from(dataUrl.slice('data:image/png;base64,'.length), 'base64')
    );
    const extracted = extractBuildMetadataFromPng(rawBytes);
    assert.equal(extracted, shareUrl);

    const parsed = parseShareableBuildUrl(extracted!, INITIAL_CATALOGUE);
    assert.equal(parsed.valid, true);
    assert.equal(parsed.importedCount, 6);
    assert.equal(parsed.build?.name, 'Liquid Glass 4K Rig');
  });

  it('returns null safely for non-PNG payloads', () => {
    const fake = new Uint8Array([1, 2, 3, 4, 5]);
    assert.equal(extractBuildMetadataFromPng(fake), null);
    assert.deepEqual(embedBuildMetadataInPng(fake, 'https://example.com'), fake);
  });

  it('formats a readable shareable text link snippet with components and URL', () => {
    const shareUrl = buildShareableBuildUrl('https://siliconindex.app/', sampleBuild, 'ZA');
    const snippet = buildShareableTextSnippet(sampleBuild, INITIAL_CATALOGUE, 'ZA', shareUrl);
    assert.ok(snippet.includes('Liquid Glass 4K Rig'));
    assert.ok(snippet.includes('AMD Ryzen 9 9950X3D'));
    assert.ok(snippet.includes(shareUrl));
  });
});
