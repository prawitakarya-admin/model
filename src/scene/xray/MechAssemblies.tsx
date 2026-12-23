import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { getPbrMaterial } from '../materials/pbrLibrary';
import {
  CarBalustradeAsset,
  OverspeedGovernorAsset,
  PmTractionMrlAsset,
  PmTractionMraAsset,
} from '../assets/AssetLoader';
import type { MechSource } from '../../types/sjec';
import { boxGeo, mergeBoxes, mergeGeometriesList } from '../utils/batch';

/* Build-time presence check: report the real mech source (GLB vs procedural fallback). */
const mechModules = import.meta.glob('../../../public/models/mech/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const MECH_SOURCE: MechSource = Object.keys(mechModules).some(
  (k) => k.endsWith('pm-traction-mrl.glb') || k.endsWith('pm-traction-mra.glb'),
)
  ? 'sculta-glb'
  : 'procedural-r3f';

export function getMechSource(): MechSource {
  return MECH_SOURCE;
}

/* App-lifetime shared materials: created once, never re-allocated on toggle. */
const railSteel = new THREE.MeshStandardMaterial({ color: '#6e747a', metalness: 0.82, roughness: 0.34 });
const cwSteel = new THREE.MeshStandardMaterial({ color: '#555b61', metalness: 0.75, roughness: 0.42 });
const bufSteel = new THREE.MeshStandardMaterial({ color: '#6c7176', metalness: 0.6, roughness: 0.48 });
const machSteel = new THREE.MeshStandardMaterial({ color: '#656b70', metalness: 0.78, roughness: 0.36 });
const ropeMat = new THREE.MeshStandardMaterial({ color: '#30363b', metalness: 0.85, roughness: 0.3 });

const tmp = new THREE.Object3D();

function placed(g: THREE.BufferGeometry, pos: [number, number, number], rot?: [number, number, number]): THREE.BufferGeometry {
  tmp.position.set(pos[0], pos[1], pos[2]);
  tmp.rotation.set(rot?.[0] ?? 0, rot?.[1] ?? 0, rot?.[2] ?? 0);
  tmp.scale.set(1, 1, 1);
  tmp.updateMatrix();
  g.applyMatrix4(tmp.matrix);
  return g;
}

function cyl(rTop: number, rBot: number, h: number, seg: number, pos: [number, number, number], rot?: [number, number, number]): THREE.BufferGeometry {
  return placed(new THREE.CylinderGeometry(rTop, rBot, h, seg), pos, rot);
}

function torus(r: number, tube: number, pos: [number, number, number], rot?: [number, number, number]): THREE.BufferGeometry {
  return placed(new THREE.TorusGeometry(r, tube, 6, 18), pos, rot);
}

/** Merge then dispose inputs (mergeGeometriesList clones, so inputs must be freed here). */
function mergeDisposed(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometriesList(geos);
  geos.forEach((g) => g.dispose());
  return merged;
}

const BRACKET_YS = [0.18, 1.02, 1.86, 2.7, 3.54];

/** Car + counterweight guide rails: 2 draw calls (merged steel, merged brackets). */
export function GuideRails({ halfW, cwZ }: { halfW: number; cwZ: number }) {
  const dark = getPbrMaterial('dark');
  const { steelGeo, bracketGeo } = useMemo(() => {
    const rails: Array<{ x: number; z: number; side: boolean }> = [
      { x: -halfW - 0.05, z: 0, side: true },
      { x: halfW + 0.05, z: 0, side: true },
      { x: -0.38, z: cwZ, side: false },
      { x: 0.38, z: cwZ, side: false },
    ];
    const steelBoxes = [];
    const bracketBoxes = [];
    for (const r of rails) {
      steelBoxes.push({ size: [0.055, 3.86, 0.14] as [number, number, number], pos: [r.x, 1.92, r.z] as [number, number, number] });
      const flangeX = r.side ? r.x + (r.x < 0 ? 0.045 : -0.045) : r.x;
      steelBoxes.push({ size: [0.09, 3.86, 0.025] as [number, number, number], pos: [flangeX, 1.92, r.z] as [number, number, number] });
      for (const y of BRACKET_YS) {
        bracketBoxes.push({ size: [0.12, 0.025, 0.07] as [number, number, number], pos: [r.x, y, r.z + (r.side ? 0.09 : 0)] as [number, number, number] });
      }
    }
    return { steelGeo: mergeBoxes(steelBoxes), bracketGeo: mergeBoxes(bracketBoxes) };
  }, [halfW, cwZ]);
  useEffect(() => () => {
    steelGeo.dispose();
    bracketGeo.dispose();
  }, [steelGeo, bracketGeo]);
  return (
    <group>
      <mesh geometry={steelGeo} material={railSteel} />
      <mesh geometry={bracketGeo} material={dark} />
    </group>
  );
}

