import { useLayoutEffect, useMemo, useRef, type JSX } from 'react';
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import type { SimMode } from '../../types/sjec';
import { MechCluster } from './MechAssemblies';

/* ─────────────────────────────────────────────────────────────────────────────
 * Fixed hoistway X-Ray rig (contract §4 frame, meters, Y-up).
 * Inner walls x=±1.30, rear z=-1.15, front z=+1.15, pit floor y=-1.15,
 * machine beam y=2.70..2.86, top slab y=3.60.
 * Repeated geometry is instanced and merged by geometry type with per-instance
 * color → 5 draw calls for the whole rig (boxes / plates / cylinders / springs /
 * walls). No useFrame loops: static geometry; sim only tints the counterweight.
 * ──────────────────────────────────────────────────────────────────────────── */

const STEEL = '#b9bec6';
const GRAPHITE = '#23262b';
const ROPE = '#6e747c';

const unitBox = new BoxGeometry(1, 1, 1);
const unitCyl = new CylinderGeometry(1, 1, 1, 12);
const unitPlane = new PlaneGeometry(1, 1);
const unitTorus = new TorusGeometry(1, 0.24, 8, 20);

const matBox = new MeshStandardMaterial({ color: 0xffffff, metalness: 0.8, roughness: 0.4, envMapIntensity: 1 });
const matCyl = new MeshStandardMaterial({ color: 0xffffff, metalness: 0.8, roughness: 0.42, envMapIntensity: 1 });
const matSteel = new MeshStandardMaterial({ color: 0xb9bec6, metalness: 0.85, roughness: 0.32, envMapIntensity: 1 });
const matWall = new MeshBasicMaterial({ color: 0x8fa6bc, transparent: true, opacity: 0.07, depthWrite: false, side: DoubleSide });

interface InstItem {
  p: [number, number, number];
  s: [number, number, number];
  q?: [number, number, number, number];
  c?: string;
}

const qY = (a: number): [number, number, number, number] => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
const qX = (a: number): [number, number, number, number] => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];

function Batch({ geometry, material, items, renderOrder = 0 }: { geometry: BufferGeometry; material: Material; items: InstItem[]; renderOrder?: number }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new Matrix4();
    const q = new Quaternion();
    const p = new Vector3();
    const s = new Vector3();
    const col = new Color();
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
  const railX = w / 2 + 0.16;
  const boxes: InstItem[] = [];
  const add = (p: InstItem['p'], s: InstItem['s'], c: string = STEEL) => boxes.push({ p, s, c });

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
  // pit floor + top slab
  add([0, -1.2, 0], [2.6, 0.1, 2.3], GRAPHITE);
  add([0, 3.66, 0], [2.6, 0.12, 2.3], GRAPHITE);

  // T-guide rails: car (2) + counterweight (2), each web + flange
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

  // counterweight frame + guide shoes
  add([0.04, 0.8, -0.92], [0.05, 1.15, 0.16], GRAPHITE);
  add([0.56, 0.8, -0.92], [0.05, 1.15, 0.16], GRAPHITE);
  add([0.3, 1.35, -0.92], [0.57, 0.06, 0.16], GRAPHITE);
  add([0.3, 0.25, -0.92], [0.57, 0.06, 0.16], GRAPHITE);
  for (const cx of [0.02, 0.58]) for (const cy of [0.3, 1.3]) add([cx, cy, -0.9], [0.08, 0.1, 0.1], GRAPHITE);

  // counterweight filler plates (merged into the box batch; static dark steel)
  for (let i = 0; i < 9; i++) add([0.3, 0.36 + i * 0.105, -0.92], [0.44, 0.095, 0.14], '#3a3f45');

  // cylinders: 2:1 hoisting ropes (car 4 + counterweight 2) + pit buffer bodies
  const cyls: InstItem[] = [];
  const carTop = 2.86;
  const carBot = h + 0.2;
  const carLen = Math.max(0.05, carTop - carBot);
  for (const rx of [-0.045, -0.015, 0.015, 0.045]) cyls.push({ p: [rx, (carTop + carBot) / 2, -0.35], s: [0.008, carLen, 0.008], c: ROPE });
  for (const rx of [0.28, 0.32]) cyls.push({ p: [rx, 2.12, -0.92], s: [0.008, 1.48, 0.008], c: ROPE });
  const bufferPos: [number, number][] = [
    [-0.35, -0.3],
    [0.35, -0.3],
    [0.3, -0.92],
  ];
  const springs: InstItem[] = [];
  for (const [bx, bz] of bufferPos) {
    cyls.push({ p: [bx, -1.05, bz], s: [0.06, 0.2, 0.06], c: STEEL });
    cyls.push({ p: [bx, -0.77, bz], s: [0.025, 0.16, 0.025], c: STEEL });
    for (const sy of [-0.93, -0.88, -0.83]) springs.push({ p: [bx, sy, bz], s: [0.045, 0.045, 0.045], q: qX(Math.PI / 2) });
  }

  const walls: InstItem[] = [
    { p: [-1.3, 1.225, 0], s: [2.3, 4.75, 1], q: qY(Math.PI / 2) },
    { p: [1.3, 1.225, 0], s: [2.3, 4.75, 1], q: qY(-Math.PI / 2) },
    { p: [0, 1.225, -1.15], s: [2.6, 4.75, 1] },
    { p: [0, 1.225, 1.15], s: [2.6, 4.75, 1], q: qY(Math.PI) },
  ];

  return { boxes, cyls, springs, walls };
}

export function ShaftXRayRig(props: {
  visible: boolean;
  carDims: { widthM: number; depthM: number; heightM: number };
  simMode: SimMode;
  simPhase: number;
}): JSX.Element | null {
  const { visible, carDims } = props;
  const { widthM: w, depthM: d, heightM: h } = carDims;
  const rig = useMemo(() => buildRig(w, d, h), [w, d, h]);

  // Kept mounted even when hidden so the mechanical GLBs load at startup (mechSource
  // flips to 'sculta-glb' on idle). R3F skips drawing the hidden subtree → idle drawCalls
  // stay at the elevator baseline. The rig is static; sim visuals are driven by Q3.
  return (
    <group visible={visible}>
      <Batch geometry={unitBox} material={matBox} items={rig.boxes} />
      <Batch geometry={unitCyl} material={matCyl} items={rig.cyls} />
      <Batch geometry={unitTorus} material={matSteel} items={rig.springs} />
      <Batch geometry={unitPlane} material={matWall} items={rig.walls} renderOrder={1} />

      {/* all five mechanical props at catalog anchors, merged into one draw call */}
      <MechCluster />
    </group>
  );
}
