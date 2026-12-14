import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOGUE } from '../data/catalogue.ts';
import { buildDynamicPowerChartData, build3dRigExplanation } from './powerChartAnd3d.ts';

test('buildDynamicPowerChartData tracks cumulative wattage vs PSU capacity as components are added', () => {
  // Partial build: only CPU + PSU selected
  const partialBuild = {
    name: 'Partial Rig',
    cpuId: 'cpu-ryzen-7-9800x3d', // 120W TDP
    psuId: 'psu-corsair-rm750e-atx31', // 750W PSU
  };

  const partialReport = buildDynamicPowerChartData(partialBuild, INITIAL_CATALOGUE);
  assert.equal(partialReport.selectedPsuWatts, 750);
  assert.equal(partialReport.cumulativeSteps.length, 5);
  assert.equal(partialReport.totalEstimatedWatts, 235); // 115W platform overhead + 120W CPU
  assert.equal(
    partialReport.cumulativeSteps[partialReport.cumulativeSteps.length - 1].cumulativeWatts,
    partialReport.totalEstimatedWatts
  );
  assert.equal(partialReport.status, 'optimal');
  assert.equal(partialReport.headroomWatts, 515);

  // Full 4K flagship build with RTX 5090 (575W) + 9950X3D (170W) on 750W PSU -> deficit
  const overloadedBuild = {
    name: 'Overloaded 750W Rig',
    cpuId: 'cpu-ryzen-9-9950x3d',
    motherboardId: 'mb-msi-x870e-tomahawk',
    ramId: 'ram-gskill-trident-64gb-6000',
    gpuId: 'gpu-rtx-5090-fe',
    psuId: 'psu-corsair-rm750e-atx31',
    caseId: 'case-fractal-north-xl',
  };

  const overloadedReport = buildDynamicPowerChartData(overloadedBuild, INITIAL_CATALOGUE);
  assert.equal(overloadedReport.totalEstimatedWatts, 860);
  assert.equal(
    overloadedReport.cumulativeSteps[overloadedReport.cumulativeSteps.length - 1].cumulativeWatts,
    860
  );
  assert.equal(overloadedReport.selectedPsuWatts, 750);
  assert.equal(overloadedReport.status, 'deficit');
  assert.equal(overloadedReport.headroomWatts, -110);

  // Verify cumulative step progression increases monotonically
  for (let i = 1; i < overloadedReport.cumulativeSteps.length; i++) {
    assert.ok(
      overloadedReport.cumulativeSteps[i].cumulativeWatts >=
        overloadedReport.cumulativeSteps[i - 1].cumulativeWatts
    );
  }
});

test('build3dRigExplanation produces spatial, airflow, and fitment metadata for all 6 PC slots', () => {
  const fullBuild = {
    name: 'AM5 4K Halo',
    cpuId: 'cpu-ryzen-9-9950x3d',
    motherboardId: 'mb-msi-x870e-tomahawk',
    ramId: 'ram-gskill-trident-64gb-6000',
    gpuId: 'gpu-rtx-5090-fe',
    psuId: 'psu-corsair-hx1200i-atx31',
    caseId: 'case-fractal-north-xl',
  };

  const explanation = build3dRigExplanation(fullBuild, INITIAL_CATALOGUE);
  assert.equal(explanation.installedCount, 6);
  assert.equal(explanation.orderedNodes.length, 6);
  assert.equal(explanation.nodes.gpu.fitmentStatus, 'verified');
  assert.equal(explanation.nodes.psu.fitmentStatus, 'verified');

  // Test conflict state when 348mm GPU is placed in 325mm SFF case
  const conflictExplanation = build3dRigExplanation(
    {
      ...fullBuild,
      gpuId: 'gpu-rtx-5080-tuf',
      caseId: 'case-formd-t1-compact',
    },
    INITIAL_CATALOGUE
  );
  assert.equal(conflictExplanation.nodes.gpu.fitmentStatus, 'conflict');
  assert.equal(conflictExplanation.nodes.motherboard.fitmentStatus, 'conflict');
});
