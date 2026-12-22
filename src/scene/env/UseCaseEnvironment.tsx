import type { JSX } from 'react';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useAppStore } from '../../store/useAppStore';
import { computeEscalatorLayout } from '../escalator/escalatorMath';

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

function plane(w: number, h: number, position: Vec3, rotation?: Vec3): THREE.BufferGeometry {
  return xform(new THREE.PlaneGeometry(w, h), position, rotation);
}

function cylinder(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  radialSegments: number,
  position: Vec3,
  rotation?: Vec3,
): THREE.BufferGeometry {
  return xform(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments),
    position,
    rotation,
  );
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
  if (!merged) throw new Error('Environment geometry merge failed');
  return merged;
}

/**
 * Pass 2.5 architectural use-case backdrops.
 * All static planes / low-poly boxes are pre-merged into a handful of
 * same-material batched BufferGeometries (one mesh per material group) so the
 * product remains the hero and draw calls stay within budget.
 */
export function UseCaseEnvironment(): JSX.Element {
  const useCase = useAppStore((s) => s.useCase);
  const studioTheme = useAppStore((s) => s.studioTheme);
  const dark = studioTheme === 'boardroom-dark';

  if (useCase === 'studio') return <StudioBackdrop dark={dark} />;
  if (useCase === 'mall') return <MallAtrium dark={dark} />;
  if (useCase === 'hospital') return <HospitalCorridor dark={dark} />;
  if (useCase === 'hotel') return <HotelGallery dark={dark} />;
  return <OfficeLobby dark={dark} />;
}

/* ───────────────────────── Office: travertine lobby ───────────────────────── */

function buildOfficeGeometry(dark: boolean) {
  const travertine = dark ? '#c9baa5' : '#ddcfba';
  const travertineSeam = dark ? '#a99a86' : '#b9aa95';
  const stone = dark ? '#a29483' : '#b7a996';
  const inlay = dark ? '#7e7162' : '#938675';
  const plaster = dark ? '#d6cec1' : '#ece5da';
  const ceiling = dark ? '#e2dbd0' : '#f4efe6';
  const skirt = dark ? '#8a7d6d' : '#9c8f7d';

  const floor = mergeParts([
    tint(plane(18, 17, [0, 0, 1], [-Math.PI / 2, 0, 0]), stone),
    tint(plane(0.06, 14.5, [-2.75, 0.003, 1], [-Math.PI / 2, 0, 0]), inlay),
    tint(plane(0.06, 14.5, [2.75, 0.003, 1], [-Math.PI / 2, 0, 0]), inlay),
  ]);

  const stoneWall = mergeParts([
    tint(plane(16, 5.2, [0, 2.6, -7]), travertine),
    tint(box(16, 0.09, 0.04, [0, 0.045, -6.97]), skirt),
    tint(box(0.022, 5.1, 0.024, [-3.4, 2.6, -6.985]), travertineSeam),
    tint(box(0.022, 5.1, 0.024, [3.4, 2.6, -6.985]), travertineSeam),
  ]);

  const plasterWalls = mergeParts([
    tint(plane(16, 5.2, [-8, 2.6, 1], [0, Math.PI / 2, 0]), plaster),
    tint(plane(16, 5.2, [8, 2.6, 1], [0, -Math.PI / 2, 0]), plaster),
    tint(plane(16, 5.2, [0, 2.6, 9], [0, Math.PI, 0]), plaster),
    tint(plane(16, 16, [0, 5.2, 1], [Math.PI / 2, 0, 0]), ceiling),
  ]);

  const coveFrame = box(13.2, 0.08, 0.44, [0, 5.165, 1.1]);
  const coveStrip = box(12.8, 0.026, 0.15, [0, 5.118, 1.1]);

  return { floor, stoneWall, plasterWalls, coveFrame, coveStrip };
}

