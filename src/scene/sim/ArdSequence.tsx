import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';

export function ArdSequence() {
  const invalidate = useThree((s) => s.invalidate);
  const setSimPhase = useAppStore((s) => s.setSimPhase);
  const t = useRef(0);
  const lastPhase = useRef(0);
  const group = useRef<THREE.Group>(null);
  const mat = useRef(new THREE.MeshStandardMaterial({ color: '#7cf2b4', emissive: '#20c878', emissiveIntensity: 1.4, roughness: 0.3 }));

  useFrame((_, delta) => {
    t.current += Math.min(delta, 0.05);
    const p = (t.current % 6) / 6;
    const phase = Math.round(p * 20) / 20;
    if (phase !== lastPhase.current) {
      lastPhase.current = phase;
      setSimPhase(phase);
    }
    if (mat.current) mat.current.emissiveIntensity = 1.1 + Math.sin(t.current * 7) * 0.8;
    if (group.current) {
      group.current.position.y = 1.85 + Math.sin(t.current * 0.9) * 0.04;
      group.current.rotation.y = Math.sin(t.current * 0.8) * 0.06;
    }
    invalidate();
  });

  return (
    <group ref={group} position={[0, 1.85, 1.65]}>
      <mesh material={mat.current}>
        <ringGeometry args={[0.24, 0.3, 32]} />
      </mesh>
      <mesh position={[0, 0, 0.01]} rotation={[0, 0, Math.PI / 4]} material={mat.current}>
        <ringGeometry args={[0.14, 0.17, 24, 1, 0.2, 1.1]} />
      </mesh>
      <mesh position={[0, 0, 0.01]} rotation={[0, 0, Math.PI]} material={mat.current}>
        <ringGeometry args={[0.14, 0.17, 24, 1, 0.2, 1.1]} />
      </mesh>
      <mesh position={[0, 0, -0.005]} material={new THREE.MeshStandardMaterial({ color: '#10221b', roughness: 0.4 })}>
        <circleGeometry args={[0.22, 28]} />
      </mesh>
      {/* downward arrow marker */}
      <mesh position={[0, -0.02, 0.015]} material={mat.current}>
        <coneGeometry args={[0.07, 0.14, 3]} />
      </mesh>
      {/* green indicator bars on the controller side */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0.64 + i * 0.06, -0.82, -0.6]} material={mat.current}>
          <boxGeometry args={[0.035, 0.16, 0.03]} />
        </mesh>
      ))}
    </group>
  );
}
