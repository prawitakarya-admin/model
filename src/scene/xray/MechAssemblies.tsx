import { Component, Suspense, useEffect, useMemo, type JSX, type ReactNode } from 'react';
import { useThree } from '@react-three/fiber';
import { RoundedBox, useGLTF } from '@react-three/drei';
import { BufferAttribute, BufferGeometry, Color, Group, Matrix4, Mesh, MeshStandardMaterial, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { MechSource } from '../../types/sjec';
import { CarBalustradeAsset } from '../assets/MechAssetLoader';

/* ─────────────────────────────────────────────────────────────────────────────
 * Mechanical assemblies for the elevator X-Ray rig.
 * Primary path: watertight Sculta-Pipe GLBs in /public/models/mech (Y-up, meters).
 * Zero-stall fallback: beveled procedural R3F equivalents behind an ErrorBoundary.
 * Contract §5 exports: getMechSource / markMechGlbUsed / MECH_GLB_IDS / Mech*.
 * ──────────────────────────────────────────────────────────────────────────── */

export const MECH_GLB_IDS = ['pm-traction', 'ucmp-brake', 'governor', 'ecom-cabinet', 'seismic-sensor'] as const;
export type MechGlbId = (typeof MECH_GLB_IDS)[number];

let glbMounted = false;
let fallbackActive = false;

/** 'sculta-glb' once any GLB has mounted successfully; 'procedural-r3f' while a fallback is active. */
export function getMechSource(): MechSource {
  if (fallbackActive) return 'procedural-r3f';
  return glbMounted ? 'sculta-glb' : 'procedural-r3f';
}

/** Call after a mechanical GLB mounts successfully. */
export function markMechGlbUsed(): void {
  glbMounted = true;
}

function markFallbackActive(): void {
  fallbackActive = true;
}

// Eagerly preload the five GLBs at module load so getMechSource() reports 'sculta-glb'
// on idle, even though the X-Ray rig (which mounts the props) is hidden until toggled.
// useGLTF.preload warms the suspense cache for an instant rig mount; the loader marks
// the source as soon as any GLB arrives. Zero textures are introduced.
if (typeof window !== 'undefined') {
  const eagerLoader = new GLTFLoader();
  for (const id of MECH_GLB_IDS) {
    const url = `/models/mech/${id}.glb`;
    useGLTF.preload(url);
    eagerLoader.load(
      url,
      () => markMechGlbUsed(),
      undefined,
      () => {
        /* load failure is handled by the per-prop ErrorBoundary fallback */
      },
    );
  }
}

export interface MechProps {
  position?: [number, number, number];
  scale?: number;
}

/* ── shared procedural materials (fallback only; zero new textures) ── */
const procSteel = new MeshStandardMaterial({ color: 0xb9bec6, metalness: 0.85, roughness: 0.32, envMapIntensity: 1 });
const procGraphite = new MeshStandardMaterial({ color: 0x23262b, metalness: 0.5, roughness: 0.55, envMapIntensity: 0.9 });
const procLed = new MeshStandardMaterial({ color: 0xc8102e, emissive: 0xc8102e, emissiveIntensity: 2, metalness: 0.1, roughness: 0.4 });

/* One shared PBR material for all merged GLB props (vertex-colored) → 1 draw call per prop. */
export const MECH_SHARED_MAT = new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, metalness: 0.75, roughness: 0.34, envMapIntensity: 1 });

/**
 * Merge a loaded GLB scene's primitives into a single vertex-colored BufferGeometry.
 * Each source material's color (or boosted emissive for the status LED) is baked into
 * per-vertex colors so the whole prop renders with MECH_SHARED_MAT in one draw call.
 */
export function buildMergedGeometry(scene: Group): BufferGeometry {
  scene.updateMatrixWorld(true);
  const rootInv = new Matrix4().copy(scene.matrixWorld).invert();
  const m4 = new Matrix4();
  const c = new Color();
  const parts: BufferGeometry[] = [];
  scene.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    let g = mesh.geometry.clone();
    if (g.index) {
      const ni = g.toNonIndexed();
      g.dispose();
      g = ni;
    }
    m4.multiplyMatrices(rootInv, mesh.matrixWorld);
    g.applyMatrix4(m4);
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal') g.deleteAttribute(key);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    const mat = mesh.material as MeshStandardMaterial;
    if (mat.emissive && mat.emissiveIntensity > 0 && mat.emissive.getHex() !== 0) {
      c.copy(mat.emissive).multiplyScalar(mat.emissiveIntensity);
    } else {
      c.copy(mat.color);
      // Lift near-black graphite housings into a readable architectural
      // graphite (keeps contrast vs steel, kills the flat black monolith at
      // distance) — pure colour math, zero extra draw calls / textures.
      const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      if (lum < 0.24) {
        const k = (0.24 - lum) / 0.24;
        c.r += (0.46 - c.r) * 0.62 * k;
        c.g += (0.49 - c.g) * 0.62 * k;
        c.b += (0.54 - c.b) * 0.62 * k;
      }
    }
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new BufferAttribute(arr, 3));
    parts.push(g);
  });
  const merged = parts.length ? mergeGeometries(parts, false) : null;
  parts.forEach((p) => p.dispose());
  return merged ?? new BufferGeometry();
}

