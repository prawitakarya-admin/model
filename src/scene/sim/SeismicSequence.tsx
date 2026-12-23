import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { boxGeo, mergeBoxes, mergeGeometriesList } from '../utils/batch';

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

/**
 * Seismic event: rear-wall sensor sways with decaying oscillation, rail sway
 * indicators + warning chevrons pulse amber/red. Phase 0..1 over a 5 s loop;
 * near the end (>=0.8) the car stops at the nearest floor and doors open for
 * evacuation. No per-frame allocations.
 */
export function SeismicSequence() {
  const invalidate = useThree((s) => s.invalidate);
  const setSimPhase = useAppStore((s) => s.setSimPhase);
  const t = useRef(0);
  const lastPhase = useRef(0);
  const doorCued = useRef(false);
  const sensor = useRef<THREE.Group>(null);

  const mats = useMemo(() => ({
    amber: new THREE.MeshStandardMaterial({ color: '#ffbd4a', emissive: '#ff9a1a', emissiveIntensity: 1.4, roughness: 0.32 }),
    red: new THREE.MeshStandardMaterial({ color: '#ff695b', emissive: '#c42b1e', emissiveIntensity: 0.8, roughness: 0.35 }),
  }), []);
  useEffect(() => () => {
    mats.amber.dispose();
    mats.red.dispose();
  }, [mats]);

  const geos = useMemo(() => {
    // swaying sensor head: red body + merged amber lens/strip
    const sensorAmber = mergeDisposed([
      placed(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 20), [0, 0.02, 0.05], [Math.PI / 2, 0, 0]),
      boxGeo([0.15, 0.02, 0.012], [0, -0.1, 0.045]),
    ]);
    // static sway bars near guide rails (red), their amber tips, warning chevrons
    const barBoxes = [];
    const tipGeos: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      barBoxes.push({ size: [0.04, 0.68, 0.04] as [number, number, number], pos: [s * 1.45, 2.2, 0.4] as [number, number, number] });
      tipGeos.push(placed(new THREE.SphereGeometry(0.06, 14, 10), [s * 1.53, 2.54, 0.4]));
    }
    const chevronBoxes = [];
    for (let i = 0; i < 3; i++) {
      chevronBoxes.push({
        size: [0.16, 0.04, 0.02] as [number, number, number],
        pos: [0, 2.55 + i * 0.12, 1.22] as [number, number, number],
        rot: [0, 0, Math.PI / 4] as [number, number, number],
      });
    }
    return {
      sensorBodyGeo: boxGeo([0.26, 0.18, 0.08], [0, 0, 0]),
      sensorAmberGeo: sensorAmber,
      barsGeo: mergeBoxes(barBoxes),
      tipsGeo: mergeDisposed(tipGeos),
      chevronsGeo: mergeBoxes(chevronBoxes),
    };
  }, []);
  useEffect(() => () => {
    geos.sensorBodyGeo.dispose();
    geos.sensorAmberGeo.dispose();
    geos.barsGeo.dispose();
    geos.tipsGeo.dispose();
    geos.chevronsGeo.dispose();
  }, [geos]);

  useFrame((_, delta) => {
    t.current += Math.min(delta, 0.05);
    const p = (t.current % 5) / 5;
    const phase = Math.round(p * 20) / 20;
    if (phase !== lastPhase.current) {
      lastPhase.current = phase;
      setSimPhase(phase);
    }
    // evacuation: doors open once the event settles (once per loop)
    if (p >= 0.8 && !doorCued.current) {
      doorCued.current = true;
      const st = useAppStore.getState();
      if (!st.doorOpen) st.setDoorOpen(true);
    }
    if (p < 0.1) doorCued.current = false;
    const sway = Math.sin(t.current * 10.5) * 0.055 * Math.exp(-Math.max(0, (t.current % 5) - 1.5) * 0.45);
    if (sensor.current) {
      sensor.current.rotation.z = sway;
      sensor.current.position.x = sway * 1.4;
    }
    mats.amber.emissiveIntensity = 1.05 + Math.abs(Math.sin(t.current * 9)) * 1.1;
    mats.red.emissiveIntensity = 0.6 + Math.abs(Math.sin(t.current * 6)) * 0.7;
    invalidate();
  });

  return (
    <group>
      <group ref={sensor} position={[0, 2.15, -1.12]}>
        <mesh geometry={geos.sensorBodyGeo} material={mats.red} />
        <mesh geometry={geos.sensorAmberGeo} material={mats.amber} />
      </group>
      <mesh geometry={geos.barsGeo} material={mats.red} />
      <mesh geometry={geos.tipsGeo} material={mats.amber} />
      <mesh geometry={geos.chevronsGeo} material={mats.amber} />
    </group>
  );
}
