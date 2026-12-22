import { Component, Suspense, useMemo, type ReactNode } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** PASS2_5 frozen Q1 hero GLB paths (public/models/hero). */
export const MECH_HERO_PATHS: { pmTraction: string; carBalustrade: string; newelCap: string } = {
  pmTraction: '/models/hero/pm-traction.glb',
  carBalustrade: '/models/hero/car-balustrade.glb',
  newelCap: '/models/hero/newel-cap.glb',
};

/** PASS2_5 frozen hero asset placement props. */
export interface HeroAssetProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
}

/** Preload all three mechanical hero GLBs (call once from app/stage boot). */
export function preloadMechAssets(): void {
  useGLTF.preload(MECH_HERO_PATHS.pmTraction);
  useGLTF.preload(MECH_HERO_PATHS.carBalustrade);
  useGLTF.preload(MECH_HERO_PATHS.newelCap);
}

/* ───────────────────────────── shared helpers ───────────────────────────── */

type Vec3 = readonly [number, number, number];

function place<T extends THREE.BufferGeometry>(
  g: T,
  pos: Vec3,
  rot: Vec3 = [0, 0, 0],
  scale: number | Vec3 = 1,
): T {
  const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(pos[0], pos[1], pos[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
    new THREE.Vector3(s[0], s[1], s[2]),
  );
  g.applyMatrix4(m);
  return g;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((source) => {
    const g = source.index ? source.toNonIndexed() : source;
    if (source.index) source.dispose();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    return g;
  });
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) throw new Error('MechAssetLoader: failed to merge fallback geometry');
  merged.computeBoundingSphere();
  return merged;
}

function rbox(
  w: number,
  h: number,
  d: number,
  radius: number,
  segments = 2,
): THREE.BufferGeometry {
  const r = Math.min(radius, Math.min(w, h, d) * 0.45);
  return new RoundedBoxGeometry(w, h, d, segments, r);
}

function cylinder(radius: number, height: number, segments = 16): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(radius, radius, height, segments, 1, false);
}

function torusArc(radius: number, tube: number, arc = Math.PI * 2, tubular = 20): THREE.BufferGeometry {
  return new THREE.TorusGeometry(radius, tube, 8, tubular, arc);
}

function shapeFrom(pts: ReadonlyArray<readonly [number, number]>): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

function extrudeShape(shape: THREE.Shape, depth: number, bevel = 0): THREE.BufferGeometry {
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    steps: 1,
    curveSegments: 1,
  });
}

function halfAnnulusShape(outer: number, inner: number, a0 = 0, a1 = Math.PI, segs = 22): THREE.Shape {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= segs; i++) {
    const a = a0 + ((a1 - a0) * i) / segs;
    pts.push([outer * Math.cos(a), outer * Math.sin(a)]);
  }
  for (let i = segs; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / segs;
    pts.push([inner * Math.cos(a), inner * Math.sin(a)]);
  }
  return shapeFrom(pts);
}

/* ─────────────────────── fallback material palette ──────────────────────── */

const FALLBACK_MATS = {
  cast: { color: '#a9adb2', metalness: 0.65, roughness: 0.55 },
  yellow: { color: '#f5b919', metalness: 0.15, roughness: 0.42 },
  machined: { color: '#c2c6cc', metalness: 0.92, roughness: 0.27 },
  dark: { color: '#2d323a', metalness: 0.72, roughness: 0.48 },
  black: { color: '#15161a', metalness: 0.3, roughness: 0.42 },
  brushed: { color: '#9fa3a6', metalness: 0.86, roughness: 0.38 },
  polished: { color: '#ccd0d4', metalness: 1.0, roughness: 0.16 },
  rubber: { color: '#101012', metalness: 0.03, roughness: 0.8 },
} as const;

type FallbackMatKind = keyof typeof FALLBACK_MATS;

function FallbackMaterial({ kind }: { kind: FallbackMatKind }): JSX.Element {
  const m = FALLBACK_MATS[kind];
  return <meshStandardMaterial color={m.color} metalness={m.metalness} roughness={m.roughness} />;
}

/* ───────────────────── pm-traction procedural fallback ──────────────────── */

type GeomSet = Record<string, THREE.BufferGeometry>;