function OfficeLobby({ dark }: { dark: boolean }): JSX.Element {
  const geo = useMemo(() => buildOfficeGeometry(dark), [dark]);

  return (
    <group>
      {/* Honed stone floor + inlay border lines. Top at y = 0. */}
      <mesh geometry={geo.floor} receiveShadow>
        <meshStandardMaterial
          vertexColors
          color="#ffffff"
          roughness={0.56}
          metalness={0.04}
          envMapIntensity={0.7}
        />
      </mesh>

      {/* Warm travertine lobby wall + base shadow line + panel joints. */}
      <mesh geometry={geo.stoneWall} receiveShadow>
        <meshStandardMaterial
          vertexColors
          color="#ffffff"
          roughness={0.78}
          metalness={0.02}
          envMapIntensity={0.6}
        />
      </mesh>

      {/* Side + front plaster walls and ceiling. */}
      <mesh geometry={geo.plasterWalls}>
        <meshStandardMaterial vertexColors color="#ffffff" roughness={0.86} metalness={0.02} />
      </mesh>

      {/* Recessed linear ceiling cove. */}
      <mesh geometry={geo.coveFrame}>
        <meshStandardMaterial color={dark ? '#5a544c' : '#6b655c'} roughness={0.65} metalness={0.15} />
      </mesh>
      <mesh geometry={geo.coveStrip}>
        <meshStandardMaterial
          color="#fff2dd"
          emissive="#ffd9a3"
          emissiveIntensity={dark ? 0.9 : 1.1}
          roughness={0.5}
        />
      </mesh>
    </group>
  );
}

/* ───────────────────────── Mall: two-level atrium ───────────────────────── */

function buildMallGeometry(dark: boolean, L: number, H: number, Wo: number) {
  const slabTop = H;
  const halfL = L / 2;
  const roofY = H + 2.9;
  const backZ = -halfL - 7.2;
  const frontZ = halfL + 5.4;
  const depth = frontZ - backZ;
  const midZ = (frontZ + backZ) / 2;
  const mezzDepth = 7.2;
  const openHalf = Wo / 2 + 0.35;
  const glassWidth = 8 - openHalf;
  const glassCenter = (8 + openHalf) / 2;

  const concrete = dark ? '#b4b0a8' : '#cfcbc3';
  const concreteLight = dark ? '#c4c0b8' : '#dcd8d0';
  const wall = dark ? '#c8c4bc' : '#e0ddd7';

  // Lower floor (top y = 0 for z >= +L/2), upper mezzanine slab (top y = H for z <= -L/2), piers.
  const concreteAll = mergeParts([
    tint(plane(16, depth, [0, 0, midZ], [-Math.PI / 2, 0, 0]), concrete),
    tint(box(16, 0.32, mezzDepth, [0, slabTop - 0.16, -halfL - mezzDepth / 2]), concreteLight),
    tint(box(0.45, H, 0.45, [-5.9, H / 2, -halfL - 2.2]), concreteLight),
    tint(box(0.45, H, 0.45, [5.9, H / 2, -halfL - 2.2]), concreteLight),
  ]);

  // Balustrade glass panes flanking the escalator well (merged separately for exact opacity).
  const glassBalustrades = mergeParts([
    box(glassWidth, 1.06, 0.024, [-glassCenter, slabTop + 0.55, -halfL + 0.025]),
    box(glassWidth, 1.06, 0.024, [glassCenter, slabTop + 0.55, -halfL + 0.025]),
  ]);

  const topRails = mergeParts([
    box(glassWidth, 0.055, 0.06, [-glassCenter, slabTop + 1.085, -halfL + 0.025]),
    box(glassWidth, 0.055, 0.06, [glassCenter, slabTop + 1.085, -halfL + 0.025]),
  ]);

  // Full-height glazed atrium curtain wall behind the mezzanine.
  const curtain = plane(16, roofY, [0, roofY / 2, backZ + 0.06]);

  const mullions = mergeParts([
    box(0.1, roofY, 0.14, [-5.6, roofY / 2, backZ + 0.14]),
    box(0.1, roofY, 0.14, [-1.9, roofY / 2, backZ + 0.14]),
    box(0.1, roofY, 0.14, [1.9, roofY / 2, backZ + 0.14]),
    box(0.1, roofY, 0.14, [5.6, roofY / 2, backZ + 0.14]),
    box(16, 0.1, 0.14, [0, slabTop + 0.04, backZ + 0.14]),
  ]);

  // Roof slab + side/front enclosure walls share the same material.
  const shell = mergeParts([
    plane(16, depth, [0, roofY, midZ], [Math.PI / 2, 0, 0]),
    plane(depth, roofY, [-8, roofY / 2, midZ], [0, Math.PI / 2, 0]),
    plane(depth, roofY, [8, roofY / 2, midZ], [0, -Math.PI / 2, 0]),
    plane(16, roofY, [0, roofY / 2, frontZ], [0, Math.PI, 0]),
  ]);

  const skylights = mergeParts([
    box(0.7, 0.03, Math.max(6, L * 0.7), [-2.4, roofY - 0.04, -0.5]),
    box(0.7, 0.03, Math.max(6, L * 0.7), [2.4, roofY - 0.04, -0.5]),
  ]);

  return { concreteAll, glassBalustrades, topRails, curtain, mullions, shell, skylights };
}

