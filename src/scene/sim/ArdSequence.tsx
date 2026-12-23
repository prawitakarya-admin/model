import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { mergeGeometriesList } from '../utils/batch';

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
 * ARD blackout rescue: green rescue badge in the lobby, controller indicator bars.
 * Phase 0..1 over a 6 s loop; near the end (>=0.8) the car reaches the nearest
 * floor and the doors open (rescue complete). No per-frame allocations.
 */
export function ArdSequence() {
  const invalidate = useThree((s) => s.invalidate);
  const setSimPhase = useAppStore((s) => s.setSimPhase);
  const t = useRef(0);
  const lastPhase = useRef(0);
  const doorCued = useRef(false);
  const group = useRef<THREE.Group>(null);

  const mats = useMemo(() => ({
    green: new THREE.MeshStandardMaterial({ color: '#7cf2b4', emissive: '#20c878', emissiveIntensity: 1.4, roughness: 0.3 }),
    disc: new THREE.MeshStandardMaterial({ color: '#10221b', roughness: 0.4 }),
  }), []);
  useEffect(() => () => {
    mats.green.dispose();
    mats.disc.dispose();
  }, [mats]);

  /* Badge ring + arcs + descent arrow + controller bars merged into one green mesh. */
  const geos = useMemo(() => {
    const green: THREE.BufferGeometry[] = [
      placed(new THREE.RingGeometry(0.24, 0.3, 32), [0, 0, 0]),
      placed(new THREE.RingGeometry(0.14, 0.17, 24, 1, 0.2, 1.1), [0, 0, 0.01], [0, 0, Math.PI / 4]),
      placed(new THREE.RingGeometry(0.14, 0.17, 24, 1, 0.2, 1.1), [0, 0, 0.01], [0, 0, Math.PI]),
      // downward arrow (rescue descent)
      placed(new THREE.ConeGeometry(0.07, 0.14, 3), [0, -0.02, 0.015], [0, 0, Math.PI]),
    ];
    for (let i = 0; i < 3; i++) {
      green.push(placed(new THREE.BoxGeometry(0.035, 0.16, 0.03), [0.64 + i * 0.06, -0.82, -0.6]));
    }
    return {
      greenGeo: mergeDisposed(green),
      discGeo: placed(new THREE.CircleGeometry(0.22, 28), [0, 0, -0.005]),
    };
  }, []);
  useEffect(() => () => {
    geos.greenGeo.dispose();
    geos.discGeo.dispose();
  }, [geos]);

  useFrame((_, delta) => {
    t.current += Math.min(delta, 0.05);
    const p = (t.current % 6) / 6;
    const phase = Math.round(p * 20) / 20;
    if (phase !== lastPhase.current) {
      lastPhase.current = phase;
      setSimPhase(phase);
    }
    // rescue complete: doors open at nearest floor (once per loop)
    if (p >= 0.8 && !doorCued.current) {
      doorCued.current = true;
      const st = useAppStore.getState();
      if (!st.doorOpen) st.setDoorOpen(true);
    }
    if (p < 0.1) doorCued.current = false;
    mats.green.emissiveIntensity = 1.1 + Math.sin(t.current * 7) * 0.8;
    if (group.current) {
      group.current.position.y = 1.85 + Math.sin(t.current * 0.9) * 0.04;
      group.current.rotation.y = Math.sin(t.current * 0.8) * 0.06;
    }
    invalidate();
  });

  return (
    <group ref={group} position={[0, 1.85, 1.65]}>
      <mesh geometry={geos.greenGeo} material={mats.green} />
      <mesh geometry={geos.discGeo} material={mats.disc} />
    </group>
  );
}
