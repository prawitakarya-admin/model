import * as THREE from 'three';
import { Component, Suspense, useMemo, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const PROP_HERO_PATHS: {
  copBezel: string;
  fob340: string;
  buttonRound: string;
  buttonSquare: string;
  corporateFigure: string;
  stretcher: string;
} = {
  copBezel: '/models/hero/cop-bezel.glb',
  fob340: '/models/hero/fob340.glb',
  buttonRound: '/models/hero/button-round.glb',
  buttonSquare: '/models/hero/button-square.glb',
  corporateFigure: '/models/hero/corporate-figure.glb',
  stretcher: '/models/hero/stretcher.glb',
};

export type PropAssetProps = {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
};

export type FigurePartName =
  | 'head'
  | 'hair'
  | 'torso'
  | 'arm_l'
  | 'arm_r'
  | 'leg_l'
  | 'leg_r'
  | 'briefcase';

export const FIGURE_PART_NAMES: FigurePartName[] = [
  'head',
  'hair',
  'torso',
  'arm_l',
  'arm_r',
  'leg_l',
  'leg_r',
  'briefcase',
];

export const FIGURE_REST_POSE: Record<
  FigurePartName,
  { position: [number, number, number]; rotation?: [number, number, number] }
> = {
  head: { position: [0, 1.425, 0] },
  hair: { position: [0, 1.425, 0] },
  torso: { position: [0, 0.94, 0] },
  arm_l: { position: [0.205, 1.375, 0], rotation: [0, 0, 0.12] },
  arm_r: { position: [-0.205, 1.375, 0], rotation: [0, 0, -0.12] },
  leg_l: { position: [0.095, 0.93, 0] },
  leg_r: { position: [-0.095, 0.93, 0] },
  briefcase: { position: [-0.286, 0.73, 0.005] },
};

export function preloadPropAssets(): void {
  useGLTF.preload(PROP_HERO_PATHS.copBezel);
  useGLTF.preload(PROP_HERO_PATHS.fob340);
  useGLTF.preload(PROP_HERO_PATHS.buttonRound);
  useGLTF.preload(PROP_HERO_PATHS.buttonSquare);
  useGLTF.preload(PROP_HERO_PATHS.corporateFigure);
  useGLTF.preload(PROP_HERO_PATHS.stretcher);
}

/* ───────────────────────── fallbacks (rendered only if a GLB fails to load) ───────────────────────── */

function stdMat(color: string, metalness = 0, roughness = 0.5, emissive?: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    emissive: emissive ?? '#000000',
  });
}

function createCopBezelFallback(): THREE.Group {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.032), stdMat('#b8bcc2', 0.9, 0.28));
  frame.position.z = 0.016;
  g.add(frame);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.099, 0.004), stdMat('#0b1118', 0.2, 0.08));
  screen.position.set(0, 0.245, 0.03);
  g.add(screen);
  const slotMat = stdMat('#14171a', 0.4, 0.5);
  for (let i = 0; i < 7; i += 1) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.006, 0.004), slotMat);
    slot.position.set(0, -0.165 - i * 0.0125, 0.031);
    g.add(slot);
  }
  return g;
}

function createFob340Fallback(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 0.018), stdMat('#9aa0a6', 0.9, 0.32));
  body.position.z = 0.009;
  g.add(body);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.086, 0.004), stdMat('#0b1118', 0.18, 0.06));
  screen.position.set(0, 0.056, 0.017);
  g.add(screen);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.086, 0.003), stdMat('#b0b4b9', 0.95, 0.4));
  plate.position.set(0, -0.052, 0.0185);
  g.add(plate);
  const collarMat = stdMat('#c4c8cc', 0.95, 0.22);
  const capMat = stdMat('#7b8086', 0.85, 0.26);
  const haloMat = stdMat('#3d8fa8', 0, 0.3, '#1f7aad');
  for (const x of [-0.026, 0.026]) {
    const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.0108, 0.0108, 0.002, 24), haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(x, -0.052, 0.0208);
    g.add(halo);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.003, 24), collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(x, -0.052, 0.0212);
    g.add(collar);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0078, 0.0078, 0.006, 24), capMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(x, -0.052, 0.0225);
    g.add(cap);
  }
  return g;
}

function createButtonRoundFallback(): THREE.Group {
  const g = new THREE.Group();
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.011, 32), stdMat('#bcc1c6', 0.95, 0.22));
  collar.rotation.x = Math.PI / 2;
  collar.position.z = 0.0055;
  g.add(collar);
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.0149, 0.0011, 10, 32),
    stdMat('#4ab8ea', 0, 0.3, '#1e94f2'),
  );
  halo.position.z = 0.007;
  g.add(halo);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0136, 0.0136, 0.0115, 32), stdMat('#8c9197', 0.88, 0.26));
  cap.rotation.x = Math.PI / 2;
  cap.position.z = 0.00875;
  g.add(cap);
  return g;
}

