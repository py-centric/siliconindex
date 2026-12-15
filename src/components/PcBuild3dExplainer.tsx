import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HardwareProduct, PcBuildSelection } from '../types/hardware';
import { OverclockPowerDeltas } from '../utils/compatibility';
import {
  build3dRigExplanation,
  Rig3dSlotId,
} from '../utils/powerChartAnd3d';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  RotateCcw,
  Wind,
  XCircle,
} from 'lucide-react';

interface PcBuild3dExplainerProps {
  activeBuild: PcBuildSelection;
  products: HardwareProduct[];
  frontRadiatorInstalled?: boolean;
  overclockDeltas?: OverclockPowerDeltas;
}

// Pre-allocated module-scope math helpers (Zero GC in render loop)
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _vec3Temp = new THREE.Vector3();

function createProceduralPcbTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 1.5;
    for (let i = 16; i < 256; i += 24) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }

    ctx.fillStyle = '#38bdf8';
    for (let x = 24; x < 240; x += 48) {
      for (let y = 24; y < 240; y += 48) {
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createProceduralContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
    grad.addColorStop(0.6, 'rgba(2, 6, 23, 0.28)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const PcBuild3dExplainer: React.FC<PcBuild3dExplainerProps> = ({
  activeBuild,
  products,
  frontRadiatorInstalled = false,
  overclockDeltas,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<'all' | Rig3dSlotId>('all');
  const [explodedPct, setExplodedPct] = useState<number>(0);
  const [showAirflow, setShowAirflow] = useState<boolean>(true);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);

  const explanation = useMemo(
    () =>
      build3dRigExplanation(activeBuild, products, {
        frontRadiatorInstalled,
        overclockDeltas,
      }),
    [activeBuild, products, frontRadiatorInstalled, overclockDeltas]
  );

  const activeNode =
    selectedSlot === 'all' ? explanation.nodes.gpu : explanation.nodes[selectedSlot];

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);

  // Store reactive values in refs so the single WebGL setup reads latest state without tearing down
  const stateRef = useRef({
    selectedSlot,
    explodedPct,
    showAirflow,
    explanation,
    frontRadiatorInstalled,
    activeBuild,
    products,
    cameraAnimating: false,
  });

  stateRef.current = {
    selectedSlot,
    explodedPct,
    showAirflow,
    explanation,
    frontRadiatorInstalled,
    activeBuild,
    products,
    cameraAnimating: stateRef.current.cameraAnimating,
  };

  const slotGroupsRef = useRef<Record<Rig3dSlotId, THREE.Group> | null>(null);
  const glassPanelRef = useRef<THREE.Mesh | null>(null);
  const airflowGroupRef = useRef<THREE.Group | null>(null);
  const frontRadMeshRef = useRef<THREE.Group | null>(null);
  const gpuCoreAssemblyRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    // 1. Detect software WebGL from GPU renderer string
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b14);
    scene.fog = new THREE.FogExp2(0x070b14, 0.045);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(5.4, 3.2, 6.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 2. Studio Environment Map (RoomEnvironment via PMREMGenerator)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // 3. 3-Point Warm/Cool Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(5, 7, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    const d = 4.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rimLight.position.set(-5, 4, -5);
    scene.add(rimLight);

    // 4. Ground Pedestal & Contact Shadow Plane
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createProceduralContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 5.2), shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.78;
    scene.add(shadowPlane);

    const gridHelper = new THREE.GridHelper(12, 24, 0x1e293b, 0x0f172a);
    gridHelper.position.y = -1.81;
    scene.add(gridHelper);

    // 5. Shared PBR Materials (varied roughness >= 0.25 and metalness across parts)
    const pcbTex = createProceduralPcbTexture(maxAniso);
    const matAnodizedFrame = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.85,
      roughness: 0.35,
    });
    const matBrushedAlloy = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.92,
      roughness: 0.18,
    });
    const matCopperPipe = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.95,
      roughness: 0.2,
    });
    const matMatteShroud = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.3,
      roughness: 0.72,
    });
    const matPcb = new THREE.MeshStandardMaterial({
      map: pcbTex,
      metalness: 0.25,
      roughness: 0.65,
    });
    const matAccentCyan = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.8,
      metalness: 0.2,
      roughness: 0.25,
    });
    const matTemperedGlass = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      metalness: 0.0,
      roughness: 0.08,
      transmission: isSoftwareGl ? 0 : 0.88,
      transparent: true,
      opacity: isSoftwareGl ? 0.24 : 1.0,
      ior: 1.52,
      thickness: 0.4,
      clearcoat: 1.0,
      depthWrite: false,
    });

    // Root Rig Group
    const rigRoot = new THREE.Group();
    scene.add(rigRoot);

    // --- SLOT 1: CHASSIS ENCLOSURE (Composite 8-part group) ---
    const caseGroup = new THREE.Group();
    caseGroup.name = 'slot-case';

    // Bottom base plate
    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.12, 1.75), matAnodizedFrame);
    basePlate.position.set(0, -1.68, 0);
    basePlate.receiveShadow = true;
    caseGroup.add(basePlate);

    // Top radiator roof rail
    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.1, 1.75), matAnodizedFrame);
    topPlate.position.set(0, 1.68, 0);
    caseGroup.add(topPlate);

    // Rear I/O & PCIe bulkhead spine
    const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.35, 1.75), matAnodizedFrame);
    rearPanel.position.set(-1.7, 0, 0);
    caseGroup.add(rearPanel);

    // Right motherboard mounting tray
    const moboTray = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 0.08), matMatteShroud);
    moboTray.position.set(-0.05, 0.02, -0.55);
    caseGroup.add(moboTray);

    // Front mesh intake frame + walnut/slat accents
    const frontFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.35, 1.75), matAnodizedFrame);
    frontFrame.position.set(1.7, 0, 0);
    caseGroup.add(frontFrame);

    for (let i = -3; i <= 3; i++) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 3.1, 0.08),
        matCopperPipe
      );
      slat.position.set(1.76, 0, i * 0.21);
      caseGroup.add(slat);
    }

    // 3x Front 140mm intake fans
    for (let f = -1; f <= 1; f++) {
      const fanRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.12, 24),
        matMatteShroud
      );
      fanRing.rotation.z = Math.PI / 2;
      fanRing.position.set(1.55, f * 0.95, 0.05);
      caseGroup.add(fanRing);

      const fanHub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.15, 16),
        matBrushedAlloy
      );
      fanHub.rotation.z = Math.PI / 2;
      fanHub.position.set(1.55, f * 0.95, 0.05);
      caseGroup.add(fanHub);
    }

    // Front 360mm Radiator Stack (toggled when frontRadiatorInstalled is active)
    const frontRadGroup = new THREE.Group();
    const radCore = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.85, 1.15), matMatteShroud);
    radCore.position.set(1.36, 0.1, 0.05);
    frontRadGroup.add(radCore);
    const radTankTop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 1.18), matBrushedAlloy);
    radTankTop.position.set(1.36, 1.5, 0.05);
    frontRadGroup.add(radTankTop);
    frontRadGroup.visible = stateRef.current.frontRadiatorInstalled;
    frontRadMeshRef.current = frontRadGroup;
    caseGroup.add(frontRadGroup);

    // Detachable Tempered Glass Side Panel
    const glassPanel = new THREE.Mesh(
      new THREE.BoxGeometry(3.38, 3.22, 0.06),
      matTemperedGlass
    );
    glassPanel.position.set(0, 0, 0.86);
    glassPanel.renderOrder = 10;
    glassPanelRef.current = glassPanel;
    caseGroup.add(glassPanel);

    rigRoot.add(caseGroup);

    // --- SLOT 2: MOTHERBOARD (Composite 6-part group) ---
    const mbGroup = new THREE.Group();
    mbGroup.name = 'slot-motherboard';

    const pcbBoard = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.35, 0.08), matPcb);
    pcbBoard.position.set(-0.32, 0.35, -0.45);
    mbGroup.add(pcbBoard);

    const vrmLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.05, 0.26), matBrushedAlloy);
    vrmLeft.position.set(-1.12, 0.88, -0.32);
    mbGroup.add(vrmLeft);

    const vrmTop = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.25, 0.24), matBrushedAlloy);
    vrmTop.position.set(-0.4, 1.32, -0.32);
    mbGroup.add(vrmTop);

    const chipsetArmor = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.14), matAnodizedFrame);
    chipsetArmor.position.set(0.18, -0.35, -0.36);
    mbGroup.add(chipsetArmor);

    const pcieSteelSlot = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.16), matBrushedAlloy);
    pcieSteelSlot.position.set(-0.45, 0.05, -0.34);
    mbGroup.add(pcieSteelSlot);

    rigRoot.add(mbGroup);

    // --- SLOT 3: CPU & DUAL-TOWER COOLER (Composite 6-part group) ---
    const cpuGroup = new THREE.Group();
    cpuGroup.name = 'slot-cpu';

    const cpuIhs = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.08), matBrushedAlloy);
    cpuIhs.position.set(-0.42, 0.85, -0.38);
    cpuGroup.add(cpuIhs);

    const coldPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.16), matCopperPipe);
    coldPlate.position.set(-0.42, 0.85, -0.28);
    cpuGroup.add(coldPlate);

    // 4x Copper Heatpipes
    for (let hp = -1.5; hp <= 1.5; hp += 1) {
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.65, 12),
        matCopperPipe
      );
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(-0.42 + hp * 0.1, 0.85, -0.02);
      cpuGroup.add(pipe);
    }

    // Dual fin-stack towers
    const towerLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.58), matBrushedAlloy);
    towerLeft.position.set(-0.66, 0.85, 0.06);
    cpuGroup.add(towerLeft);

    const towerRight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.58), matBrushedAlloy);
    towerRight.position.set(-0.18, 0.85, 0.06);
    cpuGroup.add(towerRight);

    const centerFan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.14, 20),
      matMatteShroud
    );
    centerFan.rotation.z = Math.PI / 2;
    centerFan.position.set(-0.42, 0.85, 0.06);
    cpuGroup.add(centerFan);

    rigRoot.add(cpuGroup);

    // --- SLOT 4: DUAL-CHANNEL DDR5 RAM (Composite 4-part group) ---
    const ramGroup = new THREE.Group();
    ramGroup.name = 'slot-ram';

    for (let d = 0; d < 2; d++) {
      const xPos = 0.22 + d * 0.14;
      const dimmBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.72, 0.26),
        matAnodizedFrame
      );
      dimmBody.position.set(xPos, 0.86, -0.28);
      ramGroup.add(dimmBody);

      const dimmLightBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.72, 0.05),
        matAccentCyan
      );
      dimmLightBar.position.set(xPos, 0.86, -0.13);
      ramGroup.add(dimmLightBar);
    }

    rigRoot.add(ramGroup);

    // --- SLOT 5: PCIe 5.0 GRAPHICS CARD (Composite 7-part group, dynamically scaled by GPU mm length) ---
    const gpuGroup = new THREE.Group();
    gpuGroup.name = 'slot-gpu';

    const gpuCoreAssembly = new THREE.Group();
    gpuCoreAssemblyRef.current = gpuCoreAssembly;

    const gpuShroud = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.42, 0.92), matAnodizedFrame);
    gpuShroud.castShadow = !isSoftwareGl;
    gpuCoreAssembly.add(gpuShroud);

    const gpuFinStack = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.34, 0.84), matBrushedAlloy);
    gpuCoreAssembly.add(gpuFinStack);

    const gpuBackplate = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.05, 0.92), matMatteShroud);
    gpuBackplate.position.set(0, 0.23, 0);
    gpuCoreAssembly.add(gpuBackplate);

    const gpuAccentBar = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.06, 0.05), matAccentCyan);
    gpuAccentBar.position.set(0, 0.04, 0.47);
    gpuCoreAssembly.add(gpuAccentBar);

    for (let gf = -0.72; gf <= 0.72; gf += 0.72) {
      const axialFan = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.08, 20),
        matMatteShroud
      );
      axialFan.position.set(gf, -0.2, 0);
      gpuCoreAssembly.add(axialFan);
    }

    const pwrConnector = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.14), matCopperPipe);
    pwrConnector.position.set(0.35, 0.18, 0.46);
    gpuCoreAssembly.add(pwrConnector);

    gpuCoreAssembly.position.set(-0.22, -0.12, 0.06);
    gpuGroup.add(gpuCoreAssembly);
    rigRoot.add(gpuGroup);

    // --- SLOT 6: ATX 3.1 POWER SUPPLY & BASEMENT SHROUD (Composite 4-part group) ---
    const psuGroup = new THREE.Group();
    psuGroup.name = 'slot-psu';

    const psuShroud = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.68, 1.55), matMatteShroud);
    psuShroud.position.set(-0.55, -1.26, 0);
    psuGroup.add(psuShroud);

    const psuBrick = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 1.15), matAnodizedFrame);
    psuBrick.position.set(-1.02, -1.26, -0.05);
    psuGroup.add(psuBrick);

    const psuBadge = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.04), matAccentCyan);
    psuBadge.position.set(-1.02, -1.26, 0.78);
    psuGroup.add(psuBadge);

    // Braided 12V-2x6 power harness curve from PSU shroud up to GPU header
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.15, -0.92, 0.35),
      new THREE.Vector3(0.35, -0.55, 0.62),
      new THREE.Vector3(0.13, 0.04, 0.52),
    ]);
    const cableGeo = new THREE.TubeGeometry(cableCurve, 20, 0.042, 8, false);
    const cableMesh = new THREE.Mesh(cableGeo, matCopperPipe);
    psuGroup.add(cableMesh);

    rigRoot.add(psuGroup);

    // --- 3D AIRFLOW STREAMLINES (Cool intake blue -> Warm exhaust orange) ---
    const airflowGroup = new THREE.Group();
    const matIntakeFlow = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const matExhaustFlow = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });

    const streamPaths: Array<{ pts: THREE.Vector3[]; isWarm: boolean }> = [
      {
        pts: [
          new THREE.Vector3(1.95, 0.85, 0.05),
          new THREE.Vector3(0.65, 0.85, 0.05),
          new THREE.Vector3(-0.15, 0.85, 0.05),
        ],
        isWarm: false,
      },
      {
        pts: [
          new THREE.Vector3(-0.45, 0.88, 0.05),
          new THREE.Vector3(-1.35, 1.05, 0.05),
          new THREE.Vector3(-2.05, 1.15, 0.05),
        ],
        isWarm: true,
      },
      {
        pts: [
          new THREE.Vector3(1.95, -0.35, 0.08),
          new THREE.Vector3(0.55, -0.32, 0.08),
          new THREE.Vector3(-0.2, -0.15, 0.08),
        ],
        isWarm: false,
      },
      {
        pts: [
          new THREE.Vector3(-0.2, 0.15, 0.08),
          new THREE.Vector3(-0.65, 1.25, 0.08),
          new THREE.Vector3(-0.85, 1.95, 0.08),
        ],
        isWarm: true,
      },
    ];

    streamPaths.forEach(({ pts, isWarm }) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 18, 0.028, 8, false),
        isWarm ? matExhaustFlow : matIntakeFlow
      );
      airflowGroup.add(tube);

      const endPt = pts[pts.length - 1];
      const prevPt = pts[pts.length - 2];
      const dir = _vec3Temp.subVectors(endPt, prevPt).normalize();
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.22, 12),
        isWarm ? matExhaustFlow : matIntakeFlow
      );
      cone.position.copy(endPt);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      airflowGroup.add(cone);
    });

    airflowGroupRef.current = airflowGroup;
    rigRoot.add(airflowGroup);

    slotGroupsRef.current = {
      case: caseGroup,
      motherboard: mbGroup,
      cpu: cpuGroup,
      ram: ramGroup,
      gpu: gpuGroup,
      psu: psuGroup,
    };

    // Pre-warm shaders on hardware WebGL
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 6. OrbitControls + Coalesced On-Demand Render Loop with Software-WebGL Pacing
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.2;
    controls.maxDistance = 12;
    controls.target.set(0, 0.1, 0);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function updateSceneState(dt: number): boolean {
      let needsMoreFrames = false;
      const st = stateRef.current;
      const explodeFactor = st.explodedPct / 100;

      // Update Front Radiator visibility
      if (frontRadMeshRef.current) {
        frontRadMeshRef.current.visible = st.frontRadiatorInstalled;
      }

      // Update Airflow visibility
      if (airflowGroupRef.current) {
        airflowGroupRef.current.visible = st.showAirflow;
      }

      // Dynamically scale GPU mesh length & thickness from selected GPU catalogue spec
      if (gpuCoreAssemblyRef.current) {
        const selectedGpu = st.products.find((p) => p.id === st.activeBuild.gpuId);
        const gpuLenMm = selectedGpu?.compatibility.gpuLengthMm ?? 304;
        const lengthScale = gpuLenMm / 304; // 1.0 = 304mm reference, 1.145 = 348mm TUF
        const targetX = -1.38 + (2.35 * lengthScale) / 2;
        gpuCoreAssemblyRef.current.scale.set(lengthScale, 1, 1);
        gpuCoreAssemblyRef.current.position.x = targetX;
      }

      // Smoothly damp exploded view offsets for each component group
      const groups = slotGroupsRef.current;
      if (groups) {
        (Object.keys(groups) as Rig3dSlotId[]).forEach((slotKey) => {
          const grp = groups[slotKey];
          const nodeMeta = st.explanation.nodes[slotKey];
          grp.visible = true;

          // Explode glass panel outward on Z when exploded slider > 0, keep rest of case grounded
          if (slotKey === 'case') {
            if (glassPanelRef.current) {
              const targetGlassZ = 0.86 + explodeFactor * 1.65;
              const nextZ = isSoftwareGl
                ? targetGlassZ
                : THREE.MathUtils.damp(glassPanelRef.current.position.z, targetGlassZ, 8, dt);
              if (Math.abs(nextZ - targetGlassZ) > 0.003) needsMoreFrames = true;
              glassPanelRef.current.position.z = nextZ;
            }
            return;
          }

          const [ox, oy, oz] = nodeMeta.explodedOffset;
          const tx = ox * explodeFactor;
          const ty = oy * explodeFactor;
          const tz = oz * explodeFactor;

          if (isSoftwareGl) {
            grp.position.set(tx, ty, tz);
          } else {
            grp.position.x = THREE.MathUtils.damp(grp.position.x, tx, 8, dt);
            grp.position.y = THREE.MathUtils.damp(grp.position.y, ty, 8, dt);
            grp.position.z = THREE.MathUtils.damp(grp.position.z, tz, 8, dt);
            if (
              Math.abs(grp.position.x - tx) > 0.003 ||
              Math.abs(grp.position.y - ty) > 0.003 ||
              Math.abs(grp.position.z - tz) > 0.003
            ) {
              needsMoreFrames = true;
            }
          }
        });
      }

      // Smooth camera transition when user selects a component slot pill
      if (st.cameraAnimating) {
        const focusNode =
          st.selectedSlot === 'all'
            ? st.explanation.nodes.case
            : st.explanation.nodes[st.selectedSlot];

        _targetCamPos.set(...focusNode.cameraPosition);
        _targetLookAt.set(...focusNode.cameraTarget);

        if (isSoftwareGl) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetLookAt);
          st.cameraAnimating = false;
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 7, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 7, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 7, dt);

          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, 7, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, 7, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, 7, dt);

          if (
            camera.position.distanceTo(_targetCamPos) < 0.02 &&
            controls.target.distanceTo(_targetLookAt) < 0.02
          ) {
            st.cameraAnimating = false;
          } else {
            needsMoreFrames = true;
          }
        }
      }

      return needsMoreFrames;
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        const dt = Math.min(0.1, (now - lastTime) / 1000);
        lastTime = now;
        renderDirty = false;

        const stillMoving = updateSceneState(dt);
        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || stillMoving) {
            requestRender();
          }
        };
        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    }

    requestRenderRef.current = requestRender;

    controls.addEventListener('start', () => {
      stateRef.current.cameraAnimating = false;
    });
    controls.addEventListener('change', () => {
      requestRender();
    });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };

    window.addEventListener('resize', handleResize);
    requestRender();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      envTarget.dispose();
      pcbTex.dispose();
      shadowTex.dispose();
      renderer.dispose();
    };
  }, []);

  // Re-trigger on-demand render whenever build props or controls change
  useEffect(() => {
    requestRenderRef.current?.();
  }, [
    selectedSlot,
    explodedPct,
    showAirflow,
    frontRadiatorInstalled,
    activeBuild,
    overclockDeltas,
  ]);

  const handleSelectSlot = (slot: 'all' | Rig3dSlotId) => {
    stateRef.current.cameraAnimating = true;
    setSelectedSlot(slot);
    requestRenderRef.current?.();
  };

  return (
    <div
      data-testid="pc-build-3d-explainer"
      className="glass-surface rounded-[26px] p-6"
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/30">
            <Box className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Interactive 3D Rig Architecture &amp; Spatial Explainer
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Orbit, explode layers, and inspect how your selected components fit and route thermal airflow in 3D space
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            {explanation.installedCount}/6 Core Modules Installed
          </span>
          <span className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-sky-600 dark:text-sky-400 font-semibold">
            {explanation.totalWatts}W Thermal Envelope
          </span>
        </div>
      </div>

      {/* 3D Scene Container with Unobstructed Center & Collapsible Bottom Dock */}
      <div className="relative h-[430px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#070b14]">
        {/* Top-Left Minimal Static Spec Badge */}
        <div className="pointer-events-none absolute top-3.5 left-3.5 z-10 rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-2 text-xs text-slate-200">
          <div className="font-mono text-[10px] uppercase tracking-wider text-sky-400">
            3D CAD Digital Twin • {selectedSlot === 'all' ? 'Full System Assembly' : activeNode.slotLabel}
          </div>
          <div className="mt-0.5 font-semibold text-white">
            {selectedSlot === 'all' ? explanation.buildName : activeNode.componentName}
          </div>
        </div>

        {/* Dedicated Isolated WebGL Canvas Mount */}
        <div
          ref={canvasMountRef}
          data-testid="pc-build-3d-canvas"
          className="h-full w-full cursor-grab active:cursor-grabbing"
        />

        {/* Collapsible Unified Bottom Control Dock (Zero backdrop-filter over WebGL) */}
        <div
          data-testid="pc-build-3d-bottom-dock"
          className=" absolute bottom-3 left-1/2 z-10 w-[94%] max-w-[880px] -translate-x-1/2 transition-transform duration-200"
        >
          {/* Collapse / Expand Tab */}
          <div className="flex justify-center">
            <button
              type="button"
              data-testid="pc-build-3d-dock-toggle"
              onClick={() => setDockCollapsed((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-t-xl border border-b-0 border-slate-700 bg-slate-950 px-3 py-1 text-[11px] font-mono text-slate-300 hover:text-white"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5 text-sky-400" />
                  Show 3D Controls
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5 text-sky-400" />
                  Hide Controls (Cinema Mode)
                </>
              )}
            </button>
          </div>

          {!dockCollapsed && (
            <div className="rounded-2xl border border-slate-700/90 bg-slate-950 p-3 shadow-2xl">
              {/* Row 1: Component Camera Focus Pills */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="rig3d-focus-all"
                    onClick={() => handleSelectSlot('all')}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      selectedSlot === 'all'
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    Full Rig
                  </button>
                  {explanation.orderedNodes.map((node) => (
                    <button
                      key={node.slot}
                      type="button"
                      data-testid={`rig3d-focus-${node.slot}`}
                      onClick={() => handleSelectSlot(node.slot)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        selectedSlot === node.slot
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          node.fitmentStatus === 'conflict'
                            ? 'bg-rose-500'
                            : node.fitmentStatus === 'warning'
                            ? 'bg-amber-400'
                            : node.installed
                            ? 'bg-emerald-400'
                            : 'bg-slate-500'
                        }`}
                      />
                      <span className="capitalize">{node.slot}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  data-testid="rig3d-reset-view"
                  onClick={() => {
                    setExplodedPct(0);
                    handleSelectSlot('all');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>

              {/* Row 2: Exploded Assembly Slider + Airflow Toggle */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-1 items-center gap-3 min-w-[220px]">
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-300 whitespace-nowrap">
                    <Layers className="h-3.5 w-3.5 text-sky-400" />
                    Exploded View: {explodedPct}%
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={explodedPct}
                    data-testid="rig3d-exploded-slider"
                    aria-label="Exploded view separation percentage"
                    onChange={(e) => setExplodedPct(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-sky-400"
                  />
                </div>

                <button
                  type="button"
                  data-testid="rig3d-airflow-toggle"
                  onClick={() => setShowAirflow((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-mono transition-colors ${
                    showAirflow
                      ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                  }`}
                >
                  <Wind className="h-3.5 w-3.5" />
                  {showAirflow ? '3D Airflow Streams: ON' : '3D Airflow Streams: OFF'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Architectural & Spatial Build Explanation Inspector Card */}
      <div
        data-testid="rig3d-explanation-card"
        className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12"
      >
        {/* Focused Component Spatial Role */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white/70 p-4 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-sky-600 dark:text-sky-400">
              {activeNode.slotLabel}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                activeNode.fitmentStatus === 'conflict'
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  : activeNode.fitmentStatus === 'warning'
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {activeNode.fitmentStatus === 'conflict' && <XCircle className="h-3 w-3" />}
              {activeNode.fitmentStatus === 'warning' && <AlertTriangle className="h-3 w-3" />}
              {activeNode.fitmentStatus === 'verified' && <CheckCircle2 className="h-3 w-3" />}
              {activeNode.fitmentStatus.toUpperCase()}
            </span>
          </div>

          <h3
            data-testid="rig3d-active-component-name"
            className="mt-1 text-base font-bold text-slate-900 dark:text-white"
          >
            {activeNode.componentName}
          </h3>
          <div className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
            {activeNode.dimensionsSummary} • {activeNode.watts}W Envelope
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            <strong className="text-slate-900 dark:text-white">3D Placement: </strong>
            {activeNode.spatialRole}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <strong className="text-slate-900 dark:text-white">Thermal &amp; Bus Path: </strong>
            {activeNode.airflowAndBusNote}
          </p>
        </div>

        {/* All-Slot Spatial Fitment Checklist */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white/70 p-4 dark:border-slate-800 dark:bg-slate-950/70 flex flex-col justify-between">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              3D Assembly &amp; Airflow Topology
            </div>
            <div className="space-y-1.5">
              {explanation.orderedNodes.map((n) => (
                <button
                  key={n.slot}
                  type="button"
                  onClick={() => handleSelectSlot(n.slot)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                    activeNode.slot === n.slot
                      ? 'bg-sky-500/15 text-slate-900 dark:text-white font-semibold border border-sky-500/30'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <span className="truncate pr-2">
                    <span className="uppercase font-mono text-[10px] text-sky-500 mr-1.5">
                      [{n.slot}]
                    </span>
                    {n.componentName}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {n.watts}W
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 border-t border-slate-200 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {explanation.airflowSummary}
          </div>
        </div>
      </div>
    </div>
  );
};