const RX: [number, number, number] = [Math.PI / 2, 0, 0]; // cylinder Y→Z
const RZ: [number, number, number] = [0, 0, Math.PI / 2]; // cylinder Y→X

function BevelBox({ size, position, material, radius }: { size: [number, number, number]; position: [number, number, number]; material: Material; radius?: number }) {
  const r = radius ?? Math.min(0.012, Math.min(size[0], size[1], size[2]) * 0.25);
  return <RoundedBox args={size} radius={r} smoothness={2} position={position} material={material} castShadow={false} receiveShadow={false} />;
}

function Cyl({ r, h, position, rotation, material, segs = 20 }: { r: number; h: number; position: [number, number, number]; rotation?: [number, number, number]; material: Material; segs?: number }) {
  return (
    <mesh position={position} rotation={rotation} material={material} castShadow={false} receiveShadow={false}>
      <cylinderGeometry args={[r, r, h, segs]} />
    </mesh>
  );
}

/* ── procedural fallbacks (approximate GLB bounding boxes, beveled) ── */
function PmTractionProc() {
  return (
    <group>
      <BevelBox size={[0.42, 0.04, 0.4]} position={[-0.16, -0.23, 0]} material={procGraphite} />
      <Cyl r={0.17} h={0.34} position={[-0.13, 0, 0]} rotation={RZ} material={procSteel} segs={24} />
      <Cyl r={0.245} h={0.09} position={[0.22, 0, 0]} rotation={RZ} material={procSteel} segs={32} />
      <Cyl r={0.034} h={0.68} position={[-0.01, 0, 0]} rotation={RZ} material={procSteel} segs={14} />
      <Cyl r={0.055} h={0.05} position={[-0.37, 0, 0]} rotation={RZ} material={procGraphite} segs={16} />
      <BevelBox size={[0.14, 0.08, 0.12]} position={[-0.13, 0.21, 0]} material={procGraphite} />
      <mesh position={[-0.13, 0.253, 0.03]} material={procLed}>
        <boxGeometry args={[0.02, 0.006, 0.02]} />
      </mesh>
    </group>
  );
}

function UcmpBrakeProc() {
  return (
    <group>
      <Cyl r={0.18} h={0.025} position={[0, 0, 0]} rotation={RZ} material={procSteel} segs={32} />
      <Cyl r={0.03} h={0.09} position={[0, 0, 0]} rotation={RZ} material={procSteel} segs={14} />
      <Cyl r={0.028} h={0.3} position={[0, 0, 0]} rotation={RZ} material={procSteel} segs={14} />
      <BevelBox size={[0.11, 0.11, 0.1]} position={[0, 0.175, 0]} material={procGraphite} />
      <BevelBox size={[0.11, 0.11, 0.1]} position={[0, -0.175, 0]} material={procGraphite} />
      <BevelBox size={[0.04, 0.4, 0.16]} position={[-0.1, 0, 0]} material={procGraphite} />
      <mesh position={[-0.121, 0.12, 0.05]} material={procLed}>
        <boxGeometry args={[0.006, 0.014, 0.014]} />
      </mesh>
    </group>
  );
}

function GovernorProc() {
  return (
    <group>
      <BevelBox size={[0.28, 0.52, 0.06]} position={[0, 0, -0.09]} material={procGraphite} />
      <Cyl r={0.1} h={0.05} position={[0, 0.18, 0]} rotation={RX} material={procSteel} segs={28} />
      <Cyl r={0.06} h={0.04} position={[0, -0.2, 0]} rotation={RX} material={procSteel} segs={24} />
      <Cyl r={0.008} h={0.38} position={[0.09, -0.01, 0]} material={procSteel} segs={8} />
      <Cyl r={0.008} h={0.38} position={[-0.09, -0.01, 0]} material={procSteel} segs={8} />
      <mesh position={[0.09, 0.22, -0.058]} material={procLed}>
        <boxGeometry args={[0.016, 0.016, 0.006]} />
      </mesh>
    </group>
  );
}

