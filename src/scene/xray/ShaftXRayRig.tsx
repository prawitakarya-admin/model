import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type JSX } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useAppStore } from '../../store/useAppStore';
import type { SimMode } from '../../types/sjec';
import { useCabinDims } from '../hooks';
import { CarBalustradeAsset, PmTractionAsset } from '../assets/MechAssetLoader';
import { MechAuxCluster } from './MechAssemblies';

/* ─────────────────────────────────────────────────────────────────────────────
 * Fixed hoistway X-Ray rig (contract §4 frame, meters, Y-up).
 * Inner walls x=±1.30, rear z=-1.15, front z=+1.15, pit floor y=-1.15,
 * machine beam y=2.70..2.86, shaft top y=3.60.
 *
 * M300 MRL  : compact yellow PM traction tucked inside the top of the hoistway
 *             with a flat shaft roof — zero machine room.
 * M670 Mini-MR : dedicated walk-in machine room slab directly above the shaft
 *             with a raised service platform, ladder and railings.
 *
 * The top assembly morphs smoothly when config.modelId flips; mechMotion (or
 * active X-Ray demo) spins the sheave, slides 2:1 rope links, counter-moves the
 * stacked iron counterweight and streams green regen pulses to the E-COM.
 * invalidate() is only invoked while one of those animations is active.
 * ──────────────────────────────────────────────────────────────────────────── */

const STEEL = '#b9bec6';
const GRAPHITE = '#23262b';
const ROPE = '#6e747c';

const MRL_MOTOR_Y = 3.02;
const MINI_MOTOR_Y = 4.46;
const MR_BASE_Y = 3.72;
const SHEAVE_X = 0.30;
const PULSE_COUNT = 5;

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 12);
const unitPlane = new THREE.PlaneGeometry(1, 1);
const unitTorus = new THREE.TorusGeometry(1, 0.24, 8, 20);
const pulseGeo = new THREE.SphereGeometry(1, 8, 6);

const matBox = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.8, roughness: 0.4, envMapIntensity: 1 });
const matCyl = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.8, roughness: 0.42, envMapIntensity: 1 });
const matSteel = new THREE.MeshStandardMaterial({ color: 0xb9bec6, metalness: 0.85, roughness: 0.32, envMapIntensity: 1 });
const matWall = new THREE.MeshBasicMaterial({ color: 0x8fa6bc, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide });
const matRopeHi = new THREE.MeshStandardMaterial({
  color: 0xe6ecf2,
  metalness: 0.9,
  roughness: 0.2,
  emissive: 0x1a1f25,
  emissiveIntensity: 0.45,
  envMapIntensity: 1,
});
const matMrFrame = new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.55, roughness: 0.55, envMapIntensity: 0.9 });
const matMrSteel = new THREE.MeshStandardMaterial({ color: 0xaeb7c1, metalness: 0.82, roughness: 0.36, envMapIntensity: 1 });
const matPulse = new THREE.MeshBasicMaterial({
  color: 0x45ff9a,
  transparent: true,
  opacity: 0.92,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  toneMapped: false,
  forceSinglePass: true,
});

interface InstItem {
  p: [number, number, number];
  s: [number, number, number];
  q?: [number, number, number, number];
  c?: string;
}

const qY = (a: number): [number, number, number, number] => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
const qX = (a: number): [number, number, number, number] => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];

