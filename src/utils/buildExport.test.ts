import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue.ts';
import { analyzePcBuild } from './compatibility.ts';
import { collectBuildExportRows, generateBuildMarkdown, slugifyBuildFilename } from './buildExport.ts';

const SAMPLE_BUILD = {
  name: 'AM5 4K Flagship',
  cpuId: 'cpu-ryzen-9-9950x3d',
  motherboardId: 'mb-msi-x870e-tomahawk',
  gpuId: 'gpu-rtx-5090-fe',
  ramId: 'ram-gskill-trident-64gb-6000',
  psuId: 'psu-corsair-hx1200i-atx31',
  caseId: 'case-fractal-north-xl',
};

test('collectBuildExportRows lists all 6 PC slots with localized pricing and retailers', () => {
  const rows = collectBuildExportRows(SAMPLE_BUILD, INITIAL_CATALOGUE, 'ZA');
  assert.equal(rows.length, 6);
  assert.equal(rows[0].slotLabel, 'CPU');
  assert.equal(rows[0].productName, 'AMD Ryzen 9 9950X3D');
  assert.equal(rows[0].retailer, 'Wootware');
  assert.ok(rows[0].formattedPrice.startsWith('R '));
});

test('generateBuildMarkdown produces valid Markdown table, totals, and compatibility checks', () => {
  const analysis = analyzePcBuild(SAMPLE_BUILD, INITIAL_CATALOGUE);
  const md = generateBuildMarkdown(SAMPLE_BUILD, INITIAL_CATALOGUE, analysis, 'ZA');

  assert.ok(md.includes('## AM5 4K Flagship -- SiliconIndex PC Build'));
  assert.ok(md.includes('South Africa (ZAR'));
  assert.ok(md.includes('| Component | Selected Hardware | Key Spec | Best Retailer | Landed Price |'));
  assert.ok(md.includes('AMD Ryzen 9 9950X3D'));
  assert.ok(md.includes('Wootware'));
  assert.ok(md.includes('### Compatibility Checks'));
  assert.ok(md.includes('[PASS]'));
});

test('slugifyBuildFilename sanitizes custom build titles', () => {
  assert.equal(slugifyBuildFilename('AM5 4K Flagship!!', 'md'), 'am5-4k-flagship.md');
  assert.equal(slugifyBuildFilename('   ', 'png'), 'siliconindex-build.png');
});
