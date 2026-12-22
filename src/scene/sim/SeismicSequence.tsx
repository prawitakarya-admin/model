import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';

export function SeismicSequence() {
  const invalidate = useThree((s) => s.invalidate);
  const setSimPhase = useAppStore((s) => s.setSimPhase);
  const t = useRef(0);
  const lastPhase = useRef(0);
  const sensor = useRef<THREE.Group>(null);
  const mat = useRef(new THREE.MeshStandardMaterial({ color: '#ffbd4a', emissive: '#ff9a1a', emissiveIntensity: 1.4, roughness: 0.32 }));
  const red = useRef(new THREE.MeshStandardMaterial({ color: '#ff695b', emissive: '#c42b1e', emissiveIntensity: 0.8, roughness: 0.35 }));

  useFrame((_, delta) => {
    t.current += Math.min(delta, 0.05);
    const p = (t.current % 5) / 5;
    const phase = Math.round(p * 20) / 20;
    if (phase !== lastPhase.current) {
      lastPhase.current = phase;
      setSimPhase(phase);
    }
    const sway = Math.sin(t.current * 10.5) * 0.055 * Math.exp(-Math.max(0, (t.current % 5) - 1.5) * 0.45);
    if (sensor.current) {
      sensor.current.rotation.z = sway;
      sensor.current.position.x = sway * 1.4;
    }
    if (mat.current) mat.current.emissiveIntensity = 1.05 + Math.abs(Math.sin(t.current * 9)) * 1.1;
    if (red.current) red.current.emissiveIntensity = 0.6 + Math.abs(Math.sin(t.current * 6)) * 0.7;
    invalidate();
  });

  return (
    <group>
      <group ref={sensor} position={[0, 2.15, -1.12]}>
        <mesh material={red.current}>
          <boxGeometry args={[0.26, 0.18, 0.08]} />
        </mesh>
        <mesh position={[0, 0.02, 0.05]} rotation={[Math.PI / 2, 0, 0]} material={mat.current}>
          <cylinderGeometry args={[0.055, 0.055, 0.03, 20]} />
        </mesh>
        <mesh position={[0, -0.1, 0.045]} material={mat.current}>
          <boxGeometry args={[0.15, 0.02, 0.012]} />
        </mesh>
      </group>
      {/* sway bars near guide rails */}
      {[-1, 1].map((s) => (
        <group key={`sway-${s}`} position={[s * 1.45, 2.2, 0.4]}>
          <mesh material={red.current}>
            <boxGeometry args={[0.04, 0.68, 0.04]} />
          </mesh>
          <mesh position={[s * 0.08, 0.34, 0]} material={mat.current}>
            <sphereGeometry args={[0.06, 14, 10]} />
          </mesh>
        </group>
      ))}
      {/* warning chevrons */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 2.55 + i * 0.12, 1.22]} rotation={[0, 0, Math.PI / 4]} material={mat.current}>
          <boxGeometry args={[0.16, 0.04, 0.02]} />
        </mesh>
      ))}
    </group>
  );
}