function Batch({
  geometry,
  material,
  items,
  renderOrder = 0,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  items: InstItem[];
  renderOrder?: number;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const col = new THREE.Color();
    const useColor = items.some((it) => it.c !== undefined);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      p.set(it.p[0], it.p[1], it.p[2]);
      s.set(it.s[0], it.s[1], it.s[2]);
      if (it.q) q.set(it.q[0], it.q[1], it.q[2], it.q[3]);
      else q.set(0, 0, 0, 1);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      if (useColor) {
        col.set(it.c ?? '#ffffff');
        mesh.setColorAt(i, col);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (useColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} frustumCulled={false} renderOrder={renderOrder} />;
}

function buildRig(w: number, d: number, h: number) {
  const boxes: InstItem[] = [];
  const counter: InstItem[] = [];
  const cyls: InstItem[] = [];
  const springs: InstItem[] = [];
  const add = (p: InstItem['p'], s: InstItem['s'], c: string = STEEL) => boxes.push({ p, s, c });
  const addCw = (p: InstItem['p'], s: InstItem['s'], c: string = STEEL) => counter.push({ p, s, c });

  // corner posts + top frame
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add([sx * 1.26, 1.225, sz * 1.11], [0.08, 4.75, 0.08]);
  add([0, 3.56, -1.11], [2.6, 0.08, 0.08]);
  add([0, 3.56, 1.11], [2.6, 0.08, 0.08]);
  add([-1.26, 3.56, 0], [0.08, 0.08, 2.3]);
  add([1.26, 3.56, 0], [0.08, 0.08, 2.3]);
  // overhead machine beam + support columns
  add([0, 2.78, -0.35], [2.6, 0.16, 0.3]);
  add([-1.21, 0.8, -0.35], [0.1, 3.9, 0.1]);
  add([1.21, 0.8, -0.35], [0.1, 3.9, 0.1]);
  // governor support post, cabinet standoffs, sensor standoff, ARD enclosure
  add([-1.01, 3.0, -0.45], [0.05, 0.34, 0.05], GRAPHITE);
  add([1.275, 0.9, -0.45], [0.05, 0.06, 0.08], GRAPHITE);
  add([1.275, 1.6, -0.45], [0.05, 0.06, 0.08], GRAPHITE);
  add([-1.285, 1.62, -0.78], [0.04, 0.08, 0.06], GRAPHITE);
  add([1.23, 2.05, -0.45], [0.12, 0.3, 0.1], GRAPHITE);
  // pit floor + top slab (flat roof for M300; machine-room floor slab for M670)
  add([0, -1.2, 0], [2.6, 0.1, 2.3], GRAPHITE);
  add([0, 3.66, 0], [2.6, 0.12, 2.3], GRAPHITE);

  // T-guide rails: car (2) + counterweight (2), each web + flange
  const railX = w / 2 + 0.16;
  for (const sx of [-1, 1]) {
    add([sx * railX, 1.2, -0.3], [0.016, 4.7, 0.09]);
    add([sx * railX, 1.2, -0.245], [0.08, 4.7, 0.016]);
  }
  for (const cx of [0.02, 0.58]) {
    add([cx, 1.2, -0.88], [0.014, 4.7, 0.07]);
    add([cx, 1.2, -0.915], [0.06, 4.7, 0.014]);
  }

  // car sling frame
  add([-(w / 2 + 0.1), (h + 0.2) / 2 - 0.05, -0.3], [0.06, h + 0.2, 0.08]);
  add([w / 2 + 0.1, (h + 0.2) / 2 - 0.05, -0.3], [0.06, h + 0.2, 0.08]);
  add([0, h + 0.14, -0.3], [w + 0.34, 0.08, 0.1]);
  add([0, -0.05, 0], [w + 0.24, 0.06, d + 0.1]);
  add([0, h + 0.2, -0.3], [0.16, 0.06, 0.1]);
  add([-railX, 0.1, -0.3], [0.1, 0.14, 0.12]);
  add([railX, 0.1, -0.3], [0.1, 0.14, 0.12]);

  // counterweight frame + guide shoes + stacked iron filler plates (moving group)
  addCw([0.04, 0.8, -0.92], [0.05, 1.15, 0.16], GRAPHITE);
  addCw([0.56, 0.8, -0.92], [0.05, 1.15, 0.16], GRAPHITE);
  addCw([0.3, 1.35, -0.92], [0.57, 0.06, 0.16], GRAPHITE);
  addCw([0.3, 0.25, -0.92], [0.57, 0.06, 0.16], GRAPHITE);
  for (const cx of [0.02, 0.58]) for (const cy of [0.3, 1.3]) addCw([cx, cy, -0.9], [0.08, 0.1, 0.1], GRAPHITE);
  for (let i = 0; i < 9; i++) addCw([0.3, 0.36 + i * 0.105, -0.92], [0.44, 0.095, 0.14], '#3a3f45');

  // 2:1 hoist ropes — static steel lines; moving highlights are instanced separately
  const carRopeBot = h + 0.24;
  const carRopeTop = 3.54;
  const carLen = Math.max(0.05, carRopeTop - carRopeBot);
  for (const rx of [-0.045, -0.015, 0.015, 0.045]) {
    cyls.push({ p: [rx, (carRopeTop + carRopeBot) / 2, -0.35], s: [0.0055, carLen, 0.0055], c: ROPE });
  }
  const cwLen = 3.54 - 0.14;
  for (const rx of [0.28, 0.32]) {
    cyls.push({ p: [rx, 0.14 + cwLen / 2, -0.92], s: [0.0055, cwLen, 0.0055], c: ROPE });
  }

  // pit buffers
  const bufferPos: [number, number][] = [
    [-0.35, -0.3],
    [0.35, -0.3],
    [0.3, -0.92],
  ];
  for (const [bx, bz] of bufferPos) {
    cyls.push({ p: [bx, -1.05, bz], s: [0.06, 0.2, 0.06], c: STEEL });
    cyls.push({ p: [bx, -0.77, bz], s: [0.025, 0.16, 0.025], c: STEEL });
    for (const sy of [-0.93, -0.88, -0.83]) springs.push({ p: [bx, sy, bz], s: [0.045, 0.045, 0.045], q: qX(Math.PI / 2) });
  }

  // green regen conduit run from traction machine to E-COM cabinet
  add([0.64, 2.93, -0.42], [0.72, 0.035, 0.04], '#1c4f38');
  add([1.13, 2.16, -0.45], [0.035, 1.55, 0.04], '#1c4f38');

  const walls: InstItem[] = [
    { p: [-1.3, 1.225, 0], s: [2.3, 4.75, 1], q: qY(Math.PI / 2) },
    { p: [1.3, 1.225, 0], s: [2.3, 4.75, 1], q: qY(-Math.PI / 2) },
    { p: [0, 1.225, -1.15], s: [2.6, 4.75, 1] },
    { p: [0, 1.225, 1.15], s: [2.6, 4.75, 1], q: qY(Math.PI) },
  ];

  return { boxes, counter, cyls, springs, walls };
}

function buildSheaveGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rim = new THREE.CylinderGeometry(0.235, 0.235, 0.085, 32);
  rim.rotateZ(Math.PI / 2);
  parts.push(rim);
  const web = new THREE.CylinderGeometry(0.195, 0.195, 0.04, 28);
  web.rotateZ(Math.PI / 2);
  parts.push(web);
  for (let k = 0; k < 3; k++) {
    const spoke = new THREE.BoxGeometry(0.045, 0.43, 0.042);
    spoke.rotateX((k * Math.PI) / 3);
    parts.push(spoke);
  }
  const hub = new THREE.CylinderGeometry(0.06, 0.06, 0.13, 18);
  hub.rotateZ(Math.PI / 2);
  parts.push(hub);
  for (const x of [-0.022, 0.022]) {
    const groove = new THREE.TorusGeometry(0.225, 0.01, 6, 28);
    groove.rotateY(Math.PI / 2);
    groove.translate(x, 0, 0);
    parts.push(groove);
  }
  const merged = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  parts.forEach((p) => p.dispose());
  return merged;
}

function buildMiniMrGeos(): { frame: THREE.BufferGeometry; steel: THREE.BufferGeometry } {
  const frame: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const box = (arr: THREE.BufferGeometry[], w: number, hh: number, dd: number, x: number, y: number, z: number) => {
    const g = new THREE.BoxGeometry(w, hh, dd);
    g.translate(x, y, z);
    arr.push(g);
  };

  // walk-in machine room enclosure above the shaft slab
  box(frame, 2.86, 0.14, 2.56, 0, 1.95, 0); // roof slab
  box(frame, 2.62, 1.93, 0.08, 0, 0.965, -1.21); // rear wall
  box(frame, 0.08, 1.93, 1.35, -1.31, 0.965, -0.535); // left wall (rear half)
  box(frame, 0.08, 1.93, 1.35, 1.31, 0.965, -0.535); // right wall (rear half)
  box(frame, 2.62, 0.36, 0.12, 0, 1.75, 1.2); // front header beam
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(frame, 0.1, 1.93, 0.1, sx * 1.28, 0.965, sz * 1.18);
  box(frame, 2.74, 0.08, 2.44, 0, 0.04, 0); // floor curb

  // raised service platform + legs
  box(steel, 1.9, 0.08, 1.25, 0, 0.42, -0.28);
  for (const sx of [-1, 1]) for (const z of [-0.82, 0.26]) box(steel, 0.06, 0.4, 0.06, sx * 0.82, 0.2, z);

  // platform guard rails (top + mid rail)
  for (const sx of [-1, 1]) for (const z of [-0.86, 0.3]) box(steel, 0.03, 0.46, 0.03, sx * 0.9, 0.69, z);
  box(steel, 1.83, 0.03, 0.03, 0, 0.9, -0.86);
  box(steel, 1.83, 0.03, 0.03, 0, 0.9, 0.3);
  box(steel, 0.03, 0.03, 1.19, -0.9, 0.9, -0.28);
  box(steel, 0.03, 0.03, 1.19, 0.9, 0.9, -0.28);
  box(steel, 1.83, 0.025, 0.025, 0, 0.7, -0.86);
  box(steel, 1.83, 0.025, 0.025, 0, 0.7, 0.3);
  box(steel, 0.025, 0.025, 1.19, -0.9, 0.7, -0.28);
  box(steel, 0.025, 0.025, 1.19, 0.9, 0.7, -0.28);

  // service access ladder rungs
  for (let i = 0; i < 4; i++) box(steel, 0.4, 0.025, 0.025, -0.74, 0.1 + i * 0.095, 0.42);

  // upper hoist rope drops inside the machine room
  for (const rx of [0.28, 0.32]) {
    const c = new THREE.CylinderGeometry(0.0055, 0.0055, 0.86, 6);
    c.translate(rx, 0.43, -0.92);
    steel.push(c);
  }

  const frameMerged = mergeGeometries(frame, false) ?? new THREE.BufferGeometry();
  const steelMerged = mergeGeometries(steel, false) ?? new THREE.BufferGeometry();
  frame.forEach((p) => p.dispose());
  steel.forEach((p) => p.dispose());
  return { frame: frameMerged, steel: steelMerged };
}

export function ShaftXRayRig(props: {
  visible: boolean;
  carDims?: { widthM: number; depthM: number; heightM: number };
  simMode?: SimMode;
  simPhase?: number;
}): JSX.Element | null {
  const { visible } = props;
  const dims = useCabinDims();
  const w = props.carDims?.widthM ?? dims.W;
  const d = props.carDims?.depthM ?? dims.D;
  const h = props.carDims?.heightM ?? dims.H;

  const modelId = useAppStore((s) => s.config.modelId);
  const mechMotion = useAppStore((s) => s.mechMotion);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const storeSimMode = useAppStore((s) => s.simMode);
  const simMode = props.simMode ?? storeSimMode;
  const active = mechMotion || xrayMode || simMode !== 'idle';
  const invalidate = useThree((s) => s.invalidate);

  const rig = useMemo(() => buildRig(w, d, h), [w, d, h]);
  const sheaveGeo = useMemo(() => buildSheaveGeometry(), []);
  useEffect(() => () => sheaveGeo.dispose(), [sheaveGeo]);
  const mrGeos = useMemo(() => buildMiniMrGeos(), []);
  useEffect(
    () => () => {
      mrGeos.frame.dispose();
      mrGeos.steel.dispose();
    },
    [mrGeos],
  );

  const highlightMeta = useMemo(() => {
    const items: Array<{ x: number; z: number; y0: number; y1: number; phase: number; dir: number; speed: number }> = [];
    const top = 3.48;
    const carBottom = Math.min(h + 0.26, top - 0.2);
    [-0.045, -0.015, 0.015, 0.045].forEach((x, i) =>
      items.push({ x, z: -0.35, y0: carBottom, y1: top, phase: (i * 0.27) % 1, dir: -1, speed: 0.42 }),
    );
    [0.28, 0.32].forEach((x, i) =>
      items.push({ x, z: -0.92, y0: 0.15, y1: top, phase: (0.35 + i * 0.31) % 1, dir: 1, speed: 0.3 }),
    );
    return items;
  }, [h]);

  const target = modelId === 'sjec-m670' ? 1 : 0;
  const morphRef = useRef(target);
  const targetRef = useRef(target);
  targetRef.current = target;
  const tRef = useRef(0);

  const mrRef = useRef<THREE.Group>(null);
  const machineRef = useRef<THREE.Group>(null);
  const sheaveRef = useRef<THREE.Mesh>(null);
  const counterRef = useRef<THREE.Group>(null);
  const ropeHiRef = useRef<THREE.InstancedMesh>(null);
  const pulseRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pulseOut = useMemo(() => new THREE.Vector3(), []);
  const pulsePoints = useMemo(
    () => [
      new THREE.Vector3(SHEAVE_X, MRL_MOTOR_Y, -0.35),
      new THREE.Vector3(0.95, 2.86, -0.42),
      new THREE.Vector3(1.15, 2.15, -0.45),
      new THREE.Vector3(1.2, 1.25, -0.45),
    ],
    [],
  );

  const applyMorphPose = (): void => {
    const mm = morphRef.current;
    const eased = mm * mm * (3 - 2 * mm);
    const mr = mrRef.current;
    if (mr) {
      mr.visible = eased > 0.01;
      mr.scale.set(1, Math.max(0.001, eased), 1);
    }
    if (machineRef.current) {
      machineRef.current.position.set(0, MRL_MOTOR_Y + (MINI_MOTOR_Y - MRL_MOTOR_Y) * eased, -0.35);
    }
  };

  const updateHighlights = (t: number): void => {
    const mesh = ropeHiRef.current;
    if (!mesh) return;
    for (let i = 0; i < highlightMeta.length; i++) {
      const m = highlightMeta[i];
      const span = m.y1 - m.y0;
      let u = (m.phase + t * m.speed * m.dir) % 1;
      if (u < 0) u += 1;
      dummy.position.set(m.x, m.y0 + u * span, m.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.011, 0.085, 0.011);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  const updatePulses = (t: number): void => {
    const mesh = pulseRef.current;
    if (!mesh) return;
    const machineY = machineRef.current ? machineRef.current.position.y : MRL_MOTOR_Y;
    pulsePoints[0].set(SHEAVE_X, machineY, -0.35);
    pulsePoints[1].set(0.95, Math.max(2.86, machineY - 0.18), -0.42);
    let total = 0;
    for (let i = 1; i < pulsePoints.length; i++) total += pulsePoints[i].distanceTo(pulsePoints[i - 1]);
    for (let i = 0; i < PULSE_COUNT; i++) {
      let u = (t * 0.34 + i / PULSE_COUNT) % 1;
      if (u < 0) u += 1;
      let dist = u * total;
      let seg = 0;
      for (; seg < pulsePoints.length - 2; seg++) {
        const segLen = pulsePoints[seg + 1].distanceTo(pulsePoints[seg]);
        if (dist <= segLen) break;
        dist -= segLen;
      }
      const segLen = Math.max(1e-5, pulsePoints[seg + 1].distanceTo(pulsePoints[seg]));
      const f = Math.min(1, Math.max(0, dist / segLen));
      pulseOut.lerpVectors(pulsePoints[seg], pulsePoints[seg + 1], f);
      dummy.position.copy(pulseOut);
      dummy.rotation.set(0, 0, 0);
      const s = 0.032 + 0.012 * Math.sin(u * Math.PI);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  useLayoutEffect(() => {
    if (!visible) return;
    applyMorphPose();
    updateHighlights(tRef.current);
    updatePulses(tRef.current);
    if (sheaveRef.current) sheaveRef.current.rotation.x = -tRef.current * 2.4;
    if (counterRef.current) counterRef.current.position.y = Math.sin(tRef.current * 1.5) * 0.11;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, w, d, h, highlightMeta]);

  // Kick the demand loop when motion or the MRL / Mini-MR morph starts.
  useEffect(() => {
    if (visible && active) invalidate();
  }, [visible, active, invalidate]);
  useEffect(() => {
    if (visible && morphRef.current !== target) invalidate();
  }, [visible, target, invalidate]);

  useFrame((_, delta) => {
    if (!visible) return;
    const dt = Math.min(0.05, delta);
    let dirty = false;

    const m = morphRef.current;
    const tgt = targetRef.current;
    if (m !== tgt) {
      const diff = tgt - m;
      const step = dt * 2.8;
      morphRef.current = Math.abs(diff) <= step ? tgt : m + Math.sign(diff) * step;
      dirty = true;
      applyMorphPose();
    }

    if (active) {
      tRef.current += dt;
      if (sheaveRef.current) sheaveRef.current.rotation.x = -tRef.current * 2.4;
      if (counterRef.current) counterRef.current.position.y = Math.sin(tRef.current * 1.5) * 0.11;
      updateHighlights(tRef.current);
      updatePulses(tRef.current);
      dirty = true;
    }

    if (dirty) invalidate();
  });

  if (!visible) return null;

  const balScale = Math.min(1.08, Math.max(0.85, (w + 0.25) / 1.4));

  return (
    <group>
      <Batch geometry={unitBox} material={matBox} items={rig.boxes} />
      <Batch geometry={unitCyl} material={matCyl} items={rig.cyls} />
      <Batch geometry={unitTorus} material={matSteel} items={rig.springs} />
      <Batch geometry={unitPlane} material={matWall} items={rig.walls} renderOrder={1} />

      {/* counter-moving stacked iron counterweight */}
      <group ref={counterRef}>
        <Batch geometry={unitBox} material={matBox} items={rig.counter} />
      </group>

      {/* PM traction + rotating sheave (M300 inside shaft / M670 on MR platform) */}
      <group ref={machineRef}>
        <Suspense fallback={null}>
          <PmTractionAsset position={[0, 0, 0]} />
        </Suspense>
        <mesh ref={sheaveRef} geometry={sheaveGeo} material={matSteel} position={[SHEAVE_X, 0, 0]} dispose={null} />
      </group>

      {/* M670 Mini-MR walk-in machine room (scaled in as the model morphs) */}
      <group ref={mrRef} position={[0, MR_BASE_Y, 0]}>
        <mesh geometry={mrGeos.frame} material={matMrFrame} dispose={null} />
        <mesh geometry={mrGeos.steel} material={matMrSteel} dispose={null} />
      </group>

      {/* moving 2:1 rope link highlights */}
      <instancedMesh ref={ropeHiRef} args={[unitCyl, matRopeHi, highlightMeta.length]} frustumCulled={false} />
      {/* green regenerative braking pulses into E-COM controller */}
      <instancedMesh ref={pulseRef} args={[pulseGeo, matPulse, PULSE_COUNT]} frustumCulled={false} renderOrder={3} />

      {/* Q1 car-top balustrade hero asset at the hoistway frame */}
      <Suspense fallback={null}>
        <CarBalustradeAsset position={[0, h + 0.2, -0.3]} scale={balScale} />
      </Suspense>

      {/* brake / governor / E-COM / seismic props merged in one draw call */}
      <MechAuxCluster />
    </group>
  );
}
