import type { HardwareProduct, PcBuildSelection } from '../types/hardware.ts';
import { analyzePcBuild, getSpecValue, type OverclockPowerDeltas, validateComponentClearance } from './compatibility.ts';

export interface PowerStepPoint {
  stepIndex: number;
  slotKey: 'base' | 'motherboard' | 'ram' | 'cpu' | 'gpu';
  slotLabel: string;
  componentName: string;
  isInstalled: boolean;
  stepWatts: number;
  cumulativeWatts: number;
  psuCapacityWatts: number;
  recommendedPsuWatts: number;
  headroomWatts: number;
}

export interface PowerLoadScenarioPoint {
  scenario: string;
  shortLabel: string;
  estimatedWatts: number;
  psuCapacityWatts: number;
  recommendedWatts: number;
  headroomWatts: number;
}

export interface DynamicPowerChartReport {
  cumulativeSteps: PowerStepPoint[];
  loadScenarios: PowerLoadScenarioPoint[];
  totalEstimatedWatts: number;
  selectedPsuWatts: number | null;
  recommendedPsuWatts: number;
  headroomWatts: number | null;
  utilizationPct: number | null;
  status: 'optimal' | 'tight' | 'deficit' | 'no-psu';
}

export type Rig3dSlotId = 'case' | 'motherboard' | 'cpu' | 'ram' | 'gpu' | 'psu';

export interface Rig3dNodeExplanation {
  slot: Rig3dSlotId;
  slotLabel: string;
  componentName: string;
  installed: boolean;
  productId?: string;
  watts: number;
  dimensionsSummary: string;
  spatialRole: string;
  airflowAndBusNote: string;
  fitmentStatus: 'verified' | 'warning' | 'conflict' | 'empty';
  fitmentDetail: string;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  explodedOffset: [number, number, number];
}

export interface Rig3dBuildExplanationReport {
  buildName: string;
  installedCount: number;
  totalWatts: number;
  selectedPsuWatts: number | null;
  airflowSummary: string;
  nodes: Record<Rig3dSlotId, Rig3dNodeExplanation>;
  orderedNodes: Rig3dNodeExplanation[];
}

