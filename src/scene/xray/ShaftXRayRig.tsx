import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { getCapacitySpec } from '../../data/catalog';
import { getPbrMaterial } from '../materials/pbrLibrary';
import {
  CounterweightBody,
  Governor,
  GuideRails,
  MachineTop,
  PitBuffers,
  RopeBundle,
} from './MechAssemblies';

export function ShaftXRayRig({ visible }: { visible: boolean }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const activeModel = useAppStore((s) => s.activeModel);
  const productCategory = useAppStore((s) => s.productCategory);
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
  const mra = activeModel === 'M670' || activeModel === 'A100';

  const mats = useMemo(() => {
    const steel = new THREE.MeshStandardMaterial({ color: '#6c7278', metalness: 0.8, roughness: 0.35 });
    return {
      steel,
      dark: getPbrMaterial('dark'),
      yellow: getPbrMaterial('yellow'),
      green: new THREE.MeshStandardMaterial({ color: '#5ff0a8', emissive: '#24c776', emissiveIntensity: mechMotion ? 1.4 : 0.2, roughness: 0.3 }),
      amber: new THREE.MeshStandardMaterial({ color: '#ffbd4a', emissive: '#ff9e1a', emissiveIntensity: 0.6, roughness: 0.3 }),
      red: new THREE.MeshStandardMaterial({ color: '#e5544b', emissive: '#a02018', emissiveIntensity: 0.5, roughness: 0.35 }),
    };
  }, [mechMotion]);

  const cwRef = useRef<THREE.Group>(null);
  const runnerRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.MeshStandardMaterial>(mats.green);
  const time = useRef(0);

  useFrame((_, delta) => {
    if (!visible) return;
    const active = mechMotion || simMode !== 'idle';
    if (!active) return;
    const dt = Math.min(delta, 0.05);
    time.current += dt;
    const t = time.current;
    const amplitude = simMode === 'seismic' ? 0.22 : 0.42;
    const speed = simMode === 'ard' ? 0.9 : 1.35;
    if (cwRef.current) {
      cwRef.current.position.y = 1.55 + Math.sin(t * speed) * amplitude;
    }
    if (runnerRef.current) {
      runnerRef.current.rotation.z += dt * (simMode === 'ard' ? 5.5 : 9.5);
      runnerRef.current.position.y = 3.16 + Math.sin(t * speed + 1.2) * 0.035;
    }
    if (pulseRef.current) {
      pulseRef.current.emissiveIntensity = 1.15 + Math.sin(t * 4.4) * 0.75;
    }
    if (mats.amber) {
      mats.amber.emissiveIntensity = 0.7 + Math.sin(t * (simMode === 'seismic' ? 8 : 5)) * 0.5;
    }
    invalidate();
  });

  if (!visible) return null;

  const cwTopY = 2.55;
  const motionActive = mechMotion || simMode !== 'idle';

  return (
    <group>
      <GuideRails halfW={halfW} halfD={halfD} />
      <MachineTop mra={mra} />
      <Governor />
      <PitBuffers halfW={halfW} />

      {/* counterweight */}
      <group ref={cwRef} position={[0, 1.55, cwZ]}>
        <CounterweightBody />
      </group>

      {/* ropes from machine sheave to car top and counterweight */}
      <RopeBundle count={5} from={[0, 3.12, 0]} to={[0, 2.46, 0]} z={0.35} spread={0.36} />
      <RopeBundle count={5} from={[0, 3.12, 0]} to={[0, cwTopY + 0.55, 0]} z={cwZ} spread={0.22} />
      {/* compensation rope below counterweight */}
      <RopeBundle count={2} from={[0, 0.85, 0]} to={[0, 0.22, 0]} z={cwZ} spread={0.16} />

      {/* rotating sheave highlight / rope travel marker */}
      <group ref={runnerRef} position={[0, 3.16, 0.28]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={`spoke-${i}`} rotation={[0, 0, (i * Math.PI) / 2]} material={mats.yellow}>
            <boxGeometry args={[0.36, 0.028, 0.024]} />
          </mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.dark}>
          <torusGeometry args={[0.19, 0.024, 8, 24]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.yellow}>
          <torusGeometry args={[0.225, 0.012, 8, 24]} />
        </mesh>
      </group>

      {/* green regenerative power pulse strips along guide rails and controller */}
      <group>
        {[-halfW - 0.05, halfW + 0.05].map((x, i) => (
          <mesh key={`reg-${i}`} position={[x, 2.05, 0.095]} material={pulseRef.current}>
            <boxGeometry args={[0.022, 1.55, 0.018]} />
          </mesh>
        ))}
        <mesh position={[1.05, mra ? 4.2 : 3.0, -0.55]} material={pulseRef.current}>
          <boxGeometry args={[0.06, 0.06, 0.02]} />
        </mesh>
      </group>

      {/* ARD / seismic beacon bars near top */}
      {motionActive ? (
        <group>
          <mesh position={[-halfW - 0.12, 3.25, 0.35]} material={simMode === 'seismic' ? mats.amber : mats.green}>
            <sphereGeometry args={[0.055, 14, 10]} />
          </mesh>
          <mesh position={[halfW + 0.12, 3.25, 0.35]} material={simMode === 'seismic' ? mats.amber : mats.green}>
            <sphereGeometry args={[0.055, 14, 10]} />
          </mesh>
        </group>
      ) : null}

      {/* seismic sensor module on rear wall */}
      <group position={[0, 2.15, cwZ - 0.18]}>
        <mesh material={mats.dark}>
          <boxGeometry args={[0.22, 0.16, 0.07]} />
        </mesh>
        <mesh position={[0, 0, 0.038]} material={simMode === 'seismic' ? mats.amber : mats.green}>
          <boxGeometry args={[0.14, 0.04, 0.01]} />
        </mesh>
      </group>

      {/* x-ray boundary frame hint */}
      {xrayMode ? (
        <group>
          {[-1, 1].map((sx) => [-1, 1].map((sz) => (
            <mesh key={`frame-v-${sx}-${sz}`} position={[sx * (halfW + 0.14), 1.9, sz * (halfD + 0.12)]} material={mats.steel}>
              <boxGeometry args={[0.028, 3.9, 0.028]} />
            </mesh>
          )))}
          <mesh position={[0, 3.86, 0]} material={mats.steel}>
            <boxGeometry args={[(halfW + 0.14) * 2, 0.03, (halfD + 0.12) * 2]} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}
