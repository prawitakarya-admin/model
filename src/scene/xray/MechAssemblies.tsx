import { useMemo } from 'react';
import * as THREE from 'three';
import { getPbrMaterial } from '../materials/pbrLibrary';
import {
  CarBalustradeAsset,
  OverspeedGovernorAsset,
  PmTractionMrlAsset,
  PmTractionMraAsset,
} from '../assets/AssetLoader';
import type { MechSource } from '../../types/sjec';

export function getMechSource(): MechSource {
  return 'sculta-glb';
}

export function GuideRails({ halfW, halfD }: { halfW: number; halfD: number }) {
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: '#6e747a', metalness: 0.82, roughness: 0.34 }), []);
  const dark = getPbrMaterial('dark');
  const rails: Array<{ x: number; z: number }> = [
    { x: -halfW - 0.05, z: 0 },
    { x: halfW + 0.05, z: 0 },
    { x: -0.38, z: -0.9 },
    { x: 0.38, z: -0.9 },
  ];
  return (
    <group>
      {rails.map((r, i) => (
        <group key={`rail-${i}`} position={[r.x, 0, r.z]}>
          <mesh position={[0, 1.92, 0]} material={steel}>
            <boxGeometry args={[0.055, 3.86, 0.14]} />
          </mesh>
          <mesh position={[i < 2 ? (r.x < 0 ? 0.045 : -0.045) : 0, 1.92, 0]} material={steel}>
            <boxGeometry args={[0.09, 3.86, 0.025]} />
          </mesh>
          {[0.18, 1.02, 1.86, 2.7, 3.54].map((y) => (
            <mesh key={`br-${y}`} position={[0, y, i < 2 ? 0.09 : 0]} material={dark}>
              <boxGeometry args={[0.12, 0.025, 0.07]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

export function CounterweightBody() {
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: '#555b61', metalness: 0.75, roughness: 0.42 }), []);
  const dark = getPbrMaterial('dark');
  const yellow = getPbrMaterial('yellow');
  const plates = useMemo(() => Array.from({ length: 10 }, (_, i) => i), []);
  return (
    <group>
      {/* frame */}
      {[-0.34, 0.34].map((x) => (
        <mesh key={`cw-side-${x}`} position={[x, 0, 0]} material={dark}>
          <boxGeometry args={[0.035, 1.64, 0.16]} />
        </mesh>
      ))}
      <mesh position={[0, 0.8, 0]} material={dark}>
        <boxGeometry args={[0.72, 0.04, 0.16]} />
      </mesh>
      <mesh position={[0, -0.8, 0]} material={dark}>
        <boxGeometry args={[0.72, 0.05, 0.17]} />
      </mesh>
      {plates.map((i) => {
        const y = -0.58 + i * 0.128;
        return (
          <mesh key={`cw-plate-${i}`} position={[0, y, 0]} material={steel}>
            <boxGeometry args={[0.62, 0.105, 0.13]} />
          </mesh>
        );
      })}
      {/* filling bars */}
      {[-0.24, 0, 0.24].map((x) => (
        <mesh key={`cw-bar-${x}`} position={[x, 0.02, 0.068]} material={yellow}>
          <boxGeometry args={[0.022, 1.5, 0.012]} />
        </mesh>
      ))}
      {/* top rope clevis */}
      <mesh position={[0, 0.96, 0]} material={yellow}>
        <boxGeometry args={[0.5, 0.12, 0.14]} />
      </mesh>
      <mesh position={[0, 1.08, 0]} material={steel}>
        <cylinderGeometry args={[0.055, 0.055, 0.12, 14]} />
      </mesh>
    </group>
  );
}

export function PitBuffers({ halfW }: { halfW: number }) {
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: '#6c7176', metalness: 0.6, roughness: 0.48 }), []);
  const yellow = getPbrMaterial('yellow');
  const dark = getPbrMaterial('dark');
  const springs = useMemo(() => Array.from({ length: 5 }, (_, i) => i), []);
  return (
    <group>
      {[-halfW * 0.36, halfW * 0.36].map((x, idx) => (
        <group key={`buf-${idx}`} position={[x, 0.05, 0]}>
          <mesh material={dark}>
            <cylinderGeometry args={[0.16, 0.19, 0.05, 18]} />
          </mesh>
          {springs.map((i) => (
            <mesh key={`spring-${i}`} position={[0, 0.08 + i * 0.048, 0]} rotation={[0, 0, 0.12]} material={yellow}>
              <torusGeometry args={[0.1, 0.013, 6, 18]} />
            </mesh>
          ))}
          <mesh position={[0, 0.32, 0]} material={yellow}>
            <cylinderGeometry args={[0.13, 0.14, 0.1, 18]} />
          </mesh>
          <mesh position={[0, 0.39, 0]} material={dark}>
            <cylinderGeometry args={[0.17, 0.17, 0.025, 18]} />
          </mesh>
        </group>
      ))}
      {/* counterweight buffer */}
      <group position={[0, 0.05, -0.9]}>
        <mesh material={dark}>
          <cylinderGeometry args={[0.17, 0.2, 0.05, 18]} />
        </mesh>
        {springs.map((i) => (
          <mesh key={`cw-spring-${i}`} position={[0, 0.085 + i * 0.05, 0]} material={steel}>
            <torusGeometry args={[0.11, 0.014, 6, 18]} />
          </mesh>
        ))}
        <mesh position={[0, 0.39, 0]} material={yellow}>
          <cylinderGeometry args={[0.13, 0.15, 0.12, 18]} />
        </mesh>
      </group>
    </group>
  );
}

export function MachineTop({ mra }: { mra: boolean }) {
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: '#656b70', metalness: 0.78, roughness: 0.36 }), []);
  const dark = getPbrMaterial('dark');
  const yellow = getPbrMaterial('yellow');
  return (
    <group>
      {mra ? (
        <group>
          {/* overhead mini machine room slab + bedplate */}
          <mesh position={[0, 3.68, 0]} material={steel} castShadow>
            <boxGeometry args={[3.1, 0.16, 2.7]} />
          </mesh>
          <mesh position={[0, 3.76, 0]} material={dark}>
            <boxGeometry args={[2.5, 0.03, 2.2]} />
          </mesh>
          {[-1.35, 1.35].map((x) => (
            <mesh key={`mr-col-${x}`} position={[x, 3.82, -1.15]} material={dark}>
              <boxGeometry args={[0.1, 1.0, 0.1]} />
            </mesh>
          ))}
          <group position={[0, 3.98, -0.08]} scale={0.82}>
            <PmTractionMraAsset />
          </group>
          {/* E-COM control cabinet in machine room */}
          <group position={[1.0, 4.05, -0.82]}>
            <mesh material={dark} castShadow>
              <boxGeometry args={[0.62, 1.15, 0.42]} />
            </mesh>
            <mesh position={[-0.315, 0.05, 0]} material={steel}>
              <boxGeometry args={[0.02, 1.02, 0.32]} />
            </mesh>
            {[-0.36, -0.18, 0, 0.18, 0.36].map((y) => (
              <mesh key={`vent-${y}`} position={[-0.33, y, 0]} material={dark}>
                <boxGeometry args={[0.012, 0.025, 0.22]} />
              </mesh>
            ))}
            <mesh position={[-0.33, 0.4, 0.09]} material={getPbrMaterial('led')}>
              <boxGeometry args={[0.01, 0.06, 0.06]} />
            </mesh>
            <mesh position={[-0.33, 0.29, 0.1]} material={getPbrMaterial('red')}>
              <boxGeometry args={[0.012, 0.04, 0.04]} />
            </mesh>
          </group>
          {/* service platform rail */}
          <mesh position={[0, 3.95, -1.3]} material={yellow}>
            <boxGeometry args={[2.6, 0.045, 0.045]} />
          </mesh>
          {[-1.3, 0, 1.3].map((x) => (
            <mesh key={`guard-${x}`} position={[x, 3.82, -1.3]} material={steel}>
              <boxGeometry args={[0.04, 0.42, 0.04]} />
            </mesh>
          ))}
        </group>
      ) : (
        <group>
          {/* MRL compact machine tucked at top of hoistway */}
          <mesh position={[0, 2.78, 0]} material={steel}>
            <boxGeometry args={[2.1, 0.09, 0.86]} />
          </mesh>
          <group position={[0, 2.9, 0.02]} scale={0.8}>
            <PmTractionMrlAsset />
          </group>
          <mesh position={[0.86, 3.08, -0.76]} material={dark}>
            <boxGeometry args={[0.46, 0.52, 0.28]} />
          </mesh>
          <mesh position={[0.86, 3.08, -0.62]} material={getPbrMaterial('led')}>
            <boxGeometry args={[0.12, 0.025, 0.01]} />
          </mesh>
        </group>
      )}
      {/* car top frame beam */}
      <mesh position={[0, 2.38, 0]} material={steel}>
        <boxGeometry args={[2.25, 0.12, 1.55]} />
      </mesh>
      <mesh position={[0, 2.47, 0.1]} material={yellow}>
        <boxGeometry args={[1.9, 0.055, 0.12]} />
      </mesh>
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

export function RopeBundle({
  count = 5,
  from,
  to,
  spread = 0.16,
  z = 0,
}: {
  count?: number;
  from: [number, number, number];
  to: [number, number, number];
  spread?: number;
  z?: number;
}) {
  const { pos, height, midY } = useMemo(() => {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const dz = to[2] - from[2];
    const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
    return {
      pos: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, z],
      height: length,
      midY: (from[1] + to[1]) / 2,
    };
  }, [from, to, z]);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#30363b', metalness: 0.85, roughness: 0.3 }), []);
  return (
    <group>
      {Array.from({ length: count }).map((_, i) => {
        const ox = (i - (count - 1) / 2) * (spread / Math.max(1, count - 1));
        return (
          <mesh key={`rope-${i}`} position={[pos[0] + ox, midY, z]} material={mat}>
            <cylinderGeometry args={[0.007, 0.007, height, 6]} />
          </mesh>
        );
      })}
    </group>
  );
}