/** Counterweight: 3 draw calls (dark frame / steel plates+clevis / yellow bars+clevis). */
export function CounterweightBody() {
  const dark = getPbrMaterial('dark');
  const yellow = getPbrMaterial('yellow');
  const { frameGeo, plateGeo, trimGeo } = useMemo(() => {
    const frameGeo = mergeBoxes([
      { size: [0.035, 1.64, 0.16], pos: [-0.34, 0, 0] },
      { size: [0.035, 1.64, 0.16], pos: [0.34, 0, 0] },
      { size: [0.72, 0.04, 0.16], pos: [0, 0.8, 0] },
      { size: [0.72, 0.05, 0.17], pos: [0, -0.8, 0] },
    ]);
    const plates: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 10; i++) {
      plates.push(boxGeo([0.62, 0.105, 0.13], [0, -0.58 + i * 0.128, 0]));
    }
    plates.push(cyl(0.055, 0.055, 0.12, 14, [0, 1.08, 0]));
    const plateGeo = mergeDisposed(plates);
    const trimGeo = mergeBoxes([
      { size: [0.022, 1.5, 0.012], pos: [-0.24, 0.02, 0.068] },
      { size: [0.022, 1.5, 0.012], pos: [0, 0.02, 0.068] },
      { size: [0.022, 1.5, 0.012], pos: [0.24, 0.02, 0.068] },
      { size: [0.5, 0.12, 0.14], pos: [0, 0.96, 0] },
    ]);
    return { frameGeo, plateGeo, trimGeo };
  }, []);
  useEffect(() => () => {
    frameGeo.dispose();
    plateGeo.dispose();
    trimGeo.dispose();
  }, [frameGeo, plateGeo, trimGeo]);
  return (
    <group>
      <mesh geometry={frameGeo} material={dark} />
      <mesh geometry={plateGeo} material={cwSteel} />
      <mesh geometry={trimGeo} material={yellow} />
    </group>
  );
}

/** Pit buffers (car ×2 + counterweight ×1): 3 draw calls, horizontal coil springs. */
export function PitBuffers({ halfW, cwZ }: { halfW: number; cwZ: number }) {
  const dark = getPbrMaterial('dark');
  const yellow = getPbrMaterial('yellow');
  const { darkGeo, yellowGeo, steelGeo } = useMemo(() => {
    const darkGeos: THREE.BufferGeometry[] = [];
    const yellowGeos: THREE.BufferGeometry[] = [];
    const steelGeos: THREE.BufferGeometry[] = [];
    for (const x of [-halfW * 0.36, halfW * 0.36]) {
      darkGeos.push(cyl(0.16, 0.19, 0.05, 18, [x, 0.05, 0]));
      darkGeos.push(cyl(0.17, 0.17, 0.025, 18, [x, 0.44, 0]));
      for (let i = 0; i < 5; i++) {
        yellowGeos.push(torus(0.1, 0.013, [x, 0.13 + i * 0.048, 0], [Math.PI / 2, 0, 0.12]));
      }
      yellowGeos.push(cyl(0.13, 0.14, 0.1, 18, [x, 0.37, 0]));
    }
    darkGeos.push(cyl(0.17, 0.2, 0.05, 18, [0, 0.05, cwZ]));
    for (let i = 0; i < 5; i++) {
      steelGeos.push(torus(0.11, 0.014, [0, 0.135 + i * 0.05, cwZ], [Math.PI / 2, 0, 0]));
    }
    yellowGeos.push(cyl(0.13, 0.15, 0.12, 18, [0, 0.44, cwZ]));
    return { darkGeo: mergeDisposed(darkGeos), yellowGeo: mergeDisposed(yellowGeos), steelGeo: mergeDisposed(steelGeos) };
  }, [halfW, cwZ]);
  useEffect(() => () => {
    darkGeo.dispose();
    yellowGeo.dispose();
    steelGeo.dispose();
  }, [darkGeo, yellowGeo, steelGeo]);
  return (
    <group>
      <mesh geometry={darkGeo} material={dark} />
      <mesh geometry={yellowGeo} material={yellow} />
      <mesh geometry={steelGeo} material={bufSteel} />
    </group>
  );
}

/**
 * Machine top morph. MRL (M300/S810/S100): compact PM machine tucked at hoistway top.
 * MRA (M670/A100): overhead mini machine room slab + bedplate + E-COM cabinet.
 * Static pieces merged per material; GLB assets stay separate.
 */
