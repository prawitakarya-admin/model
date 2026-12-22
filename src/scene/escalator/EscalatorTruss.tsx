import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getPbrMaterial } from '../materials/pbrLibrary';
import type { EscalatorLayout } from './escalatorMath';

function Strut({
  from,
  to,
  radius = 0.028,
  material,
}: {
  from: [number, number, number];
  to: [number, number, number];
  radius?: number;
  material: THREE.Material;
}) {
  const mid: [number, number, number] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
  const dir = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const len = dir.length();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return (
    <mesh position={mid} quaternion={quat} material={material} castShadow>
      <cylinderGeometry args={[radius, radius, len, 6]} />
    </mesh>
  );
}

export function EscalatorTruss({ layout, xrayMode }: { layout: EscalatorLayout; xrayMode: boolean }) {
  const sprocketRef = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const mats = useMemo(
    () => ({
      steel: new THREE.MeshStandardMaterial({ color: '#555c62', metalness: 0.76, roughness: 0.42 }),
      dark: getPbrMaterial('dark'),
      yellow: getPbrMaterial('yellow'),
      red: new THREE.MeshStandardMaterial({ color: '#b91a22', metalness: 0.35, roughness: 0.38 }),
      mirror: getPbrMaterial('mirror'),
    }),
    [],
  );

  const isWalk = layout.isHorizontalWalk;
  const topY = layout.baseDeckY + layout.riseM - 0.12;
  const bottomDrop = isWalk ? 0.55 : 1.02;
  const bottomYLower = Math.max(-1.05, layout.baseDeckY - 0.12 - bottomDrop);
  const bottomYTop = layout.baseDeckY + layout.riseM - 0.12 - bottomDrop;
  const zLower = layout.lowerLandingZ - 0.2;
  const zUpper = layout.upperLandingZ + 0.2;
  const zBottomIncline = layout.inclineBottomZ;
  const zTopIncline = layout.inclineTopZ;
  const trussX = Math.max(0.26, layout.outerWidthM / 2 - 0.14);

  const topChord = useMemo(
    () => [
      { y1: layout.baseDeckY - 0.12, y2: layout.baseDeckY - 0.12, z1: zLower, z2: zBottomIncline },
      { y1: layout.baseDeckY - 0.12, y2: topY, z1: zBottomIncline, z2: zTopIncline },
      { y1: topY, y2: topY, z1: zTopIncline, z2: zUpper },
    ],
    [layout, zLower, zUpper, zBottomIncline, zTopIncline, topY],
  );
  const bottomChord = useMemo(
    () => [
      { y1: bottomYLower, y2: bottomYLower, z1: zLower, z2: zBottomIncline },
      { y1: bottomYLower, y2: bottomYTop, z1: zBottomIncline, z2: zTopIncline },
      { y1: bottomYTop, y2: bottomYTop, z1: zTopIncline, z2: zUpper },
    ],
    [zLower, zUpper, zBottomIncline, zTopIncline, bottomYLower, bottomYTop],
  );

  useFrame((_, delta) => {
    if (!xrayMode || !layout.config.running) return;
    if (sprocketRef.current) {
      sprocketRef.current.rotation.x -= Math.min(delta, 0.05) * 3.8 * (isWalk ? 0.65 : 1);
      invalidate();
    }
  });

  if (!xrayMode) {
    // subtle closed cladding-side support legs only
    return (
      <group>
        {[-1, 1].map((side) => (
          <group key={`legs-${side}`} position={[side * trussX, 0, 0]}>
            {[zLower - 0.4, zUpper + 0.4].map((z, i) => (
              <mesh key={`leg-${i}`} position={[0, 0.09, z]} material={mats.dark}>
                <boxGeometry args={[0.12, 0.18, 0.5]} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    );
  }

  const driveY = layout.baseDeckY + layout.riseM - 0.52;
  const driveZ = zTopIncline - 0.42;

  return (
    <group>
      {[-1, 1].map((side) => {
        const x = side * trussX;
        return (
          <group key={`truss-${side}`}>
            {topChord.map((s, i) => (
              <Strut key={`top-${i}`} from={[x, s.y1, s.z1]} to={[x, s.y2, s.z2]} radius={0.052} material={mats.mirror} />
            ))}
            {bottomChord.map((s, i) => (
              <Strut key={`bot-${i}`} from={[x, s.y1, s.z1]} to={[x, s.y2, s.z2]} radius={0.055} material={mats.steel} />
            ))}
            {/* vertical posts + diagonals */}
            {[
              [zLower, bottomYLower, layout.baseDeckY - 0.12],
              [zBottomIncline, bottomYLower, layout.baseDeckY - 0.12],
              [(zBottomIncline + zTopIncline) / 2, (bottomYLower + bottomYTop) / 2, (layout.baseDeckY - 0.12 + topY) / 2],
              [zTopIncline, bottomYTop, topY],
              [zUpper, bottomYTop, topY],
            ].map(([z, by, ty], i) => (
              <Strut key={`vert-${i}`} from={[x, by, z]} to={[x, ty, z]} radius={0.035} material={mats.steel} />
            ))}
            {[
              [[x, bottomYLower, zLower], [x, layout.baseDeckY - 0.12, zBottomIncline]],
              [[x, bottomYLower, zBottomIncline], [x, layout.baseDeckY - 0.12, (zBottomIncline + zTopIncline) / 2]],
              [[x, (bottomYLower + bottomYTop) / 2, (zBottomIncline + zTopIncline) / 2], [x, topY, zTopIncline]],
              [[x, bottomYTop, zUpper], [x, topY, zTopIncline]],
            ].map(([a, b], i) => (
              <Strut key={`diag-${i}`} from={a as [number, number, number]} to={b as [number, number, number]} radius={0.028} material={mats.steel} />
            ))}
          </group>
        );
      })}

      {/* cross braces across width */}
      {[zLower + 0.4, zBottomIncline, zTopIncline, zUpper - 0.4].map((z, i) => {
        const y = z > zTopIncline ? topY - 0.24 : z < zBottomIncline ? layout.baseDeckY - 0.45 : (layout.baseDeckY + topY) / 2 - 0.2;
        return <Strut key={`cross-${i}`} from={[-trussX, y, z]} to={[trussX, y, z]} radius={0.036} material={mats.steel} />;
      })}

      {/* drive machine sprocket + axle + main shaft safety brake */}
      <group ref={sprocketRef} position={[0, driveY, driveZ]}>
        <mesh rotation={[0, 0, Math.PI / 2]} material={mats.steel}>
          <cylinderGeometry args={[0.045, 0.045, layout.widthM + 0.42, 12]} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={`sprocket-${s}`} position={[s * (layout.widthM / 2 + 0.12), 0, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} material={mats.dark}>
              <cylinderGeometry args={[0.25, 0.25, 0.08, 20]} />
            </mesh>
            {Array.from({ length: 12 }).map((_, ti) => {
              const a = (ti / 12) * Math.PI * 2;
              return (
                <mesh key={`tooth-${ti}`} position={[0, Math.cos(a) * 0.275, Math.sin(a) * 0.275]} rotation={[a, 0, 0]} material={mats.mirror}>
                  <boxGeometry args={[0.075, 0.055, 0.045]} />
                </mesh>
              );
            })}
          </group>
        ))}
        {/* brake drum + caliper */}
        <mesh rotation={[0, 0, Math.PI / 2]} material={mats.mirror}>
          <cylinderGeometry args={[0.29, 0.29, 0.2, 24]} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]} material={mats.red}>
          <torusGeometry args={[0.3, 0.045, 8, 24]} />
        </mesh>
        {[0, 1].map((i) => (
          <mesh key={`caliper-${i}`} position={[i === 0 ? -0.16 : 0.16, 0.33, 0]} material={mats.red}>
            <boxGeometry args={[0.16, 0.16, 0.26]} />
          </mesh>
        ))}
        <mesh position={[0, 0.44, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.yellow}>
          <cylinderGeometry args={[0.05, 0.05, 0.22, 16]} />
        </mesh>
      </group>

      {/* tension carriage at lower end */}
      <group position={[0, bottomYLower + 0.08, zLower + 0.35]}>
        <mesh material={mats.steel}>
          <boxGeometry args={[layout.widthM + 0.1, 0.12, 0.32]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={`spring-${s}`} position={[s * (layout.widthM / 2 - 0.1), 0, 0.28]} rotation={[0, 0, Math.PI / 2]} material={mats.yellow}>
            <cylinderGeometry args={[0.09, 0.09, 0.22, 14]} />
          </mesh>
        ))}
      </group>

      {/* machine brake junction box / emergency stop at top */}
      <mesh position={[0, topY - 0.1, zTopIncline - 0.12]} material={mats.yellow}>
        <boxGeometry args={[0.34, 0.2, 0.28]} />
      </mesh>
      <mesh position={[0, topY - 0.1, zTopIncline + 0.03]} material={mats.red}>
        <cylinderGeometry args={[0.055, 0.055, 0.04, 18]} />
      </mesh>
    </group>
  );
}
