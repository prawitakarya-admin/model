import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { getCapacitySpec } from '../../data/catalog';
import { getPbrMaterial } from '../materials/pbrLibrary';
import { boxGeo, mergeBoxes, mergeGeometriesList } from '../utils/batch';
import {
  CounterweightBody,
  Governor,
  GuideRails,
  MachineTop,
  PitBuffers,
  RopeBundle,
} from './MechAssemblies';

/* App-lifetime materials: emissive is animated in useFrame, never re-allocated. */
const frameSteel = new THREE.MeshStandardMaterial({ color: '#6c7278', metalness: 0.8, roughness: 0.35 });
const greenMat = new THREE.MeshStandardMaterial({ color: '#5ff0a8', emissive: '#24c776', emissiveIntensity: 0.2, roughness: 0.3 });
const amberMat = new THREE.MeshStandardMaterial({ color: '#ffbd4a', emissive: '#ff9e1a', emissiveIntensity: 0.6, roughness: 0.3 });

const CW_BASE_Y = 1.55;
const CW_CLEVIS_TOP = 1.08;
const CAR_ROPE_BOTTOM = 2.46;
const COMP_ROPE_BOTTOM = 0.22;

const tmp = new THREE.Object3D();
function placed(g: THREE.BufferGeometry, pos: [number, number, number], rot?: [number, number, number]): THREE.BufferGeometry {
  tmp.position.set(pos[0], pos[1], pos[2]);
  tmp.rotation.set(rot?.[0] ?? 0, rot?.[1] ?? 0, rot?.[2] ?? 0);
  tmp.scale.set(1, 1, 1);
  tmp.updateMatrix();
  g.applyMatrix4(tmp.matrix);
  return g;
}
function mergeDisposed(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometriesList(geos);
  geos.forEach((g) => g.dispose());
  return merged;
}

