import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getPbrMaterial } from '../materials/pbrLibrary';
import { boxGeo, mergeBoxes, mergeGeometriesList } from '../utils/batch';
import type { EscalatorLayout } from './escalatorMath';

const tempObj = new THREE.Object3D();
const UP = new THREE.Vector3(0, 1, 0);

/** Oriented cylinder strut baked into a geometry (for merging). */
function strutGeo(from: [number, number, number], to: [number, number, number], radius: number): THREE.BufferGeometry {
  const dir = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const len = Math.max(0.001, dir.length());
  const g = new THREE.CylinderGeometry(radius, radius, len, 6);
  tempObj.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  tempObj.quaternion.setFromUnitVectors(UP, dir.normalize());
  tempObj.scale.set(1, 1, 1);
  tempObj.updateMatrix();
  return g.applyMatrix4(tempObj.matrix);
}

function cylGeo(
  radius: number,
  height: number,
  segments: number,
  pos: [number, number, number],
  rot?: [number, number, number],
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(radius, radius, height, segments);
  tempObj.position.set(pos[0], pos[1], pos[2]);
  tempObj.rotation.set(rot?.[0] ?? 0, rot?.[1] ?? 0, rot?.[2] ?? 0);
  tempObj.quaternion.setFromEuler(tempObj.rotation);
  tempObj.scale.set(1, 1, 1);
  tempObj.updateMatrix();
  return g.applyMatrix4(tempObj.matrix);
}

