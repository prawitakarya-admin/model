import type { JSX } from 'react';
import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useAppStore } from '../../store/useAppStore';
import type { UseCaseId } from '../../types/sjec';
import { Fob340Asset } from '../assets/PropAssetLoader';

type Vec3 = [number, number, number];

function xform(
  geo: THREE.BufferGeometry,
  position: Vec3,
  rotation?: Vec3,
): THREE.BufferGeometry {
  const matrix = new THREE.Matrix4();
  if (rotation) {
    matrix.makeRotationFromEuler(new THREE.Euler(rotation[0], rotation[1], rotation[2]));
    matrix.setPosition(position[0], position[1], position[2]);
  } else {
    matrix.makeTranslation(position[0], position[1], position[2]);
  }
  geo.applyMatrix4(matrix);
  return geo;
}

function box(w: number, h: number, d: number, position: Vec3, rotation?: Vec3): THREE.BufferGeometry {
  return xform(new THREE.BoxGeometry(w, h, d), position, rotation);
}

function circle(radius: number, segments: number, position: Vec3, rotation?: Vec3): THREE.BufferGeometry {
  return xform(new THREE.CircleGeometry(radius, segments), position, rotation);
}

function tint(geo: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error('LobbyPortal geometry merge failed');
  return merged;
}

function portalWallColor(useCase: UseCaseId, dark: boolean): string {
  if (useCase === 'hospital') return dark ? '#d2dcda' : '#e8efed';
  if (useCase === 'hotel') return dark ? '#2f231c' : '#3e2e24';
  return dark ? '#c6b7a1' : '#dbcbb4';
}

function buildPortalGeometry(useCase: UseCaseId, dark: boolean) {
  const steel = dark ? '#a1a8ad' : '#bcc1c5';
  const steelBright = dark ? '#bcc3c8' : '#d8dcdf';
  const sill = dark ? '#5f656a' : '#7e8388';
  const reveal = '#191817';
  const groove = '#2b2e31';

  const wall = mergeParts([
    box(2.13, 2.54, 0.14, [-2.335, 1.27, 1.37]),
    box(2.13, 2.54, 0.14, [2.335, 1.27, 1.37]),
    box(6.8, 0.48, 0.14, [0, 2.78, 1.37]),
  ]);

  // Brushed stainless architrave / transom / chamfers / backplate + aluminum sill.
  const steelAll = mergeParts([
    tint(box(0.24, 2.3, 0.18, [-1.15, 1.15, 1.4]), steel),
    tint(box(0.24, 2.3, 0.18, [1.15, 1.15, 1.4]), steel),
    tint(box(2.54, 0.24, 0.18, [0, 2.42, 1.4]), steel),
    tint(box(0.19, 0.34, 0.036, [1.56, 1.2, 1.46]), steel),
    tint(box(0.05, 2.3, 0.05, [-1.052, 1.15, 1.472], [0, -Math.PI / 4, 0]), steelBright),
    tint(box(0.05, 2.3, 0.05, [1.052, 1.15, 1.472], [0, Math.PI / 4, 0]), steelBright),
    tint(box(2.06, 0.05, 0.05, [0, 2.318, 1.472], [Math.PI / 4, 0, 0]), steelBright),
    tint(box(2.42, 0.008, 0.44, [0, 0.004, 1.34]), sill),
  ]);

  // Clean matte shadow reveals + recessed sill grooves.
  const matte = mergeParts([
    tint(box(2.13, 0.03, 0.018, [-2.335, 0.015, 1.446]), reveal),
    tint(box(2.13, 0.03, 0.018, [2.335, 0.015, 1.446]), reveal),
    tint(box(0.022, 2.54, 0.016, [-1.283, 1.27, 1.447]), reveal),
    tint(box(0.022, 2.54, 0.016, [1.283, 1.27, 1.447]), reveal),
    tint(box(2.38, 0.0025, 0.022, [0, 0.0085, 1.25]), groove),
    tint(box(2.38, 0.0025, 0.022, [0, 0.0085, 1.4]), groove),
  ]);

  // Dark anodized lantern housing + arrow indicator housing.
  const anodized = mergeParts([
    box(0.78, 0.2, 0.1, [0, 2.42, 1.53]),
    box(0.155, 0.155, 0.024, [1.56, 1.55, 1.464]),
  ]);

  // Unlit glow elements: directional arrow + DZD-1 lantern lens.
  const glow = mergeParts([
    tint(circle(0.052, 3, [1.56, 1.55, 1.479], [0, 0, Math.PI / 2]), '#ffd18a'),
    tint(box(0.62, 0.11, 0.014, [0, 2.42, 1.585]), '#ffe0a8'),
  ]);

  return { wall, steelAll, matte, anodized, glow };
}

function LobbyPortalScene({
  useCase,
  dark,
}: {
  useCase: UseCaseId;
  dark: boolean;
}): JSX.Element {
  const geo = useMemo(() => buildPortalGeometry(useCase, dark), [useCase, dark]);
  const wall = portalWallColor(useCase, dark);
  const anodized = dark ? '#1f1b17' : '#28231e';

  return (
    <group>
      {/* Flanking lobby wall returns + lintel bulkhead. */}
      <mesh geometry={geo.wall} receiveShadow>
        <meshStandardMaterial color={wall} roughness={0.58} metalness={0.05} envMapIntensity={0.65} />
      </mesh>

      {/* Brushed stainless chamfered architrave, transom + backplate + sill. */}
      <mesh geometry={geo.steelAll}>
        <meshStandardMaterial
          vertexColors
          color="#ffffff"
          metalness={0.87}
          roughness={0.33}
          envMapIntensity={0.95}
        />
      </mesh>

      {/* Clean shadow reveal lines + recessed sill grooves. */}
      <mesh geometry={geo.matte}>
        <meshStandardMaterial
          vertexColors
          color="#ffffff"
          metalness={0.2}
          roughness={0.66}
          envMapIntensity={0.6}
        />
      </mesh>

      {/* Dark anodized DZD-1 lantern housing + arrow indicator housing. */}
      <mesh geometry={geo.anodized}>
        <meshStandardMaterial color={anodized} metalness={0.7} roughness={0.38} envMapIntensity={0.85} />
      </mesh>

      {/* Glowing directional arrow + DZD-1 lantern lens. */}
      <mesh geometry={geo.glow}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>

      {/* Side-mounted fob340 hall call station. */}
      <Fob340Asset position={[1.56, 1.2, 1.486]} rotation={[0, 0, 0]} scale={1} />
    </group>
  );
}

/**
 * Pass 2.5 architectural lobby entrance outside the elevator doors (z ≈ 1.3..2.2).
 * Hidden in the studio environment and in escalator product mode.
 */
export function LobbyPortal(): JSX.Element | null {
  const useCase = useAppStore((s) => s.useCase);
  const productMode = useAppStore((s) => s.productMode);
  const studioTheme = useAppStore((s) => s.studioTheme);

  if (useCase === 'studio' || productMode === 'escalator') return null;

  return <LobbyPortalScene useCase={useCase} dark={studioTheme === 'boardroom-dark'} />;
}