export function buildDynamicPowerChartData(
  selection: PcBuildSelection,
  catalogue: HardwareProduct[],
  overclockDeltas?: OverclockPowerDeltas
): DynamicPowerChartReport {
  const analysis = analyzePcBuild(selection, catalogue, overclockDeltas);
  const byId = new Map(catalogue.map((p) => [p.id, p]));

  const cpu = selection.cpuId ? byId.get(selection.cpuId) : undefined;
  const gpu = selection.gpuId ? byId.get(selection.gpuId) : undefined;
  const mb = selection.motherboardId ? byId.get(selection.motherboardId) : undefined;
  const ram = selection.ramId ? byId.get(selection.ramId) : undefined;

  const hasAnyPart = Boolean(
    cpu || gpu || mb || ram || selection.psuId || selection.caseId
  );

  const cpuOc = Math.max(0, Math.round(overclockDeltas?.cpuDeltaWatts ?? 0));
  const gpuOc = Math.max(0, Math.round(overclockDeltas?.gpuDeltaWatts ?? 0));

  const mbWatts = mb ? (mb.compatibility.tdpWatts ?? 45) : 0;
  const ramWatts = ram ? (ram.compatibility.tdpWatts ?? 15) : 0;
  const cpuWatts = cpu ? (cpu.compatibility.tdpWatts ?? 0) + cpuOc : 0;
  const gpuWatts = gpu ? (gpu.compatibility.tdpWatts ?? 0) + gpuOc : 0;
  const baseWatts = Math.max(
    0,
    analysis.powerEstimate.totalEstimatedWatts - (mbWatts + ramWatts + cpuWatts + gpuWatts)
  );

  const psuCap = analysis.selectedPsuWatts ?? 0;
  const recPsu = analysis.recommendedPsuWatts;

  const rawSteps: Array<{
    slotKey: PowerStepPoint['slotKey'];
    slotLabel: string;
    componentName: string;
    isInstalled: boolean;
    stepWatts: number;
  }> = [
    {
      slotKey: 'base',
      slotLabel: '1. Platform & NVMe Fans',
      componentName: hasAnyPart ? 'NVMe Storage & Chassis Cooling' : 'Awaiting Selection',
      isInstalled: hasAnyPart,
      stepWatts: baseWatts,
    },
    {
      slotKey: 'motherboard',
      slotLabel: '2. + Motherboard',
      componentName: mb ? mb.name : 'No Motherboard Selected',
      isInstalled: Boolean(mb),
      stepWatts: mbWatts,
    },
    {
      slotKey: 'ram',
      slotLabel: '3. + Memory (RAM)',
      componentName: ram ? ram.name : 'No DDR5 Kit Selected',
      isInstalled: Boolean(ram),
      stepWatts: ramWatts,
    },
    {
      slotKey: 'cpu',
      slotLabel: '4. + Processor (CPU)',
      componentName: cpu
        ? `${cpu.name}${cpuOc > 0 ? ` (+${cpuOc}W OC)` : ''}`
        : 'No CPU Selected',
      isInstalled: Boolean(cpu),
      stepWatts: cpuWatts,
    },
    {
      slotKey: 'gpu',
      slotLabel: '5. + Graphics (GPU)',
      componentName: gpu
        ? `${gpu.name}${gpuOc > 0 ? ` (+${gpuOc}W OC)` : ''}`
        : 'No GPU Selected',
      isInstalled: Boolean(gpu),
      stepWatts: gpuWatts,
    },
  ];

  let runningTotal = 0;
  const cumulativeSteps: PowerStepPoint[] = rawSteps.map((step, idx) => {
    runningTotal += step.stepWatts;
    return {
      stepIndex: idx + 1,
      slotKey: step.slotKey,
      slotLabel: step.slotLabel,
      componentName: step.componentName,
      isInstalled: step.isInstalled,
      stepWatts: step.stepWatts,
      cumulativeWatts: runningTotal,
      psuCapacityWatts: psuCap,
      recommendedPsuWatts: recPsu,
      headroomWatts: psuCap > 0 ? psuCap - runningTotal : 0,
    };
  });

  const totalEstimatedWatts = analysis.powerEstimate.totalEstimatedWatts;
  const idleWatts = Math.round(totalEstimatedWatts * 0.2);
  const gamingWatts = Math.round(totalEstimatedWatts * 0.82);
  const fullLoadWatts = totalEstimatedWatts;
  const transientSpikeWatts = recPsu;

  const loadScenarios: PowerLoadScenarioPoint[] = [
    {
      scenario: 'Desktop Idle & Web',
      shortLabel: 'Idle (20%)',
      estimatedWatts: idleWatts,
      psuCapacityWatts: psuCap,
      recommendedWatts: recPsu,
      headroomWatts: psuCap > 0 ? psuCap - idleWatts : 0,
    },
    {
      scenario: '4K Gaming Workload',
      shortLabel: 'Gaming (82%)',
      estimatedWatts: gamingWatts,
      psuCapacityWatts: psuCap,
      recommendedWatts: recPsu,
      headroomWatts: psuCap > 0 ? psuCap - gamingWatts : 0,
    },
    {
      scenario: '100% Sustained TDP',
      shortLabel: 'Peak TDP (100%)',
      estimatedWatts: fullLoadWatts,
      psuCapacityWatts: psuCap,
      recommendedWatts: recPsu,
      headroomWatts: psuCap > 0 ? psuCap - fullLoadWatts : 0,
    },
    {
      scenario: 'ATX 3.1 Transient +25%',
      shortLabel: 'Transient (+25%)',
      estimatedWatts: transientSpikeWatts,
      psuCapacityWatts: psuCap,
      recommendedWatts: recPsu,
      headroomWatts: psuCap > 0 ? psuCap - transientSpikeWatts : 0,
    },
  ];

  const status: DynamicPowerChartReport['status'] =
    analysis.powerEstimate.psuStatus === 'sufficient'
      ? 'optimal'
      : analysis.powerEstimate.psuStatus === 'tight'
      ? 'tight'
      : analysis.powerEstimate.psuStatus === 'insufficient'
      ? 'deficit'
      : 'no-psu';

  return {
    cumulativeSteps,
    loadScenarios,
    totalEstimatedWatts,
    selectedPsuWatts: analysis.selectedPsuWatts,
    recommendedPsuWatts: recPsu,
    headroomWatts:
      analysis.selectedPsuWatts !== null
        ? analysis.selectedPsuWatts - totalEstimatedWatts
        : null,
    utilizationPct: analysis.powerEstimate.psuUtilizationPct,
    status,
  };
}