function mergeOrNull(list: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (list.length === 0) return null;
  const merged = mergeGeometriesList(list);
  list.forEach((g) => g.dispose());
  return merged;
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

  useEffect(
    () => () => {
      mats.steel.dispose();
      mats.red.dispose();
    },
    [mats],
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
  const driveY = layout.baseDeckY + layout.riseM - 0.52;
  const driveZ = zTopIncline - 0.42;

  // Closed-mode support legs: 4 boxes -> 1 merged mesh.
  const legsGeo = useMemo(
    () =>
      mergeBoxes(
        [-1, 1].flatMap((side) =>
          [zLower - 0.4, zUpper + 0.4].map((z) => ({
            size: [0.12, 0.18, 0.5] as [number, number, number],
            pos: [side * trussX, 0.09, z] as [number, number, number],
          })),
        ),
      ),
    [trussX, zLower, zUpper],
  );

  // X-ray truss + drive: everything static merged per material; only the rotating
  // shaft/sprockets/drum stay as separate meshes inside the animated group.
  const built = useMemo(() => {
    const mirror: THREE.BufferGeometry[] = [];
    const steel: THREE.BufferGeometry[] = [];
    const red: THREE.BufferGeometry[] = [];
    const yellow: THREE.BufferGeometry[] = [];

    for (const side of [-1, 1]) {
      const x = side * trussX;
      // top chords (mirror)
      mirror.push(strutGeo([x, layout.baseDeckY - 0.12, zLower], [x, layout.baseDeckY - 0.12, zBottomIncline], 0.052));
      mirror.push(strutGeo([x, layout.baseDeckY - 0.12, zBottomIncline], [x, topY, zTopIncline], 0.052));
      mirror.push(strutGeo([x, topY, zTopIncline], [x, topY, zUpper], 0.052));
      // bottom chords (steel)
      steel.push(strutGeo([x, bottomYLower, zLower], [x, bottomYLower, zBottomIncline], 0.055));
      steel.push(strutGeo([x, bottomYLower, zBottomIncline], [x, bottomYTop, zTopIncline], 0.055));
      steel.push(strutGeo([x, bottomYTop, zTopIncline], [x, bottomYTop, zUpper], 0.055));
      // vertical posts
      const verts: Array<[number, number, number]> = [
        [zLower, bottomYLower, layout.baseDeckY - 0.12],
        [zBottomIncline, bottomYLower, layout.baseDeckY - 0.12],
        [(zBottomIncline + zTopIncline) / 2, (bottomYLower + bottomYTop) / 2, (layout.baseDeckY - 0.12 + topY) / 2],
        [zTopIncline, bottomYTop, topY],
        [zUpper, bottomYTop, topY],
      ];
      for (const [z, by, ty] of verts) steel.push(strutGeo([x, by, z], [x, ty, z], 0.035));
      // diagonals
      const diags: Array<[[number, number, number], [number, number, number]]> = [
        [[x, bottomYLower, zLower], [x, layout.baseDeckY - 0.12, zBottomIncline]],
        [[x, bottomYLower, zBottomIncline], [x, layout.baseDeckY - 0.12, (zBottomIncline + zTopIncline) / 2]],
        [[x, (bottomYLower + bottomYTop) / 2, (zBottomIncline + zTopIncline) / 2], [x, topY, zTopIncline]],
        [[x, bottomYTop, zUpper], [x, topY, zTopIncline]],
      ];
      for (const [a, b] of diags) steel.push(strutGeo(a, b, 0.028));
    }

    // cross braces across width
    for (const z of [zLower + 0.4, zBottomIncline, zTopIncline, zUpper - 0.4]) {
      const y = z > zTopIncline ? topY - 0.24 : z < zBottomIncline ? layout.baseDeckY - 0.45 : (layout.baseDeckY + topY) / 2 - 0.2;
      steel.push(strutGeo([-trussX, y, z], [trussX, y, z], 0.036));
    }

    // tension carriage at lower end (static steel box + yellow springs)
    steel.push(boxGeo([layout.widthM + 0.1, 0.12, 0.32], [0, bottomYLower + 0.08, zLower + 0.35]));
    for (const s of [-1, 1]) {
      yellow.push(cylGeo(0.09, 0.22, 14, [s * (layout.widthM / 2 - 0.1), bottomYLower + 0.08, zLower + 0.63], [0, 0, Math.PI / 2]));
    }

    // static brake hardware: caliper must NOT rotate with the shaft.
    // Torus ring axis aligned with the X-axis brake drum (rotate Y, not Z).
    const torus = new THREE.TorusGeometry(0.3, 0.045, 8, 24);
    tempObj.position.set(0, driveY, driveZ);
    tempObj.rotation.set(0, Math.PI / 2, 0);
    tempObj.scale.set(1, 1, 1);
    tempObj.updateMatrix();
    red.push(torus.applyMatrix4(tempObj.matrix));
    red.push(boxGeo([0.16, 0.16, 0.26], [-0.16, driveY + 0.33, driveZ]));
    red.push(boxGeo([0.16, 0.16, 0.26], [0.16, driveY + 0.33, driveZ]));
    // machine brake junction box / emergency stop at top
    yellow.push(boxGeo([0.34, 0.2, 0.28], [0, topY - 0.1, zTopIncline - 0.12]));
    red.push(cylGeo(0.055, 0.04, 18, [0, topY - 0.1, zTopIncline + 0.03]));
    // drive snubber cylinder
    yellow.push(cylGeo(0.05, 0.22, 16, [0, driveY + 0.44, driveZ], [Math.PI / 2, 0, 0]));

    // rotating parts (local to the drive group at [0, driveY, driveZ])
    const rotSteel = [cylGeo(0.045, layout.widthM + 0.42, 12, [0, 0, 0], [0, 0, Math.PI / 2])];
    const rotDark: THREE.BufferGeometry[] = [];
    const rotMirror: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const sx = s * (layout.widthM / 2 + 0.12);
      rotDark.push(cylGeo(0.25, 0.08, 20, [sx, 0, 0], [0, 0, Math.PI / 2]));
      for (let ti = 0; ti < 12; ti++) {
        const a = (ti / 12) * Math.PI * 2;
        rotMirror.push(boxGeo([0.075, 0.055, 0.045], [sx, Math.cos(a) * 0.275, Math.sin(a) * 0.275], [a, 0, 0]));
      }
    }
    // brake drum rotates with the shaft; merge with sprocket teeth (same material)
    rotMirror.push(cylGeo(0.29, 0.2, 24, [0, 0, 0], [0, 0, Math.PI / 2]));

    return {
      steel: mergeOrNull(steel),
      mirror: mergeOrNull(mirror),
      red: mergeOrNull(red),
      yellow: mergeOrNull(yellow),
      rotSteel: mergeOrNull(rotSteel),
      rotDark: mergeOrNull(rotDark),
      rotMirror: mergeOrNull(rotMirror),
    };
  }, [layout, trussX, topY, bottomYLower, bottomYTop, zLower, zUpper, zBottomIncline, zTopIncline, driveY, driveZ]);

  useEffect(
    () => () => {
      legsGeo.dispose();
      Object.values(built).forEach((g) => g?.dispose());
    },
    [legsGeo, built],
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
    return <mesh geometry={legsGeo} material={mats.dark} />;
  }

  return (
    <group>
      {built.steel && <mesh geometry={built.steel} material={mats.steel} castShadow />}
      {built.mirror && <mesh geometry={built.mirror} material={mats.mirror} castShadow />}
      {built.red && <mesh geometry={built.red} material={mats.red} />}
      {built.yellow && <mesh geometry={built.yellow} material={mats.yellow} />}

      {/* drive machine: rotating shaft + sprockets + brake drum; caliper stays static */}
      <group ref={sprocketRef} position={[0, driveY, driveZ]}>
        {built.rotSteel && <mesh geometry={built.rotSteel} material={mats.steel} />}
        {built.rotDark && <mesh geometry={built.rotDark} material={mats.dark} />}
        {built.rotMirror && <mesh geometry={built.rotMirror} material={mats.mirror} />}
      </group>
    </group>
  );
}