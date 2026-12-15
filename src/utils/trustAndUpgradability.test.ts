import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue';
import {
  evaluateLaptopUpgradability,
  getBrandTrustProfile,
  getRetailerTrustProfile,
} from './trustAndUpgradability';

test('getRetailerTrustProfile resolves US, regional, and OEM direct retailers accurately', () => {
  const microCenter = getRetailerTrustProfile('Micro Center');
  assert.equal(microCenter.storeKey, 'micro-center');
  assert.ok(microCenter.trustIndex >= 95);
  assert.equal(microCenter.ratingOutOf5, 4.9);
  assert.equal(microCenter.authorizedDistributor, true);
  assert.equal(microCenter.priceMatchAvailable, true);

  const wootware = getRetailerTrustProfile('Wootware');
  assert.equal(wootware.storeKey, 'wootware');
  assert.equal(wootware.trustIndex, 96);
  assert.equal(wootware.tier, 'platinum');

  const newegg = getRetailerTrustProfile('Newegg');
  assert.equal(newegg.storeKey, 'newegg');
  assert.ok(newegg.trustIndex >= 80 && newegg.trustIndex < microCenter.trustIndex);

  const appleDirect = getRetailerTrustProfile('Apple Direct');
  assert.equal(appleDirect.tier, 'platinum');
  assert.ok(appleDirect.trustIndex >= 93);
});

test('getBrandTrustProfile returns calibrated trust index and star rating for all catalogue brands', () => {
  const uniqueBrands = Array.from(new Set(INITIAL_CATALOGUE.map((p) => p.brand)));
  assert.ok(uniqueBrands.length >= 10);

  for (const brand of uniqueBrands) {
    const profile = getBrandTrustProfile(brand);
    assert.equal(profile.brandName, brand);
    assert.ok(profile.trustIndex >= 80 && profile.trustIndex <= 100);
    assert.ok(profile.ratingOutOf5 >= 4.0 && profile.ratingOutOf5 <= 5.0);
    assert.ok(profile.warrantyHonorPct >= 85 && profile.warrantyHonorPct <= 100);
  }

  const fractal = getBrandTrustProfile('Fractal');
  const amd = getBrandTrustProfile('AMD');
  assert.ok(fractal.trustIndex >= 95);
  assert.ok(amd.firmwareLongevityScore >= 95);
});

test('evaluateLaptopUpgradability differentiates Modular, Partial-Storage, and Sealed Unified laptops', () => {
  const framework16 = INITIAL_CATALOGUE.find((p) => p.id === 'laptop-framework-16-ryzen-ai')!;
  const zephyrusG16 = INITIAL_CATALOGUE.find((p) => p.id === 'laptop-rog-zephyrus-g16-2026')!;
  const macbookM4Max = INITIAL_CATALOGUE.find((p) => p.id === 'laptop-macbook-pro-16-m4-max')!;
  const desktopGpu = INITIAL_CATALOGUE.find((p) => p.id === 'gpu-rtx-5090-fe')!;

  // Non-laptops return null
  assert.equal(evaluateLaptopUpgradability(desktopGpu), null);

  // Modular enthusiast laptop (Framework 16): Socketed DDR5 + Dual M.2 + Modular chassis
  const fwReport = evaluateLaptopUpgradability(framework16)!;
  assert.ok(fwReport);
  assert.equal(fwReport.grade, 'Modular Enthusiast');
  assert.equal(fwReport.ramUpgradable, true);
  assert.equal(fwReport.storageUpgradable, true);
  assert.ok(fwReport.score >= 90);
  assert.ok(fwReport.scoreOutOf10 >= 9.0);

  // Partial upgrade laptop (ROG Zephyrus G16): Soldered LPDDR5X + Open M.2 2280 slot
  const zephReport = evaluateLaptopUpgradability(zephyrusG16)!;
  assert.ok(zephReport);
  assert.equal(zephReport.grade, 'Partial Upgrade (Storage)');
  assert.equal(zephReport.ramUpgradable, false);
  assert.equal(zephReport.storageUpgradable, true);
  assert.equal(zephReport.openM2Slots, 1);
  assert.ok(zephReport.score >= 60 && zephReport.score < 80);

  // Sealed Unified SoC laptop (MacBook Pro 16 M4 Max): Non-upgradable RAM & soldered NAND
  const mbpReport = evaluateLaptopUpgradability(macbookM4Max)!;
  assert.ok(mbpReport);
  assert.equal(mbpReport.grade, 'Sealed Unified SoC');
  assert.equal(mbpReport.ramUpgradable, false);
  assert.equal(mbpReport.storageUpgradable, false);
  assert.ok(mbpReport.score < 40);
});