function createButtonSquareFallback(): THREE.Group {
  const g = new THREE.Group();
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.011), stdMat('#bcc1c6', 0.95, 0.22));
  collar.position.z = 0.0055;
  g.add(collar);
  const halo = new THREE.Mesh(new THREE.BoxGeometry(0.0312, 0.0312, 0.0026), stdMat('#4ab8ea', 0, 0.3, '#1e94f2'));
  halo.position.z = 0.0055;
  g.add(halo);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.0272, 0.0272, 0.0115), stdMat('#8c9197', 0.88, 0.26));
  cap.position.z = 0.00875;
  g.add(cap);
  return g;
}

function createStretcherFallback(): THREE.Group {
  const g = new THREE.Group();
  const steel = stdMat('#c7cbce', 0.38, 0.38);
  const fabric = stdMat('#809ea9', 0, 0.86);
  const pillowMat = stdMat('#dbd9d1', 0, 0.9);
  const rubber = stdMat('#0e0f11', 0, 0.8);
  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  addBox(0.74, 0.055, 2.02, 0, 0.665, 0, steel);
  addBox(0.7, 0.115, 1.9, 0, 0.74, 0, fabric);
  addBox(0.46, 0.07, 0.3, 0, 0.822, -0.72, pillowMat);
  addBox(0.79, 0.405, 0.045, 0, 0.772, 1.0275, steel);
  addBox(0.79, 0.365, 0.045, 0, 0.752, -1.0275, steel);
  addBox(0.23, 0.2, 0.3, 0, 0.39, 0, steel);
  addBox(0.62, 0.048, 0.05, 0, 0.258, 0, steel);
  for (const sx of [-1, 1]) {
    addBox(0.045, 0.056, 1.78, sx * 0.3, 0.262, 0, steel);
    for (const sz of [-1, 1]) {
      addBox(0.036, 0.034, 0.68, sx * 0.382, 0.925, sz * 0.47, steel);
      addBox(0.034, 0.028, 0.68, sx * 0.382, 0.8, sz * 0.47, steel);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.038, 20), rubber);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx * 0.3, 0.064, sz * 0.8);
      g.add(wheel);
    }
  }
  return g;
}

/* ───────────────────────── merged asset rendering (1 draw call per asset) ───────────────────────── */

/**
 * One shared PBR material for every merged prop. Per-vertex attributes carry the
 * exact baseColor, roughness, metalness and emissive of each source GLB material,
 * so all child meshes can be merged into a single draw call without changing
 * geometry or the rendered material response.
 */
const MERGED_PROP_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  vertexColors: true,
  metalness: 1,
  roughness: 1,
});