function MallAtrium({ dark }: { dark: boolean }): JSX.Element {
  const config = useAppStore((s) => s.escalatorConfig);
  const layout = useMemo(() => computeEscalatorLayout(config), [config]);

  // Layout coordinates are in meters.
  const rawL = layout.trussLengthM;
  const rawH = layout.topY || layout.riseM;
  const rawWo = layout.outerWidthM;
  const L = Math.max(5, rawL) || 10;
  const H = Math.max(2.5, rawH) || 4.5;
  const Wo = Math.max(0.8, rawWo) || 1.24;

  const geo = useMemo(() => buildMallGeometry(dark, L, H, Wo), [dark, L, H, Wo]);

  const concrete = dark ? '#b4b0a8' : '#cfcbc3';
  const wall = dark ? '#c8c4bc' : '#e0ddd7';
  const metal = dark ? '#8f959a' : '#b9bec2';
  const skylight = dark ? '#ece8e0' : '#f7f4ee';
  const glassTint = '#cfe4e8';

  return (
    <group>
      {/* Lower slab landing (y = 0) + upper mezzanine slab (top y = H) + piers. */}
      <mesh geometry={geo.concreteAll} receiveShadow>
        <meshStandardMaterial
          vertexColors
          color="#ffffff"
          roughness={0.74}
          metalness={0.04}
          envMapIntensity={0.6}
        />
      </mesh>

      {/* Slim glass balustrade along mezzanine edge, flanking escalator well. */}
      <mesh geometry={geo.glassBalustrades}>
        <meshStandardMaterial
          color={glassTint}
          transparent
          opacity={dark ? 0.18 : 0.14}
          roughness={0.08}
          metalness={0.18}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geo.topRails}>
        <meshStandardMaterial color={metal} metalness={0.82} roughness={0.32} />
      </mesh>

      {/* Full-height glazed atrium curtain wall behind the mezzanine. */}
      <mesh geometry={geo.curtain}>
        <meshStandardMaterial
          color={glassTint}
          transparent
          opacity={dark ? 0.24 : 0.2}
          roughness={0.1}
          metalness={0.2}
          depthWrite={false}
        />
      </mesh>

      {/* Dark mullions + mezzanine transom. */}
      <mesh geometry={geo.mullions}>
        <meshStandardMaterial color="#2c3034" metalness={0.75} roughness={0.35} />
      </mesh>

      {/* Roof slab + side/front enclosure walls. */}
      <mesh geometry={geo.shell}>
        <meshStandardMaterial color={wall} roughness={0.85} metalness={0.02} />
      </mesh>

      {/* Linear skylights. */}
      <mesh geometry={geo.skylights}>
        <meshStandardMaterial
          color={skylight}
          emissive="#fff1dc"
          emissiveIntensity={dark ? 0.55 : 0.7}
          roughness={0.6}
        />
      </mesh>
    </group>
  );
}

/* ───────────────────────── Hospital: sanitary corridor ───────────────────────── */

function buildHospitalGeometry(dark: boolean) {
  const mineral = dark ? '#d4dedb' : '#e8f0ee';
  const mineralLight = dark ? '#dee7e4' : '#f2f7f6';
  const seam = dark ? '#bccac6' : '#cfdcd9';
  const floor = dark ? '#c3cecb' : '#dfe7e5';
  const floorLine = dark ? '#6f9b96' : '#8fb8b3';

  const floorAll = mergeParts([
    tint(plane(18, 17, [0, 0, 1], [-Math.PI / 2, 0, 0]), floor),
    tint(plane(0.14, 14.5, [-2.35, 0.003, 1], [-Math.PI / 2, 0, 0]), floorLine),
    tint(plane(0.14, 14.5, [2.35, 0.003, 1], [-Math.PI / 2, 0, 0]), floorLine),
  ]);

  const walls = mergeParts([
    tint(plane(16, 5.2, [0, 2.6, -7]), mineral),
    tint(box(0.025, 5.2, 0.026, [-3.2, 2.6, -6.985]), seam),
    tint(box(0.025, 5.2, 0.026, [3.2, 2.6, -6.985]), seam),
    tint(plane(16, 5.2, [-8, 2.6, 1], [0, Math.PI / 2, 0]), mineralLight),
    tint(plane(16, 5.2, [8, 2.6, 1], [0, -Math.PI / 2, 0]), mineralLight),
    tint(plane(16, 5.2, [0, 2.6, 9], [0, Math.PI, 0]), mineralLight),
  ]);

  const ceiling = plane(16, 16, [0, 5.2, 1], [Math.PI / 2, 0, 0]);

  const lights = mergeParts([
    box(2.7, 0.03, 0.78, [-3.4, 5.17, 1.2]),
    box(2.7, 0.03, 0.78, [3.4, 5.17, 1.2]),
  ]);

  const rails = mergeParts([
    cylinder(0.045, 0.045, 15.4, 12, [0, 0.95, -6.92], [0, 0, Math.PI / 2]),
    cylinder(0.045, 0.045, 15.4, 12, [-7.9, 0.95, 1], [Math.PI / 2, 0, 0]),
    cylinder(0.045, 0.045, 15.4, 12, [7.9, 0.95, 1], [Math.PI / 2, 0, 0]),
  ]);

  return { floorAll, walls, ceiling, lights, rails };
}