export function MachineTop({ mra }: { mra: boolean }) {
  const dark = getPbrMaterial('dark');
  const yellow = getPbrMaterial('yellow');
  const led = getPbrMaterial('led');
  const geos = useMemo(() => {
    // car top frame beam + yellow trim (shared by both morphs)
    const beam: Array<{ size: [number, number, number]; pos: [number, number, number] }> = [
      { size: [2.25, 0.12, 1.55], pos: [0, 2.38, 0] },
    ];
    const trim: Array<{ size: [number, number, number]; pos: [number, number, number] }> = [
      { size: [1.9, 0.055, 0.12], pos: [0, 2.47, 0.1] },
    ];
    if (mra) {
      beam.push({ size: [3.1, 0.16, 2.7], pos: [0, 3.68, 0] }); // machine room slab
      beam.push({ size: [0.02, 1.02, 0.32], pos: [0.685, 4.1, -0.82] }); // cabinet door
      for (const x of [-1.3, 0, 1.3]) beam.push({ size: [0.04, 0.42, 0.04], pos: [x, 3.82, -1.3] }); // platform guards
      const darkBoxes: Array<{ size: [number, number, number]; pos: [number, number, number] }> = [
        { size: [2.5, 0.03, 2.2], pos: [0, 3.76, 0] }, // bedplate
        { size: [0.1, 1.0, 0.1], pos: [-1.35, 3.82, -1.15] },
        { size: [0.1, 1.0, 0.1], pos: [1.35, 3.82, -1.15] },
        { size: [0.62, 1.15, 0.42], pos: [1.0, 4.05, -0.82] }, // E-COM cabinet
      ];
      for (const y of [-0.36, -0.18, 0, 0.18, 0.36]) {
        darkBoxes.push({ size: [0.012, 0.025, 0.22], pos: [0.67, 4.05 + y, -0.82] }); // vents
      }
      trim.push({ size: [2.6, 0.045, 0.045], pos: [0, 3.95, -1.3] }); // service rail
      return {
        steelGeo: mergeBoxes(beam),
        darkGeo: mergeBoxes(darkBoxes),
        yellowGeo: mergeBoxes(trim),
        ledGeo: boxGeo([0.01, 0.06, 0.06], [0.67, 4.45, -0.73]),
        redGeo: boxGeo([0.012, 0.04, 0.04], [0.67, 4.34, -0.72]),
      };
    }
    beam.push({ size: [2.1, 0.09, 0.86], pos: [0, 3.24, 0] }); // MRL bedplate at hoistway top
    return {
      steelGeo: mergeBoxes(beam),
      darkGeo: mergeBoxes([{ size: [0.46, 0.52, 0.28], pos: [0.86, 3.3, -0.76] }]), // E-COM controller
      yellowGeo: mergeBoxes(trim),
      ledGeo: boxGeo([0.12, 0.025, 0.01], [0.86, 3.3, -0.62]),
      redGeo: null,
    };
  }, [mra]);
  useEffect(() => () => {
    geos.steelGeo.dispose();
    geos.darkGeo.dispose();
    geos.yellowGeo.dispose();
    geos.ledGeo.dispose();
    geos.redGeo?.dispose();
  }, [geos]);
  return (
    <group>
      <mesh geometry={geos.steelGeo} material={machSteel} castShadow={mra} />
      <mesh geometry={geos.darkGeo} material={dark} castShadow={mra} />
      <mesh geometry={geos.yellowGeo} material={yellow} />
      <mesh geometry={geos.ledGeo} material={led} />
      {geos.redGeo ? <mesh geometry={geos.redGeo} material={getPbrMaterial('red')} /> : null}
      {mra ? (
        <group position={[0, 3.98, -0.08]} scale={0.82}>
          <PmTractionMraAsset />
        </group>
      ) : (
        <group position={[0, 3.36, 0.02]} scale={0.8}>
          <PmTractionMrlAsset />
        </group>
      )}
      <group position={[0, 2.46, 0.44]} scale={0.78}>
        <CarBalustradeAsset />
      </group>
    </group>
  );
}

export function Governor() {
  return (
    <group position={[1.13, 2.94, -0.72]} scale={0.52}>
      <OverspeedGovernorAsset />
    </group>
  );
}

/**
 * Merged rope bundle: unit-height cylinders along Y, centered at origin.
 * Parent group positions/scales it (scale.y stretches length only), so the
 * counterweight ropes can track the moving counterweight with zero allocs.
 */
export function RopeBundle({ count = 5, spread = 0.16 }: { count?: number; spread?: number }) {
  const geo = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < count; i++) {
      const ox = (i - (count - 1) / 2) * (spread / Math.max(1, count - 1));
      geos.push(cyl(0.007, 0.007, 1, 6, [ox, 0, 0]));
    }
    return mergeDisposed(geos);
  }, [count, spread]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} material={ropeMat} />;
}