function buildPmFallback(): GeomSet {
  // cast aluminum: finned stator drum + terminal box
  const finPts: Array<[number, number]> = [];
  const teeth = 16;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const angles: Array<[number, number]> = [
      [a - 0.12, 0.286],
      [a - 0.034, 0.3575],
      [a + 0.034, 0.3575],
      [a + 0.12, 0.286],
    ];
    for (const [ang, rad] of angles) finPts.push([Math.cos(ang) * rad, Math.sin(ang) * rad]);
  }
  const cast = mergeParts([
    place(cylinder(0.295, 0.4, 24), [0, 0.5, -0.16], [Math.PI / 2, 0, 0]),
    place(extrudeShape(shapeFrom(finPts), 0.3, 0.004), [0, 0.5, -0.31]),
    place(rbox(0.24, 0.11, 0.15, 0.012), [0.12, 0.845, -0.28]),
  ]);

  // safety-yellow arch shroud + mounting tabs
  const yellow = mergeParts([
    place(extrudeShape(halfAnnulusShape(0.36, 0.32, (20 * Math.PI) / 180, (160 * Math.PI) / 180, 16), 0.24, 0.0035), [0, 0.5, 0.03]),
    place(rbox(0.06, 0.07, 0.1, 0.009), [-0.322, 0.612, -0.03]),
    place(rbox(0.06, 0.07, 0.1, 0.009), [0.322, 0.612, -0.03]),
  ]);

  // grooved sheave + hub + shaft + mounting bolts (machined steel)
  const sheavePts = [
    [0.0, -0.125], [0.085, -0.125], [0.085, -0.075], [0.25, -0.075], [0.265, -0.068],
    [0.265, -0.061], [0.232, -0.0575], [0.232, -0.0465], [0.265, -0.043],
    [0.265, -0.035], [0.232, -0.0315], [0.232, -0.0205], [0.265, -0.017],
    [0.265, -0.009], [0.232, -0.0055], [0.232, 0.0055], [0.265, 0.009],
    [0.265, 0.017], [0.232, 0.0205], [0.232, 0.0315], [0.265, 0.035],
    [0.265, 0.043], [0.232, 0.0465], [0.232, 0.0575], [0.265, 0.061],
    [0.265, 0.068], [0.25, 0.075], [0.085, 0.075], [0.085, 0.125], [0.0, 0.125],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const lathe = new THREE.LatheGeometry(sheavePts, 24);
  const machined = mergeParts([
    place(lathe, [0, 0.5, 0.15], [Math.PI / 2, 0, 0]),
    place(cylinder(0.052, 0.06, 16), [0, 0.5, 0.27], [Math.PI / 2, 0, 0]),
    place(cylinder(0.036, 0.028, 6), [-0.49, 0.073, -0.34]),
    place(cylinder(0.036, 0.028, 6), [0.49, 0.073, -0.34]),
    place(cylinder(0.036, 0.028, 6), [-0.49, 0.073, 0.34]),
    place(cylinder(0.036, 0.028, 6), [0.49, 0.073, 0.34]),
  ]);

  // dark steel: base flange + saddles + brake coils + stanchions
  const dark = mergeParts([
    place(rbox(1.16, 0.06, 0.84, 0.012), [0, 0.03, 0]),
    place(rbox(0.16, 0.15, 0.44, 0.015), [-0.2, 0.135, -0.14]),
    place(rbox(0.16, 0.15, 0.44, 0.015), [0.2, 0.135, -0.14]),
    place(cylinder(0.06, 0.052, 16), [-0.402, 0.5, 0.15], [0, 0, Math.PI / 2]),
    place(cylinder(0.06, 0.052, 16), [0.402, 0.5, 0.15], [0, 0, Math.PI / 2]),
    place(rbox(0.075, 0.34, 0.14, 0.012), [-0.345, 0.23, 0.08]),
    place(rbox(0.075, 0.34, 0.14, 0.012), [0.345, 0.23, 0.08]),
  ]);

  // black caliper brakes + jaws
  const black = mergeParts([
    place(rbox(0.12, 0.21, 0.21, 0.022), [-0.325, 0.5, 0.15]),
    place(rbox(0.12, 0.21, 0.21, 0.022), [0.325, 0.5, 0.15]),
    place(rbox(0.024, 0.14, 0.19, 0.007), [-0.262, 0.5, 0.15]),
    place(rbox(0.024, 0.14, 0.19, 0.007), [0.262, 0.5, 0.15]),
  ]);

  return { cast, yellow, machined, dark, black };
}