MERGED_PROP_MATERIAL.onBeforeCompile = (shader) => {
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
MERGED_PROP_MATERIAL.customProgramCacheKey = () => 'prop-asset-vertex-pbr-v1';

const MERGED_GEOMETRY_CACHE = new WeakMap<THREE.Object3D, THREE.BufferGeometry>();

function encodeMaterialAttribute(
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

function getMergedAssetGeometry(scene: THREE.Object3D): THREE.BufferGeometry {
  const cached = MERGED_GEOMETRY_CACHE.get(scene);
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
    const material = sourceMaterial as THREE.MeshStandardMaterial;
    const color = material.color ?? new THREE.Color(1, 1, 1);
    const emissive = material.emissive ?? new THREE.Color(0, 0, 0);
    const emissiveIntensity = material.emissiveIntensity ?? 1;
    const roughness = material.roughness ?? 0.5;
    const metalness = material.metalness ?? 0;

    encodeMaterialAttribute(geometry, 'color', 3, (out, o) => {
      out[o] = color.r;
      out[o + 1] = color.g;
      out[o + 2] = color.b;
    });
    encodeMaterialAttribute(geometry, 'aRoughness', 1, (out, o) => {
      out[o] = roughness;
    });
    encodeMaterialAttribute(geometry, 'aMetalness', 1, (out, o) => {
      out[o] = metalness;
    });
    encodeMaterialAttribute(geometry, 'aEmissive', 3, (out, o) => {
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
    throw new Error('Prop asset contains no visible meshes');
  }

  const needsNonIndexed = pieces.some((g) => g.index === null);
  const normalized = needsNonIndexed
    ? pieces.map((g) => (g.index ? g.toNonIndexed() : g))
    : pieces;

  const merged = mergeGeometries(normalized, false);
  for (const piece of pieces) piece.dispose();
  if (!merged) {
    throw new Error('Failed to merge prop asset geometries');
  }

  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  MERGED_GEOMETRY_CACHE.set(scene, merged);
  return merged;
}

function LoadedProp({ url, position, rotation, scale }: PropAssetProps & { url: string }) {
  const gltf = useGLTF(url);
  const geometry = useMemo(() => getMergedAssetGeometry(gltf.scene), [gltf.scene]);
  const object = useMemo(() => {
    const mesh = new THREE.Mesh(geometry, MERGED_PROP_MATERIAL);
    mesh.name = 'prop_merged';
    return mesh;
  }, [geometry]);
  return <primitive object={object} position={position} rotation={rotation} scale={scale} />;
}

interface BoundaryProps {
  fallback: ReactNode;
  children?: ReactNode;
}

interface BoundaryState {
  failed: boolean;
}

class PropErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  componentDidCatch(): void {
    // The procedural fallback below is the recovery path.
  }

  render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function PropAsset({
  url,
  fallback,
  position,
  rotation,
  scale,
}: PropAssetProps & { url: string; fallback: ReactNode }) {
  return (
    <PropErrorBoundary
      fallback={
        <group position={position} rotation={rotation} scale={scale}>
          {fallback}
        </group>
      }
    >
      <Suspense fallback={null}>
        <LoadedProp url={url} position={position} rotation={rotation} scale={scale} />
      </Suspense>
    </PropErrorBoundary>
  );
}

function FallbackPrimitive({ object }: { object: THREE.Object3D }) {
  return <primitive object={object} />;
}

function CopBezelFallback() {
  const object = useMemo(createCopBezelFallback, []);
  return <FallbackPrimitive object={object} />;
}

function Fob340Fallback() {
  const object = useMemo(createFob340Fallback, []);
  return <FallbackPrimitive object={object} />;
}

function ButtonRoundFallback() {
  const object = useMemo(createButtonRoundFallback, []);
  return <FallbackPrimitive object={object} />;
}

function ButtonSquareFallback() {
  const object = useMemo(createButtonSquareFallback, []);
  return <FallbackPrimitive object={object} />;
}

function StretcherFallback() {
  const object = useMemo(createStretcherFallback, []);
  return <FallbackPrimitive object={object} />;
}

export function CopBezelAsset(p: PropAssetProps) {
  return (
    <PropAsset
      url={PROP_HERO_PATHS.copBezel}
      fallback={<CopBezelFallback />}
      position={p.position}
      rotation={p.rotation}
      scale={p.scale}
    />
  );
}

export function Fob340Asset(p: PropAssetProps) {
  return (
    <PropAsset
      url={PROP_HERO_PATHS.fob340}
      fallback={<Fob340Fallback />}
      position={p.position}
      rotation={p.rotation}
      scale={p.scale}
    />
  );
}

export function ButtonRoundAsset(p: PropAssetProps) {
  return (
    <PropAsset
      url={PROP_HERO_PATHS.buttonRound}
      fallback={<ButtonRoundFallback />}
      position={p.position}
      rotation={p.rotation}
      scale={p.scale}
    />
  );
}

export function ButtonSquareAsset(p: PropAssetProps) {
  return (
    <PropAsset
      url={PROP_HERO_PATHS.buttonSquare}
      fallback={<ButtonSquareFallback />}
      position={p.position}
      rotation={p.rotation}
      scale={p.scale}
    />
  );
}

export function StretcherAsset(p: PropAssetProps) {
  return (
    <PropAsset
      url={PROP_HERO_PATHS.stretcher}
      fallback={<StretcherFallback />}
      position={p.position}
      rotation={p.rotation}
      scale={p.scale}
    />
  );
}

/* ───────────────────────── corporate editorial figure ───────────────────────── */

const FIGURE_PART_SET: ReadonlySet<string> = new Set(FIGURE_PART_NAMES);

function extractFigureGeometries(scene: THREE.Object3D): Record<FigurePartName, THREE.BufferGeometry> {
  const found: Partial<Record<FigurePartName, THREE.BufferGeometry>> = {};
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const key = (mesh.name || mesh.parent?.name) as FigurePartName;
    if (FIGURE_PART_SET.has(key) && !found[key]) {
      found[key] = mesh.geometry;
    }
  });
  for (const name of FIGURE_PART_NAMES) {
    if (!found[name]) {
      found[name] = new THREE.BoxGeometry(0.05, 0.05, 0.05);
    }
  }
  return found as Record<FigurePartName, THREE.BufferGeometry>;
}

export function useCorporateFigureGeometries(): Record<FigurePartName, THREE.BufferGeometry> {
  const gltf = useGLTF(PROP_HERO_PATHS.corporateFigure);
  return useMemo(() => extractFigureGeometries(gltf.scene), [gltf.scene]);
}