export function build3dRigExplanation(
  selection: PcBuildSelection,
  catalogue: HardwareProduct[],
  options?: { frontRadiatorInstalled?: boolean; overclockDeltas?: OverclockPowerDeltas }
): Rig3dBuildExplanationReport {
  const byId = new Map(catalogue.map((p) => [p.id, p]));
  const analysis = analyzePcBuild(selection, catalogue, options?.overclockDeltas);
  const clearance = validateComponentClearance(selection, catalogue, {
    frontRadiatorInstalled: options?.frontRadiatorInstalled,
  });

  const pcCase = selection.caseId ? byId.get(selection.caseId) : undefined;
  const mb = selection.motherboardId ? byId.get(selection.motherboardId) : undefined;
  const cpu = selection.cpuId ? byId.get(selection.cpuId) : undefined;
  const ram = selection.ramId ? byId.get(selection.ramId) : undefined;
  const gpu = selection.gpuId ? byId.get(selection.gpuId) : undefined;
  const psu = selection.psuId ? byId.get(selection.psuId) : undefined;

  const gpuLenCheck = clearance.checks.find((c) => c.id === 'clearance-gpu-length');
  const gpuSlotCheck = clearance.checks.find((c) => c.id === 'clearance-gpu-slots');
  const boardCheck = clearance.checks.find((c) => c.id === 'clearance-motherboard-footprint');
  const ramCheck = clearance.checks.find((c) => c.id === 'clearance-ram-height');

  const socketErr = analysis.findings.find((f) => f.id === 'socket-mismatch');
  const psuDeficit = analysis.findings.find((f) => f.id === 'psu-deficit');
  const psuWarn = analysis.findings.find((f) => f.id === 'psu-headroom-warning');

  const nodes: Record<Rig3dSlotId, Rig3dNodeExplanation> = {
    case: {
      slot: 'case',
      slotLabel: 'Chassis & Airflow Envelope',
      componentName: pcCase ? pcCase.name : 'Reference ATX Mid-Tower Frame',
      installed: Boolean(pcCase),
      productId: pcCase?.id,
      watts: 15,
      dimensionsSummary: pcCase
        ? getSpecValue(pcCase, 'GPU Support') || `${pcCase.compatibility.maxGpuLengthMm ?? 400} mm Max GPU`
        : '413 mm GPU Bay • ATX / mATX / ITX',
      spatialRole:
        'Structural outer frame housing front intake mesh, vertical motherboard tray, bottom PSU shroud, and top exhaust radiator rail.',
      airflowAndBusNote:
        'Cool ambient air enters through the front mesh intake, splits across the GPU vapor chamber and CPU cooler stack, and exits via rear/top exhaust.',
      fitmentStatus:
        clearance.overallStatus === 'conflict'
          ? 'conflict'
          : clearance.overallStatus === 'tight'
          ? 'warning'
          : pcCase
          ? 'verified'
          : 'empty',
      fitmentDetail: clearance.summary,
      cameraPosition: [5.4, 3.2, 6.2],
      cameraTarget: [0, 0.2, 0],
      explodedOffset: [2.2, 0, 0],
    },
    motherboard: {
      slot: 'motherboard',
      slotLabel: 'Motherboard & PCIe 5.0 Spine',
      componentName: mb ? mb.name : 'Unassigned Motherboard',
      installed: Boolean(mb),
      productId: mb?.id,
      watts: mb ? (mb.compatibility.tdpWatts ?? 40) : 0,
      dimensionsSummary: mb
        ? getSpecValue(mb, 'Form Factor') || `${mb.compatibility.formFactor ?? 'ATX'} PCB`
        : '305 × 244 mm Standard ATX Footprint',
      spatialRole:
        'Mounts to the right-side standoff tray, providing VRM power delivery heatsinks, CPU socket, 4× DIMM slots, and primary PCIe 5.0 x16 graphics bus.',
      airflowAndBusNote: mb
        ? `${mb.compatibility.socket ?? 'CPU'} socket VRM fins receive direct cross-flow from top/rear exhaust fans; routes ${mb.compatibility.pcieVersion ?? 'PCIe 5.0'} lanes to GPU.`
        : 'Select a motherboard to visualize socket alignment and PCIe lane routing.',
      fitmentStatus:
        boardCheck?.status === 'error' || socketErr
          ? 'conflict'
          : mb
          ? 'verified'
          : 'empty',
      fitmentDetail:
        boardCheck?.detail ||
        socketErr?.detail ||
        (mb ? `${mb.name} mounted cleanly on chassis standoffs.` : 'No motherboard selected.'),
      cameraPosition: [3.2, 2.2, 4.1],
      cameraTarget: [-0.2, 0.45, -0.35],
      explodedOffset: [-0.9, 0.15, -0.8],
    },
    cpu: {
      slot: 'cpu',
      slotLabel: 'Processor & Cooling Block',
      componentName: cpu ? cpu.name : 'Unassigned CPU Socket',
      installed: Boolean(cpu),
      productId: cpu?.id,
      watts: cpu
        ? (cpu.compatibility.tdpWatts ?? 0) +
          Math.max(0, Math.round(options?.overclockDeltas?.cpuDeltaWatts ?? 0))
        : 0,
      dimensionsSummary: cpu
        ? `${cpu.compatibility.socket ?? 'Socket'} • ${cpu.processNode}`
        : 'CPU Socket + Coldplate Assembly',
      spatialRole:
        'Seated in the upper-center motherboard zero-insertion-force socket beneath the finned dual-tower / AIO pump coldplate assembly.',
      airflowAndBusNote: cpu
        ? `Dissipates ${cpu.compatibility.tdpWatts ?? 120}W thermal load into the upper airflow stream above the GPU backplate.`
        : 'Select a processor to inspect socket compatibility and thermal dissipation.',
      fitmentStatus: socketErr ? 'conflict' : cpu ? 'verified' : 'empty',
      fitmentDetail:
        socketErr?.detail ||
        (cpu
          ? `${cpu.name} (${cpu.compatibility.socket}) seated with direct PCIe 5.0 root complex lanes.`
          : 'No processor selected.'),
      cameraPosition: [2.3, 2.5, 3.2],
      cameraTarget: [-0.25, 0.95, -0.1],
      explodedOffset: [0, 1.1, 0.6],
    },
    ram: {
      slot: 'ram',
      slotLabel: 'Dual-Channel Memory (DIMM A2/B2)',
      componentName: ram ? ram.name : 'Unassigned DIMM Slots',
      installed: Boolean(ram),
      productId: ram?.id,
      watts: ram ? (ram.compatibility.tdpWatts ?? 15) : 0,
      dimensionsSummary: ram
        ? getSpecValue(ram, 'Module Height') || `${ram.compatibility.memoryType ?? 'DDR5'} Modules`
        : '33 mm Low-Profile DIMM Envelope',
      spatialRole:
        'Populates vertical DIMM slots A2 and B2 immediately right of the CPU socket, positioned in the direct intake path of the front chassis fans.',
      airflowAndBusNote: ram
        ? `${ram.compatibility.memoryType}-${ram.compatibility.memorySpeedMt ?? 6000} dual-channel kit clears CPU cooler front fan overhang.`
        : 'Select a RAM kit to validate DIMM heatspreader height against cooler overhang.',
      fitmentStatus:
        ramCheck?.status === 'warning'
          ? 'warning'
          : ram
          ? 'verified'
          : 'empty',
      fitmentDetail:
        ramCheck?.detail ||
        (ram ? `${ram.name} installed in primary A2/B2 dual-channel slots.` : 'No memory kit selected.'),
      cameraPosition: [2.5, 2.3, 3.4],
      cameraTarget: [0.35, 0.95, -0.1],
      explodedOffset: [0.85, 0.8, 0.7],
    },
    gpu: {
      slot: 'gpu',
      slotLabel: 'PCIe x16 Graphics Card & Shroud',
      componentName: gpu ? gpu.name : 'Unassigned PCIe x16 Slot',
      installed: Boolean(gpu),
      productId: gpu?.id,
      watts: gpu
        ? (gpu.compatibility.tdpWatts ?? 0) +
          Math.max(0, Math.round(options?.overclockDeltas?.gpuDeltaWatts ?? 0))
        : 0,
      dimensionsSummary: gpu
        ? getSpecValue(gpu, 'Power & Dimensions') || `${gpu.compatibility.gpuLengthMm ?? 300} mm GPU`
        : 'Horizontal PCIe 5.0 x16 Expansion Bay',
      spatialRole:
        'Occupies the primary horizontal PCIe x16 slot across the mid-chassis bay, extending toward the front intake fans / radiator mount.',
      airflowAndBusNote: gpu
        ? `Draws bottom intake air through flow-through axial fans (${gpu.compatibility.gpuLengthMm ?? 300} mm shroud length) and links via native 12V-2x6 power.`
        : 'Select a GPU to inspect physical millimeter clearance against the front intake bay.',
      fitmentStatus:
        gpuLenCheck?.status === 'error' || gpuSlotCheck?.status === 'error'
          ? 'conflict'
          : gpuLenCheck?.status === 'warning' || gpuSlotCheck?.status === 'warning'
          ? 'warning'
          : gpu
          ? 'verified'
          : 'empty',
      fitmentDetail:
        gpuLenCheck?.detail ||
        (gpu ? `${gpu.name} mounted in primary PCIe x16 slot.` : 'No graphics card selected.'),
      cameraPosition: [2.9, 1.5, 4.0],
      cameraTarget: [0.1, -0.1, 0.25],
      explodedOffset: [0.4, -0.15, 1.6],
    },
    psu: {
      slot: 'psu',
      slotLabel: 'ATX 3.1 Power Supply & Basement Shroud',
      componentName: psu ? psu.name : 'Unassigned PSU Bay',
      installed: Boolean(psu),
      productId: psu?.id,
      watts: psu?.compatibility.psuWattage ?? 0,
      dimensionsSummary: psu
        ? `${psu.compatibility.psuWattage}W ${psu.compatibility.psuEfficiency ?? 'ATX 3.1'}`
        : 'Bottom-Rear Isolated Thermal Chamber',
      spatialRole:
        'Housed in the lower-rear basement shroud with an independent bottom intake filter, routing 24-pin ATX, dual 8-pin EPS, and 12V-2x6 GPU harnesses upward.',
      airflowAndBusNote: psu
        ? `Delivers ${psu.compatibility.psuWattage}W continuous capacity (${analysis.estimatedWatts}W estimated load).`
        : 'Select an ATX 3.1 power supply to verify 12V-2x6 headroom.',
      fitmentStatus: psuDeficit
        ? 'conflict'
        : psuWarn
        ? 'warning'
        : psu
        ? 'verified'
        : 'empty',
      fitmentDetail:
        psuDeficit?.detail ||
        psuWarn?.detail ||
        (psu
          ? `${psu.name} provides ${psu.compatibility.psuWattage! - analysis.estimatedWatts}W headroom above peak load.`
          : 'No power supply selected.'),
      cameraPosition: [3.1, 0.9, 4.2],
      cameraTarget: [-0.45, -1.15, 0.1],
      explodedOffset: [-0.8, -1.1, 1.1],
    },
  };

  const orderedSlots: Rig3dSlotId[] = ['case', 'motherboard', 'cpu', 'ram', 'gpu', 'psu'];
  const orderedNodes = orderedSlots.map((s) => nodes[s]);
  const installedCount = orderedNodes.filter((n) => n.installed).length;

  return {
    buildName: selection.name || 'Custom Enthusiast Rig',
    installedCount,
    totalWatts: analysis.estimatedWatts,
    selectedPsuWatts: analysis.selectedPsuWatts,
    airflowSummary: options?.frontRadiatorInstalled
      ? 'Front 360mm AIO Radiator intake active (-33mm front GPU bay); positive-pressure exhaust through top & rear mesh.'
      : 'Unobstructed front mesh intake feeding dual-zone CPU & GPU cooling paths with isolated basement PSU thermal loop.',
    nodes,
    orderedNodes,
  };
}