export function ShaftXRayRig({ visible }: { visible: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  const activeModel = useAppStore((s) => s.activeModel);
  const config = useAppStore((s) => s.config);
  const mechMotion = useAppStore((s) => s.mechMotion);
  const simMode = useAppStore((s) => s.simMode);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const cap = getCapacitySpec(config.modelId, config.capacityId);

  const carW = (cap?.car_w_mm ?? 1600) / 1000;
  const carD = (cap?.car_d_mm ?? 1400) / 1000;
  const halfW = Math.max(1.3, carW / 2 + 0.1);
  const halfD = Math.max(0.72, carD / 2 + 0.08);
  const cwZ = -Math.max(0.95, halfD + 0.09);
  // MRL (M300/S810/S100) machine tucked at hoistway top; MRA (M670/A100) overhead machine room.
  const mra = activeModel === 'M670' || activeModel === 'A100';
  const sheaveY = mra ? 3.98 : 3.36;
  const motionActive = mechMotion || simMode !== 'idle';

  const cwRef = useRef<THREE.Group>(null);
  const runnerRef = useRef<THREE.Group>(null);
  const cwRopeRef = useRef<THREE.Group>(null);
  const compRopeRef = useRef<THREE.Group>(null);
  const time = useRef(0);

  /* Rotating sheave marker: merged yellow spokes+rim, one dark hub ring. */
  const runnerGeos = useMemo(() => {
    const yellow: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      yellow.push(placed(new THREE.BoxGeometry(0.36, 0.028, 0.024), [0, 0, 0], [0, 0, (i * Math.PI) / 2]));
    }
    yellow.push(placed(new THREE.TorusGeometry(0.225, 0.012, 8, 24), [0, 0, 0], [Math.PI / 2, 0, 0]));
    const hub = placed(new THREE.TorusGeometry(0.19, 0.024, 8, 24), [0, 0, 0], [Math.PI / 2, 0, 0]);
    return { yellowGeo: mergeDisposed(yellow), hubGeo: hub };
  }, []);
  useEffect(() => () => {
    runnerGeos.yellowGeo.dispose();
    runnerGeos.hubGeo.dispose();
  }, [runnerGeos]);

  /* Regenerative pulse strips along guide rails + controller indicator. */
  const pulseGeo = useMemo(() => mergeBoxes([
    { size: [0.022, 1.55, 0.018], pos: [-halfW - 0.05, 2.05, 0.095] },
    { size: [0.022, 1.55, 0.018], pos: [halfW + 0.05, 2.05, 0.095] },
    { size: [0.06, 0.06, 0.02], pos: [1.05, mra ? 4.2 : 3.3, -0.55] },
  ]), [halfW, mra]);
  useEffect(() => () => pulseGeo.dispose(), [pulseGeo]);

  const beaconGeo = useMemo(() => mergeDisposed([
    placed(new THREE.SphereGeometry(0.055, 14, 10), [-halfW - 0.12, 3.25, 0.35]),
    placed(new THREE.SphereGeometry(0.055, 14, 10), [halfW + 0.12, 3.25, 0.35]),
  ]), [halfW]);
  useEffect(() => () => beaconGeo.dispose(), [beaconGeo]);

  const frameGeo = useMemo(() => {
    const boxes: Array<{ size: [number, number, number]; pos: [number, number, number] }> = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        boxes.push({ size: [0.028, 3.9, 0.028] as [number, number, number], pos: [sx * (halfW + 0.14), 1.9, sz * (halfD + 0.12)] as [number, number, number] });
      }
    }
    boxes.push({ size: [(halfW + 0.14) * 2, 0.03, (halfD + 0.12) * 2], pos: [0, 3.86, 0] });
    return mergeBoxes(boxes);
  }, [halfW, halfD]);
  useEffect(() => () => frameGeo.dispose(), [frameGeo]);

  const sensorGeo = useMemo(() => boxGeo([0.22, 0.16, 0.07], [0, 0, 0]), []);
  const sensorStripGeo = useMemo(() => boxGeo([0.14, 0.04, 0.01], [0, 0, 0.038]), []);
  useEffect(() => () => {
    sensorGeo.dispose();
    sensorStripGeo.dispose();
  }, [sensorGeo, sensorStripGeo]);

  /* Rope span helpers (idle pose; useFrame tracks the counterweight while active). */
  const cwRopeTop = sheaveY - 0.04;
  const cwRopeBottom = CW_BASE_Y + CW_CLEVIS_TOP;
  const compRopeTop = CW_BASE_Y - 0.85;

  useFrame((_, delta) => {
    if (!visible || !motionActive) return;
    const dt = Math.min(delta, 0.05);
    time.current += dt;
    const t = time.current;
    const amplitude = simMode === 'seismic' ? 0.22 : 0.42;
    const speed = simMode === 'ard' ? 0.9 : 1.35;
    const cwY = CW_BASE_Y + Math.sin(t * speed) * amplitude;
    if (cwRef.current) cwRef.current.position.y = cwY;
    // hoist ropes: machine sheave -> counterweight clevis (stays attached while moving)
    if (cwRopeRef.current) {
      const bottom = cwY + CW_CLEVIS_TOP;
      cwRopeRef.current.position.y = (cwRopeTop + bottom) / 2;
      cwRopeRef.current.scale.y = Math.max(0.02, cwRopeTop - bottom);
    }
    // compensation rope: counterweight underside -> pit
    if (compRopeRef.current) {
      const top = cwY - 0.85;
      compRopeRef.current.position.y = (top + COMP_ROPE_BOTTOM) / 2;
      compRopeRef.current.scale.y = Math.max(0.02, top - COMP_ROPE_BOTTOM);
    }
    if (runnerRef.current) runnerRef.current.rotation.z += dt * (simMode === 'ard' ? 5.5 : 9.5);
    greenMat.emissiveIntensity = 1.15 + Math.sin(t * 4.4) * 0.75;
    amberMat.emissiveIntensity = 0.7 + Math.sin(t * (simMode === 'seismic' ? 8 : 5)) * 0.5;
    invalidate();
  });

  /* Settle back to idle pose + base emissive when motion stops (demand frameloop). */
  useEffect(() => {
    if (motionActive) return;
    time.current = 0;
    greenMat.emissiveIntensity = 0.2;
    amberMat.emissiveIntensity = 0.6;
    if (cwRef.current) cwRef.current.position.y = CW_BASE_Y;
    if (runnerRef.current) runnerRef.current.rotation.z = 0;
    if (cwRopeRef.current) {
      cwRopeRef.current.position.y = (cwRopeTop + cwRopeBottom) / 2;
      cwRopeRef.current.scale.y = Math.max(0.02, cwRopeTop - cwRopeBottom);
    }
    if (compRopeRef.current) {
      compRopeRef.current.position.y = (compRopeTop + COMP_ROPE_BOTTOM) / 2;
      compRopeRef.current.scale.y = Math.max(0.02, compRopeTop - COMP_ROPE_BOTTOM);
    }
    invalidate();
  }, [motionActive, invalidate, cwRopeTop, cwRopeBottom, compRopeTop]);

  if (!visible) return null;

  return (
    <group>
      <GuideRails halfW={halfW} cwZ={cwZ} />
      <MachineTop mra={mra} />
      <Governor />
      <PitBuffers halfW={halfW} cwZ={cwZ} />

      {/* counterweight */}
      <group ref={cwRef} position={[0, CW_BASE_Y, cwZ]}>
        <CounterweightBody />
      </group>

      {/* hoist ropes: machine sheave -> car top (static span) */}
      <group position={[0, (sheaveY + CAR_ROPE_BOTTOM) / 2, 0.35]} scale={[1, sheaveY - CAR_ROPE_BOTTOM, 1]}>
        <RopeBundle count={5} spread={0.36} />
      </group>
      {/* hoist ropes: machine sheave -> counterweight clevis (dynamic span) */}
      <group
        ref={cwRopeRef}
        position={[0, (cwRopeTop + cwRopeBottom) / 2, cwZ]}
        scale={[1, Math.max(0.02, cwRopeTop - cwRopeBottom), 1]}
      >
        <RopeBundle count={5} spread={0.22} />
      </group>
      {/* compensation rope below counterweight (dynamic span) */}
      <group
        ref={compRopeRef}
        position={[0, (compRopeTop + COMP_ROPE_BOTTOM) / 2, cwZ]}
        scale={[1, Math.max(0.02, compRopeTop - COMP_ROPE_BOTTOM), 1]}
      >
        <RopeBundle count={2} spread={0.16} />
      </group>

      {/* rotating sheave highlight at the morph-correct machine height */}
      <group ref={runnerRef} position={[0, sheaveY, 0.3]}>
        <mesh geometry={runnerGeos.yellowGeo} material={getPbrMaterial('yellow')} />
        <mesh geometry={runnerGeos.hubGeo} material={getPbrMaterial('dark')} />
      </group>

      {/* green regenerative power pulse strips */}
      <mesh geometry={pulseGeo} material={greenMat} />

      {/* ARD / seismic beacon bars near top */}
      {motionActive ? (
        <mesh geometry={beaconGeo} material={simMode === 'seismic' ? amberMat : greenMat} />
      ) : null}

      {/* seismic sensor module on hoistway rear wall */}
      <group position={[0, 2.15, -1.12]}>
        <mesh geometry={sensorGeo} material={getPbrMaterial('dark')} />
        <mesh geometry={sensorStripGeo} material={simMode === 'seismic' ? amberMat : greenMat} />
      </group>

      {/* x-ray boundary frame hint */}
      {xrayMode ? <mesh geometry={frameGeo} material={frameSteel} /> : null}
    </group>
  );
}
