import * as THREE from 'three';
import type { WorldId } from '../../worlds';
import { hairlineRoughness, makeSurface, shopInterior, skyBackdrop, type SurfaceSpec } from './textures';

export interface Palette {
  floor: SurfaceSpec;
  floorM: number; // metres per texture repeat
  wall: SurfaceSpec;
  wallM: number;
  wallNormal?: boolean;
  ceiling: string;
  accent: { color: string; metal: number; rough: number };
  trim: string;
  cove: string;
  coveI: number;
  core: SurfaceSpec | null; // portal wall cladding (null = same as wall)
  sky: 'day' | 'warm';
  sun: { color: string; intensity: number; dir: [number, number, number] };
  hemi: [string, string, number];
  bg: string;
  env: number;
}

export const PALETTES: Record<WorldId, Palette> = {
  office: {
    floor: { kind: 'limestone', base: '#c4b49b', tileX: 512, tileY: 256, joint: '#8f8069', rough: [0.12, 0.26], seed: 3 },
    floorM: 2.4,
    wall: { kind: 'limestone', base: '#d5c8b0', tileX: 512, tileY: 384, joint: '#ab9d85', rough: [0.62, 0.74], seed: 9, size: 512 },
    wallM: 2.4,
    ceiling: '#f2eee6',
    accent: { color: '#8a6845', metal: 0.85, rough: 0.34 },
    trim: '#3a332c',
    cove: '#ffe2b4', coveI: 2.4,
    core: { kind: 'marble', base: '#6f665d', tileX: 256, tileY: 512, joint: '#3e3833', rough: [0.14, 0.24], seed: 21, size: 512 },
    sky: 'day',
    sun: { color: '#ffeacc', intensity: 3.2, dir: [8, 7, 3] },
    hemi: ['#f3ece2', '#6d6255', 0.28],
    bg: '#efe9df',
    env: 0.62,
  },
  hospital: {
    floor: { kind: 'vinyl', base: '#d9e2df', tileX: 0, tileY: 0, joint: '#c4cfcc', rough: [0.38, 0.46], seed: 5 },
    floorM: 3,
    wall: { kind: 'plaster', base: '#eef2f1', tileX: 0, tileY: 0, joint: '#e0e6e5', rough: [0.7, 0.8], seed: 4, size: 256 },
    wallM: 3,
    ceiling: '#f6f8f8',
    accent: { color: '#1f7f79', metal: 0.1, rough: 0.45 },
    trim: '#56656a',
    cove: '#eef9ff', coveI: 2.2,
    core: { kind: 'plaster', base: '#dde6e4', tileX: 256, tileY: 512, joint: '#c3cfcd', rough: [0.5, 0.6], seed: 8, size: 512 },
    sky: 'day',
    sun: { color: '#f6f8ff', intensity: 2.4, dir: [7, 9, 3] },
    hemi: ['#f2f7f8', '#8a9a9a', 0.6],
    bg: '#eef2f1',
    env: 0.7,
  },
  hotel: {
    floor: { kind: 'marble', base: '#cbbca6', tileX: 341, tileY: 341, joint: '#9e8f79', rough: [0.14, 0.24], seed: 13 },
    floorM: 2.7,
    wall: { kind: 'limestone', base: '#cdbb9f', tileX: 512, tileY: 512, joint: '#a99779', rough: [0.6, 0.72], seed: 17, size: 512 },
    wallM: 2.6,
    ceiling: '#2c2622',
    accent: { color: '#b69767', metal: 0.88, rough: 0.3 },
    trim: '#4a3322',
    cove: '#ffc98a', coveI: 2.8,
    core: { kind: 'walnut', base: '#5b3b26', tileX: 128, tileY: 0, joint: '#2c1a10', rough: [0.42, 0.56], seed: 23, size: 512 },
    sky: 'warm',
    sun: { color: '#ffe0b8', intensity: 1.9, dir: [-7, 8, 5] },
    hemi: ['#ffe9cf', '#3d2f25', 0.42],
    bg: '#2c2622',
    env: 0.55,
  },
  mall: {
    floor: { kind: 'terrazzo', base: '#cdc2b0', tileX: 256, tileY: 256, joint: '#a3967f', rough: [0.14, 0.26], seed: 31 },
    floorM: 2.4,
    wall: { kind: 'plaster', base: '#f1eee8', tileX: 0, tileY: 0, joint: '#e4dfd6', rough: [0.72, 0.82], seed: 2, size: 256 },
    wallM: 4,
    ceiling: '#f4f2ee',
    accent: { color: '#3c4148', metal: 0.75, rough: 0.38 },
    trim: '#2b2e33',
    cove: '#fff1d6', coveI: 2.3,
    core: null,
    sky: 'day',
    sun: { color: '#fff4e2', intensity: 2.7, dir: [6, 11, 5] },
    hemi: ['#f7f3ec', '#8c857a', 0.55],
    bg: '#f2efe9',
    env: 0.7,
  },
  transit: {
    floor: { kind: 'granite', base: '#b8bbbc', tileX: 256, tileY: 256, joint: '#8f9395', rough: [0.3, 0.42], seed: 37 },
    floorM: 2.4,
    wall: { kind: 'plaster', base: '#dfe3e6', tileX: 256, tileY: 1024, joint: '#c3c9cd', rough: [0.4, 0.5], seed: 6, size: 512 },
    wallM: 4.8,
    ceiling: '#eef1f3',
    accent: { color: '#9aa3aa', metal: 0.9, rough: 0.3 },
    trim: '#2e3439',
    cove: '#f2f8ff', coveI: 2.2,
    core: null,
    sky: 'day',
    sun: { color: '#f8f6f0', intensity: 2.5, dir: [8, 12, 6] },
    hemi: ['#f1f5f8', '#7e868c', 0.6],
    bg: '#e6eaec',
    env: 0.68,
  },
  cargo: {
    floor: { kind: 'epoxy', base: '#8f9496', tileX: 512, tileY: 512, joint: '#6f7476', rough: [0.34, 0.5], seed: 41 },
    floorM: 6,
    wall: { kind: 'concrete', base: '#a7a8a4', tileX: 256, tileY: 128, joint: '#8a8b87', rough: [0.82, 0.92], seed: 43, size: 512 },
    wallM: 3.2,
    ceiling: '#5d6164',
    accent: { color: '#e3b10f', metal: 0.2, rough: 0.5 },
    trim: '#2c2f31',
    cove: '#f6f2e6', coveI: 2.6,
    core: { kind: 'concrete', base: '#9b9d99', tileX: 0, tileY: 0, joint: '#888', rough: [0.85, 0.95], seed: 47, size: 512 },
    sky: 'day',
    sun: { color: '#fff7ea', intensity: 2.4, dir: [7, 10, 6] },
    hemi: ['#e9ecee', '#5f6466', 0.62],
    bg: '#c9cbc8',
    env: 0.6,
  },
};