function PmTractionFallback(): JSX.Element {
  const geo = useMemo(() => getPmFallback(), []);
  return (
    <group>
      <mesh geometry={geo.cast} dispose={null}>
        <FallbackMaterial kind="cast" />
      </mesh>
      <mesh geometry={geo.yellow} dispose={null}>
        <FallbackMaterial kind="yellow" />
      </mesh>
      <mesh geometry={geo.machined} dispose={null}>
        <FallbackMaterial kind="machined" />
      </mesh>
      <mesh geometry={geo.dark} dispose={null}>
        <FallbackMaterial kind="dark" />
      </mesh>
      <mesh geometry={geo.black} dispose={null}>
        <FallbackMaterial kind="black" />
      </mesh>
    </group>
  );
}

/* ───────────────────── car-balustrade procedural fallback ───────────────── */

function buildCarBalustradeFallback(): GeomSet {
  const tri = (dir: 1 | -1): THREE.BufferGeometry =>
    extrudeShape(
      shapeFrom(
        dir > 0
          ? [
              [0, 0],
              [0, -0.15],
              [0.15, 0],
            ]
          : [
              [0, 0],
              [-0.15, 0],
              [0, -0.15],
            ],
      ),
      0.014,
      0.003,
    );

  const yellowParts: THREE.BufferGeometry[] = [];
  const postX = [-0.6, 0.6];
  const postZ = [-0.5, 0, 0.5];
  for (const x of postX) {
    for (const z of postZ) {
      yellowParts.push(place(cylinder(0.028, 0.99, 12), [x, 0.505, z]));
      yellowParts.push(place(cylinder(0.062, 0.022, 14), [x, 0.011, z]));
    }
  }
  // rear transverse rails (z = -0.5) + side rails along z (axes on x = ±0.6)
  yellowParts.push(place(cylinder(0.03, 1.2, 14), [0, 1.0, -0.5], [0, 0, Math.PI / 2]));
  yellowParts.push(place(cylinder(0.025, 1.2, 14), [0, 0.54, -0.5], [0, 0, Math.PI / 2]));
  for (const x of postX) {
    yellowParts.push(place(cylinder(0.03, 1.0, 14), [x, 1.0, 0], [Math.PI / 2, 0, 0]));
    yellowParts.push(place(cylinder(0.025, 1.0, 14), [x, 0.54, 0], [Math.PI / 2, 0, 0]));
  }
  // rear corner gussets (plane XY at z=-0.5)
  yellowParts.push(place(tri(1), [-0.6, 1.0, -0.5]));
  yellowParts.push(place(tri(-1), [0.6, 1.0, -0.5]));
  // front corner gussets (plane YZ at z=+0.5 along side rails)
  yellowParts.push(place(tri(1), [-0.6, 1.0, 0.5], [0, Math.PI / 2, 0]));
  yellowParts.push(place(tri(1), [0.586, 1.0, 0.5], [0, Math.PI / 2, 0]));

  const yellow = mergeParts(yellowParts);

  const steel = mergeParts([
    place(rbox(1.48, 0.14, 0.12, 0.02), [0, 0.84, -0.34]),
    place(rbox(0.035, 0.18, 0.16, 0.009), [-0.7425, 0.84, -0.34]),
    place(rbox(0.035, 0.18, 0.16, 0.009), [0.7425, 0.84, -0.34]),
    place(rbox(0.09, 0.76, 0.12, 0.014), [-0.42, 0.398, -0.34]),
    place(rbox(0.09, 0.76, 0.12, 0.014), [0.42, 0.398, -0.34]),
    place(rbox(0.14, 0.03, 0.16, 0.006), [-0.42, 0.755, -0.34]),
    place(rbox(0.14, 0.03, 0.16, 0.006), [0.42, 0.755, -0.34]),
    place(rbox(0.18, 0.022, 0.18, 0.005), [-0.42, 0.011, -0.34]),
    place(rbox(0.18, 0.022, 0.18, 0.005), [0.42, 0.011, -0.34]),
  ]);

  return { yellow, steel };
}

function CarBalustradeFallback(): JSX.Element {
  const geo = useMemo(() => getCarBalustradeFallback(), []);
  return (
    <group>
      <mesh geometry={geo.yellow} dispose={null}>
        <FallbackMaterial kind="yellow" />
      </mesh>
      <mesh geometry={geo.steel} dispose={null}>
        <FallbackMaterial kind="dark" />
      </mesh>
    </group>
  );
}

/* ─────────────────────── newel-cap procedural fallback ──────────────────── */