function HospitalCorridor({ dark }: { dark: boolean }): JSX.Element {
  const geo = useMemo(() => buildHospitalGeometry(dark), [dark]);
  const ceilingColor = dark ? '#dce5e2' : '#eef4f2';
  const steel = dark ? '#9aa3a6' : '#b8c0c3';

  return (
    <group>
      {/* Wide-clearance clean floor + guide lines. */}
      <mesh geometry={geo.floorAll} receiveShadow>
        <meshStandardMaterial
          vertexColors
          color="#ffffff"
          roughness={0.43}
          metalness={0.04}
          envMapIntensity={0.7}
        />
      </mesh>

      {/* Sanitary pale-mineral wall panels + joints. */}
      <mesh geometry={geo.walls} receiveShadow>
        <meshStandardMaterial
          vertexColors
          color="#ffffff"
          roughness={0.55}
          metalness={0.04}
          envMapIntensity={0.7}
        />
      </mesh>

      {/* Ceiling. */}
      <mesh geometry={geo.ceiling}>
        <meshStandardMaterial color={ceilingColor} roughness={0.8} metalness={0.03} />
      </mesh>

      {/* Recessed clinical light panels. */}
      <mesh geometry={geo.lights}>
        <meshStandardMaterial
          color="#f7fbfa"
          emissive="#e3f3f1"
          emissiveIntensity={dark ? 0.75 : 0.95}
          roughness={0.5}
        />
      </mesh>

      {/* Brushed-steel bumper crash rails along back + side walls. */}
      <mesh geometry={geo.rails}>
        <meshStandardMaterial color={steel} metalness={0.86} roughness={0.32} envMapIntensity={0.9} />
      </mesh>
    </group>
  );
}

/* ───────────────────────── Hotel: walnut gallery ───────────────────────── */

function buildHotelGeometry(dark: boolean) {
  const wall = dark ? '#342820' : '#4a3a2f';
  const wallBack = dark ? '#251c17' : '#382b23';
  const bronze = dark ? '#1d1611' : '#2b211a';

  const walls = mergeParts([
    tint(plane(16, 5.2, [0, 2.6, -7.12]), wallBack),
    tint(plane(16, 5.2, [-8, 2.6, 1], [0, Math.PI / 2, 0]), wall),
    tint(plane(16, 5.2, [8, 2.6, 1], [0, -Math.PI / 2, 0]), wall),
    tint(plane(16, 5.2, [0, 2.6, 9], [0, Math.PI, 0]), wall),
  ]);

  const niches = mergeParts([
    plane(1.7, 4.3, [-4.25, 2.55, -7.08]),
    plane(1.7, 4.3, [4.25, 2.55, -7.08]),
  ]);

  const bronzeAll = mergeParts([
    box(0.1, 5.2, 0.15, [-3.05, 2.6, -6.97]),
    box(0.1, 5.2, 0.15, [-5.45, 2.6, -6.97]),
    box(0.1, 5.2, 0.15, [3.05, 2.6, -6.97]),
    box(0.1, 5.2, 0.15, [5.45, 2.6, -6.97]),
    box(10.9, 0.1, 0.15, [0, 4.94, -6.97]),
  ]);

  const coves = mergeParts([
    box(0.16, 0.028, 12.5, [-4.5, 5.15, 1.2]),
    box(0.16, 0.028, 12.5, [4.5, 5.15, 1.2]),
  ]);

  return { walls, niches, bronzeAll, coves };
}