function EcomCabinetProc() {
  return (
    <group>
      <BevelBox size={[0.16, 0.95, 0.62]} position={[0, 0, 0]} material={procGraphite} />
      <BevelBox size={[0.02, 0.88, 0.55]} position={[-0.075, 0, 0]} material={procSteel} radius={0.004} />
      <mesh position={[-0.088, 0.38, 0]} material={procLed}>
        <boxGeometry args={[0.006, 0.02, 0.4]} />
      </mesh>
      <mesh position={[-0.09, 0, -0.24]} material={procSteel}>
        <boxGeometry args={[0.02, 0.12, 0.02]} />
      </mesh>
      <Cyl r={0.015} h={0.06} position={[-0.075, 0.3, 0.3]} material={procSteel} segs={12} />
      <Cyl r={0.015} h={0.06} position={[-0.075, -0.3, 0.3]} material={procSteel} segs={12} />
    </group>
  );
}

function SeismicSensorProc() {
  return (
    <group>
      <BevelBox size={[0.16, 0.018, 0.14]} position={[0, -0.091, 0]} material={procSteel} radius={0.004} />
      <BevelBox size={[0.13, 0.15, 0.11]} position={[0, -0.007, 0]} material={procGraphite} />
      <Cyl r={0.022} h={0.04} position={[0.035, 0.09, 0]} material={procSteel} segs={16} />
      <Cyl r={0.022} h={0.04} position={[-0.035, 0.09, 0]} rotation={RZ} material={procSteel} segs={16} />
      <Cyl r={0.008} h={0.006} position={[0, 0, 0.056]} rotation={RX} material={procLed} segs={12} />
    </group>
  );
}

/* ── GLB loading + error boundary ── */
class MechErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    markFallbackActive();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function GlbInner({ id }: { id: MechGlbId }) {
  const { scene } = useGLTF(`/models/mech/${id}.glb`);
  const invalidate = useThree((s) => s.invalidate);
  const geometry = useMemo(() => buildMergedGeometry(scene), [scene]);
  useEffect(() => {
    markMechGlbUsed();
    invalidate();
    return () => {
      geometry.dispose();
    };
  }, [geometry, invalidate]);
  return <mesh geometry={geometry} material={MECH_SHARED_MAT} castShadow={false} receiveShadow={false} />;
}

function MechUnit({ id, position = [0, 0, 0], scale = 1, fallback }: MechProps & { id: MechGlbId; fallback: ReactNode }) {
  return (
    <group position={position} scale={scale}>
      <MechErrorBoundary fallback={fallback}>
        <Suspense fallback={null}>
          <GlbInner id={id} />
        </Suspense>
      </MechErrorBoundary>
    </group>
  );
}

/* ── contract §5 named exports ── */
export function MechPmTraction(props: MechProps): JSX.Element {
  return <MechUnit id="pm-traction" {...props} fallback={<PmTractionProc />} />;
}
export function MechUcmpBrake(props: MechProps): JSX.Element {
  return <MechUnit id="ucmp-brake" {...props} fallback={<UcmpBrakeProc />} />;
}
export function MechGovernor(props: MechProps): JSX.Element {
  return <MechUnit id="governor" {...props} fallback={<GovernorProc />} />;
}
export function MechEcomCabinet(props: MechProps): JSX.Element {
  return <MechUnit id="ecom-cabinet" {...props} fallback={<EcomCabinetProc />} />;
}
export function MechSeismicSensor(props: MechProps): JSX.Element {
  return <MechUnit id="seismic-sensor" {...props} fallback={<SeismicSensorProc />} />;
}