function buildNewelFallback(): GeomSet {
  // extruded half-annuli: shape XY bulge +Y, rotated +90° about X -> bulge +Z, extrusion vertical
  const body = place(
    extrudeShape(halfAnnulusShape(0.31, 0.17, 0, Math.PI, 22), 0.14, 0.01),
    [0, 0.17, 0],
    [Math.PI / 2, 0, 0],
  );
  const deck = place(
    extrudeShape(halfAnnulusShape(0.335, 0.145, 0, Math.PI, 22), 0.022, 0.004),
    [0, 0.034, 0],
    [Math.PI / 2, 0, 0],
  );
  const trimOuter = place(torusArc(0.3, 0.013, Math.PI, 22), [0, 0.166, 0], [Math.PI / 2, 0, 0]);
  const trimInner = place(torusArc(0.18, 0.01, Math.PI, 22), [0, 0.166, 0], [Math.PI / 2, 0, 0]);
  const lip = place(torusArc(0.24, 0.046, Math.PI, 28), [0, 0.196, 0], [Math.PI / 2, 0, 0]);

  return {
    body: mergeParts([body]),
    polished: mergeParts([deck, trimOuter, trimInner]),
    lip: mergeParts([lip]),
  };
}

function NewelCapFallback(): JSX.Element {
  const geo = useMemo(() => getNewelCapFallback(), []);
  return (
    <group>
      <mesh geometry={geo.body} dispose={null}>
        <FallbackMaterial kind="brushed" />
      </mesh>
      <mesh geometry={geo.polished} dispose={null}>
        <FallbackMaterial kind="polished" />
      </mesh>
      <mesh geometry={geo.lip} dispose={null}>
        <FallbackMaterial kind="rubber" />
      </mesh>
    </group>
  );
}

/* ─────────────────────── cached geometry accessors ──────────────────────── */

function lazyGeometry(build: () => GeomSet): () => GeomSet {
  let cache: GeomSet | null = null;
  return () => {
    if (!cache) cache = build();
    return cache;
  };
}

const getPmFallback = lazyGeometry(buildPmFallback);
const getCarBalustradeFallback = lazyGeometry(buildCarBalustradeFallback);
const getNewelCapFallback = lazyGeometry(buildNewelFallback);

/* ───────────────────── merged GLB rendering (1 draw call / asset) ────────── */

/**
 * One shared PBR material for every merged mechanical hero asset. Per-vertex
 * attributes carry the exact baseColor, roughness, metalness and emissive of
 * each source GLB material, so all child mesh nodes can be merged into a single
 * draw call without changing the rendered material response.
 */
const MERGED_MECH_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  vertexColors: true,
  metalness: 1,
  roughness: 1,
});

MERGED_MECH_MATERIAL.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      attribute float aRoughness;
      attribute float aMetalness;
      attribute vec3 aEmissive;
      varying float vRoughness;
      varying float vMetalness;
      varying vec3 vEmissive;`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vRoughness = aRoughness;
      vMetalness = aMetalness;
      vEmissive = aEmissive;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying float vRoughness;
      varying float vMetalness;
      varying vec3 vEmissive;`,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
      roughnessFactor = vRoughness;`,
    )
    .replace(
      '#include <metalnessmap_fragment>',
      `#include <metalnessmap_fragment>
      metalnessFactor = vMetalness;`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance = vEmissive;`,
    );
};
MERGED_MECH_MATERIAL.customProgramCacheKey = () => 'mech-asset-vertex-pbr-v1';

const MERGED_MECH_GEOMETRY_CACHE = new WeakMap<THREE.Object3D, THREE.BufferGeometry>();

function encodeMechMaterialAttribute(
  geometry: THREE.BufferGeometry,
  attributeName: string,
  itemSize: 1 | 3,
  value: (out: Float32Array, offset: number) => void,
): void {
  const count = geometry.attributes.position.count;
  const data = new Float32Array(count * itemSize);
  for (let i = 0; i < count; i += 1) {
    value(data, i * itemSize);
  }
  geometry.setAttribute(attributeName, new THREE.BufferAttribute(data, itemSize));
}