function HotelGallery({ dark }: { dark: boolean }): JSX.Element {
  const geo = useMemo(() => buildHotelGeometry(dark), [dark]);
  const floorColor = dark ? '#8c7663' : '#a88f78';
  const ceilingColor = dark ? '#1f1a16' : '#2c2520';
  const walnut = dark ? '#5a3b27' : '#754d32';
  const bronze = dark ? '#1d1611' : '#2b211a';
  const niche = '#c9a57c';
  const cove = '#ffd7a0';

  return (
    <group>
      {/* Soft warm gallery floor. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]} receiveShadow>
        <planeGeometry args={[18, 17]} />
        <meshStandardMaterial color={floorColor} roughness={0.5} metalness={0.06} envMapIntensity={0.75} />
      </mesh>

      {/* Warm vertical walnut fluted feature wall (single instanced draw call). */}
      <FlutedWalnut color={walnut} />

      {/* Warm flanking niches. */}
      <mesh geometry={geo.niches}>
        <meshStandardMaterial
          color={niche}
          emissive={cove}
          emissiveIntensity={dark ? 0.22 : 0.3}
          roughness={0.62}
          metalness={0.05}
        />
      </mesh>

      {/* Dark anodized bronze mullions + head transom. */}
      <mesh geometry={geo.bronzeAll}>
        <meshStandardMaterial color={bronze} metalness={0.8} roughness={0.34} envMapIntensity={0.9} />
      </mesh>

      {/* Backing + side + front gallery walls. */}
      <mesh geometry={geo.walls}>
        <meshStandardMaterial vertexColors color="#ffffff" roughness={0.78} metalness={0.05} />
      </mesh>

      {/* Dark ceiling. */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 5.2, 1]}>
        <planeGeometry args={[16, 16]} />
        <meshStandardMaterial color={ceilingColor} roughness={0.86} metalness={0.04} />
      </mesh>

      {/* Warm linear cove lights. */}
      <mesh geometry={geo.coves}>
        <meshStandardMaterial
          color="#ffe7c4"
          emissive={cove}
          emissiveIntensity={dark ? 0.7 : 1.0}
          roughness={0.5}
        />
      </mesh>
    </group>
  );
}

function FlutedWalnut({ color }: { color: string }): JSX.Element {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = 31;

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      dummy.position.set(-2.85 + t * 5.7, 2.46, -6.94);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <boxGeometry args={[0.135, 4.8, 0.12]} />
      <meshStandardMaterial color={color} roughness={0.56} metalness={0.03} envMapIntensity={0.7} />
    </instancedMesh>
  );
}

/* ───────────────────────── Studio: seamless cyclorama ───────────────────────── */

const CYC_VERTEX = /* glsl */ `
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CYC_FRAGMENT = /* glsl */ `
  uniform float uAspect;
  uniform vec2 uResolution;
  uniform vec3 uCenter;
  uniform vec3 uEdge;
  void main() {
    vec2 ndc = (gl_FragCoord.xy / uResolution) * 2.0 - 1.0;
    vec2 p = vec2(ndc.x * max(uAspect, 1.0), ndc.y * max(1.0 / uAspect, 1.0));
    float r = smoothstep(0.0, 1.0, clamp(length(p) * 0.62, 0.0, 1.0));
    vec3 col = mix(uCenter, uEdge, r);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function StudioBackdrop({ dark }: { dark: boolean }): JSX.Element {
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const uniforms = useMemo(
    () => ({
      uAspect: { value: width / Math.max(1, height) },
      uResolution: { value: new THREE.Vector2(Math.max(1, width), Math.max(1, height)) },
      uCenter: { value: new THREE.Color(dark ? '#3a3f48' : '#f6f3ed') },
      uEdge: { value: new THREE.Color(dark ? '#101318' : '#d5cfc4') },
    }),
    [dark, width, height],
  );
  const floor = useMemo(() => {
    const geo = new THREE.PlaneGeometry(40, 40);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -0.002, 0);
    return geo;
  }, []);

  return (
    <group>
      {/* Seamless radial-gradient cyclorama sky. */}
      <mesh scale={[25, 25, 25]} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[1, 32, 24]} />
        <shaderMaterial
          vertexShader={CYC_VERTEX}
          fragmentShader={CYC_FRAGMENT}
          uniforms={uniforms}
          side={THREE.BackSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Studio floor cyclorama plane shares the same screen-space gradient shader. */}
      <mesh geometry={floor} renderOrder={-9} frustumCulled={false}>
        <shaderMaterial
          vertexShader={CYC_VERTEX}
          fragmentShader={CYC_FRAGMENT}
          uniforms={uniforms}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