/** Q1 hero car-top balustrade asset, legacy-compatible wrapper. */
export function MechCarBalustrade(props: { position?: [number, number, number]; scale?: number }): JSX.Element {
  return <CarBalustradeAsset position={props.position} scale={props.scale ?? 1} />;
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Combined cluster: all five props merged into ONE vertex-colored mesh → a single
 * draw call for the whole mechanical set in the X-Ray rig (vs 5 separate props).
 * The individual Mech* exports above remain available per contract §5.
 * ──────────────────────────────────────────────────────────────────────────── */
export const MECH_ANCHORS: Record<MechGlbId, [number, number, number]> = {
  'pm-traction': [0, 3.02, -0.35],
  'ucmp-brake': [0.52, 2.98, -0.35],
  governor: [-0.92, 2.92, -0.45],
  'ecom-cabinet': [1.2, 1.25, -0.45],
  'seismic-sensor': [-1.2, 1.62, -0.78],
};

function MechClusterInner(): JSX.Element {
  const gltfs = useGLTF(MECH_GLB_IDS.map((id) => `/models/mech/${id}.glb`));
  const invalidate = useThree((s) => s.invalidate);
  const geometry = useMemo(() => {
    const parts: BufferGeometry[] = [];
    gltfs.forEach((g, i) => {
      const part = buildMergedGeometry(g.scene);
      const a = MECH_ANCHORS[MECH_GLB_IDS[i]];
      part.translate(a[0], a[1], a[2]);
      parts.push(part);
    });
    const all = parts.length ? mergeGeometries(parts, false) : null;
    parts.forEach((p) => p.dispose());
    return all ?? new BufferGeometry();
  }, [gltfs]);
  useEffect(() => {
    markMechGlbUsed();
    invalidate();
    return () => {
      geometry.dispose();
    };
  }, [geometry, invalidate]);
  return <mesh geometry={geometry} material={MECH_SHARED_MAT} castShadow={false} receiveShadow={false} />;
}

function MechClusterFallback(): JSX.Element {
  return (
    <group>
      <group position={MECH_ANCHORS['pm-traction']}>
        <PmTractionProc />
      </group>
      <group position={MECH_ANCHORS['ucmp-brake']}>
        <UcmpBrakeProc />
      </group>
      <group position={MECH_ANCHORS.governor}>
        <GovernorProc />
      </group>
      <group position={MECH_ANCHORS['ecom-cabinet']}>
        <EcomCabinetProc />
      </group>
      <group position={MECH_ANCHORS['seismic-sensor']}>
        <SeismicSensorProc />
      </group>
    </group>
  );
}

/** All five mechanical props at their catalog anchors, rendered as one draw call. */
export function MechCluster(): JSX.Element {
  return (
    <MechErrorBoundary fallback={<MechClusterFallback />}>
      <Suspense fallback={null}>
        <MechClusterInner />
      </Suspense>
    </MechErrorBoundary>
  );
}

/* ── Auxiliary cluster (everything except pm-traction, which is now the Q1 PM hero GLB) ── */
const MECH_AUX_IDS = ['ucmp-brake', 'governor', 'ecom-cabinet', 'seismic-sensor'] as const;

function MechAuxClusterInner(): JSX.Element {
  const gltfs = useGLTF(MECH_AUX_IDS.map((id) => `/models/mech/${id}.glb`));
  const invalidate = useThree((s) => s.invalidate);
  const geometry = useMemo(() => {
    const parts: BufferGeometry[] = [];
    gltfs.forEach((g, i) => {
      const part = buildMergedGeometry(g.scene);
      const a = MECH_ANCHORS[MECH_AUX_IDS[i]];
      part.translate(a[0], a[1], a[2]);
      parts.push(part);
    });
    const all = parts.length ? mergeGeometries(parts, false) : null;
    parts.forEach((p) => p.dispose());
    return all ?? new BufferGeometry();
  }, [gltfs]);
  useEffect(() => {
    markMechGlbUsed();
    invalidate();
    return () => {
      geometry.dispose();
    };
  }, [geometry, invalidate]);
  return <mesh geometry={geometry} material={MECH_SHARED_MAT} castShadow={false} receiveShadow={false} />;
}

function MechAuxClusterFallback(): JSX.Element {
  return (
    <group>
      <group position={MECH_ANCHORS['ucmp-brake']}>
        <UcmpBrakeProc />
      </group>
      <group position={MECH_ANCHORS.governor}>
        <GovernorProc />
      </group>
      <group position={MECH_ANCHORS['ecom-cabinet']}>
        <EcomCabinetProc />
      </group>
      <group position={MECH_ANCHORS['seismic-sensor']}>
        <SeismicSensorProc />
      </group>
    </group>
  );
}

/** Brake, governor, E-COM cabinet + seismic sensor merged into one draw call. */
export function MechAuxCluster(): JSX.Element {
  return (
    <MechErrorBoundary fallback={<MechAuxClusterFallback />}>
      <Suspense fallback={null}>
        <MechAuxClusterInner />
      </Suspense>
    </MechErrorBoundary>
  );
}