function getMergedMechGeometry(scene: THREE.Object3D): THREE.BufferGeometry {
  const cached = MERGED_MECH_GEOMETRY_CACHE.get(scene);
  if (cached) return cached;

  scene.updateMatrixWorld(true);
  const pieces: THREE.BufferGeometry[] = [];

  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible) return;

    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    geometry.clearGroups();

    const sourceMaterial = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const material = sourceMaterial as THREE.MeshStandardMaterial | undefined;
    const color = material?.color ?? new THREE.Color(1, 1, 1);
    const emissive = material?.emissive ?? new THREE.Color(0, 0, 0);
    const emissiveIntensity = material?.emissiveIntensity ?? 1;
    const roughness = material?.roughness ?? 0.5;
    const metalness = material?.metalness ?? 0;

    encodeMechMaterialAttribute(geometry, 'color', 3, (out, o) => {
      out[o] = color.r;
      out[o + 1] = color.g;
      out[o + 2] = color.b;
    });
    encodeMechMaterialAttribute(geometry, 'aRoughness', 1, (out, o) => {
      out[o] = roughness;
    });
    encodeMechMaterialAttribute(geometry, 'aMetalness', 1, (out, o) => {
      out[o] = metalness;
    });
    encodeMechMaterialAttribute(geometry, 'aEmissive', 3, (out, o) => {
      out[o] = emissive.r * emissiveIntensity;
      out[o + 1] = emissive.g * emissiveIntensity;
      out[o + 2] = emissive.b * emissiveIntensity;
    });

    const keep = new Set(['position', 'normal', 'color', 'aRoughness', 'aMetalness', 'aEmissive']);
    for (const key of Object.keys(geometry.attributes)) {
      if (!keep.has(key)) geometry.deleteAttribute(key);
    }
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    pieces.push(geometry);
  });

  if (pieces.length === 0) {
    throw new Error('Mech asset contains no visible meshes');
  }

  const needsNonIndexed = pieces.some((g) => g.index === null);
  const normalized = needsNonIndexed
    ? pieces.map((g) => {
        if (!g.index) return g;
        const nonIndexed = g.toNonIndexed();
        g.dispose();
        return nonIndexed;
      })
    : pieces;

  const merged = mergeGeometries(normalized, false);
  for (const piece of normalized) piece.dispose();
  if (merged) {
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
  }
  if (!merged) {
    throw new Error('Failed to merge mech asset geometries');
  }

  MERGED_MECH_GEOMETRY_CACHE.set(scene, merged);
  return merged;
}

/* ───────────────────── GLB loading + error boundary ─────────────────────── */

class AssetErrorBoundary extends Component<{ fallback: ReactNode; children?: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: unknown): void {
    if (typeof console !== 'undefined') {
      console.warn('[MechAssetLoader] GLB load failed; using procedural fallback.', error);
    }
  }

  render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function GltfInstance({ url }: { url: string }): JSX.Element {
  const gltf = useGLTF(url);
  const geometry = useMemo(() => getMergedMechGeometry(gltf.scene), [gltf.scene]);
  const object = useMemo(() => {
    const mesh = new THREE.Mesh(geometry, MERGED_MECH_MATERIAL);
    mesh.name = 'mech_merged';
    return mesh;
  }, [geometry]);
  return <primitive object={object} dispose={null} />;
}

function AssetFrame({
  position,
  rotation,
  scale,
  children,
}: HeroAssetProps & { children: ReactNode }): JSX.Element {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {children}
    </group>
  );
}

function HeroGlbAsset({
  url,
  fallback,
  ...transform
}: HeroAssetProps & { url: string; fallback: ReactNode }): JSX.Element {
  return (
    <AssetFrame {...transform}>
      <AssetErrorBoundary fallback={fallback}>
        <Suspense fallback={fallback}>
          <GltfInstance url={url} />
        </Suspense>
      </AssetErrorBoundary>
    </AssetFrame>
  );
}

/* ───────────────────────────── frozen exports ───────────────────────────── */

export function PmTractionAsset(p: HeroAssetProps): JSX.Element {
  return (
    <HeroGlbAsset
      {...p}
      url={MECH_HERO_PATHS.pmTraction}
      fallback={<PmTractionFallback />}
    />
  );
}

export function CarBalustradeAsset(p: HeroAssetProps): JSX.Element {
  return (
    <HeroGlbAsset
      {...p}
      url={MECH_HERO_PATHS.carBalustrade}
      fallback={<CarBalustradeFallback />}
    />
  );
}

export function NewelCapAsset(p: HeroAssetProps): JSX.Element {
  return (
    <HeroGlbAsset
      {...p}
      url={MECH_HERO_PATHS.newelCap}
      fallback={<NewelCapFallback />}
    />
  );
}