let shared: { hairline: THREE.CanvasTexture } | null = null;
function sharedTex() {
  shared ??= { hairline: hairlineRoughness() };
  return shared;
}

export interface WorldMaterials {
  mats: Record<string, THREE.Material>;
  uv: Record<string, number>;
  dispose: () => void;
}

/** One material set per world; textures are disposed on world switch (≤ 24 live textures). */
export function worldMaterials(world: WorldId): WorldMaterials {
  const p = PALETTES[world];
  const floor = makeSurface(p.floor, true);
  const wall = makeSurface(p.wall, false);
  const core = p.core ? makeSurface(p.core, false) : null;
  const sky = skyBackdrop(p.sky);
  const shopTex = world === 'mall' ? shopInterior() : null;
  const { hairline } = sharedTex();
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const mats: Record<string, THREE.Material> = {
    floor: std({ map: floor.map, roughness: (p.floor.rough[0] + p.floor.rough[1]) / 2, normalMap: floor.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), metalness: 0, envMapIntensity: 0.9 }),
    wall: std({ map: wall.map, roughness: (p.wall.rough[0] + p.wall.rough[1]) / 2, metalness: 0 }),
    core: std({ map: (core ?? wall).map, roughness: ((p.core ?? p.wall).rough[0] + (p.core ?? p.wall).rough[1]) / 2, metalness: 0 }),
    ceiling: std({ color: p.ceiling, roughness: 0.9, metalness: 0 }),
    accent: std({ color: p.accent.color, metalness: p.accent.metal, roughness: p.accent.rough }),
    trim: std({ color: p.trim, roughness: 0.55, metalness: 0.2 }),
    reveal: std({ color: '#141416', roughness: 0.9, metalness: 0 }),
    steel: std({ color: '#c9cdd1', metalness: 1, roughness: 0.32, roughnessMap: hairline }),
    darkSteel: std({ color: '#3a3d42', metalness: 0.9, roughness: 0.36 }),
    mirror: std({ color: '#d7dade', metalness: 1, roughness: 0.06 }),
    glass: std({ color: '#c8d9e2', metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.4 }),
    cove: new THREE.MeshStandardMaterial({ color: p.cove, emissive: p.cove, emissiveIntensity: p.coveI, roughness: 1 }),
    sky: new THREE.MeshBasicMaterial({ map: sky, toneMapped: false, fog: false }),
    ao: new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    rubber: std({ color: '#1b1c1e', roughness: 0.8, metalness: 0 }),
    yellow: std({ color: '#e7b416', roughness: 0.48, metalness: 0.1 }),
    shaft: std({ color: '#8c8f91', roughness: 0.92, metalness: 0 }),
    shop: new THREE.MeshBasicMaterial({ color: '#ffffff', map: shopTex, toneMapped: true }),
    panel: std({ color: world === 'hospital' ? '#c9d6d3' : '#9a8f80', roughness: 0.45, metalness: 0 }),
    leaf: std({ color: '#47643a', roughness: 0.7, metalness: 0 }),
  };
  return {
    mats,
    uv: { floor: p.floorM, wall: p.wallM, core: p.core ? 2.4 : p.wallM },
    dispose: () => {
      Object.values(mats).forEach((m) => m.dispose());
      [floor.map, floor.roughnessMap, floor.normalMap, wall.map, wall.roughnessMap, core?.map, core?.roughnessMap, sky, shopTex].forEach((t) => t?.dispose());
    },
  };
}
