import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { computeEscalatorLengthMm, getEscalatorModel, outerWidthForStepWidth } from '../../data/catalog';
import { mergeBoxes } from '../utils/batch';
import type { BoxSpec } from '../utils/batch';
import type { EscalatorConfig } from '../../types/sjec';

type ThemeKey = 'office' | 'mall' | 'hospital' | 'hotel' | 'transit' | 'cargo';

interface Theme {
  wall: string;
  wallAccent: string;
  floor: string;
  ceiling: string;
  trim: string;
  metal: string;
  accent: string;
  light: string;
  cove: string;
  roughness: number;
  metalness: number;
}

const THEMES: Record<ThemeKey, Theme> = {
  office: { wall: '#d7cfc1', wallAccent: '#b9ad9a', floor: '#c9c1b4', ceiling: '#efeae0', trim: '#6e5b46', metal: '#8b7b68', accent: '#c8102e', light: '#fff1d8', cove: '#ffe3b0', roughness: 0.72, metalness: 0.04 },
  mall: { wall: '#e6e1d8', wallAccent: '#bfc6c9', floor: '#d4cec4', ceiling: '#f1eee7', trim: '#5b5d61', metal: '#a9afb4', accent: '#c9a227', light: '#fff7e6', cove: '#ffe8bd', roughness: 0.62, metalness: 0.05 },
  hospital: { wall: '#e5eeec', wallAccent: '#c2d2d0', floor: '#ccd9d6', ceiling: '#f0f6f4', trim: '#7e9092', metal: '#b8c5c6', accent: '#2a8c86', light: '#f2fbf8', cove: '#dbf7f0', roughness: 0.58, metalness: 0.08 },
  hotel: { wall: '#2f2822', wallAccent: '#43362b', floor: '#756a5c', ceiling: '#241f1b', trim: '#b58c4a', metal: '#9c7c45', accent: '#c9a766', light: '#ffd7a1', cove: '#ffbf73', roughness: 0.52, metalness: 0.18 },
  transit: { wall: '#b3bbc1', wallAccent: '#7d8790', floor: '#b4b9bc', ceiling: '#d7dde1', trim: '#3e464d', metal: '#aab3b9', accent: '#d9a400', light: '#f2f7ff', cove: '#dcecff', roughness: 0.5, metalness: 0.22 },
  cargo: { wall: '#777a7c', wallAccent: '#5d6062', floor: '#888a89', ceiling: '#646769', trim: '#2f3234', metal: '#9ca0a2', accent: '#e0aa00', light: '#f7f0df', cove: '#fff1c6', roughness: 0.88, metalness: 0.04 },
};

const floorTextureCache = new Map<string, THREE.CanvasTexture>();
function getFloorTexture(theme: ThemeKey): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (floorTextureCache.has(theme)) return floorTextureCache.get(theme)!;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const cols: Record<ThemeKey, [string, string, string]> = {
    office: ['#c9c0b1', '#bfb5a5', '#d2cabd'],
    mall: ['#d6d0c5', '#cbc4b8', '#dcd6cc'],
    hospital: ['#ccd9d6', '#c2d1ce', '#d4e0dd'],
    hotel: ['#6d6254', '#5f5549', '#786d5e'],
    transit: ['#b4b9bc', '#a9afb2', '#bdc2c4'],
    cargo: ['#888a89', '#7e8080', '#929493'],
  };
  const [a, b, d] = cols[theme];
  ctx.fillStyle = a;
  ctx.fillRect(0, 0, 512, 512);
  const tile = 128;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? b : d;
      ctx.globalAlpha = 0.35 + ((x * 7 + y * 13) % 5) * 0.03;
      ctx.fillRect(x * tile + 2, y * tile + 2, tile - 4, tile - 4);
    }
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(30,30,30,0.18)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(i * tile, 0); ctx.lineTo(i * tile, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * tile); ctx.lineTo(512, i * tile); ctx.stroke();
  }
  for (let i = 0; i < 500; i++) {
    const v = 40 + ((i * 37) % 70);
    ctx.fillStyle = `rgba(${v},${v},${v},0.045)`;
    ctx.fillRect((i * 97) % 512, (i * 53) % 512, 2 + (i % 4), 2 + (i % 3));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.repeat.set(7, 7);
  floorTextureCache.set(theme, tex);
  return tex;
}

// ── Static geometry batching ─────────────────────────────────────────────
// All room architecture is static boxes; we bucket them per material and
// merge each bucket into a single BufferGeometry (one draw call per material).

type MatKey = 'wall' | 'accent' | 'floor' | 'ceiling' | 'trim' | 'metal' | 'accentPaint' | 'light' | 'cove' | 'glass' | 'dark';
type GeoMap = Partial<Record<MatKey, THREE.BufferGeometry>>;
type Buckets = Record<MatKey, BoxSpec[]>;

function emptyBuckets(): Buckets {
  return { wall: [], accent: [], floor: [], ceiling: [], trim: [], metal: [], accentPaint: [], light: [], cove: [], glass: [], dark: [] };
}

function add(b: Buckets, key: MatKey, size: [number, number, number], pos: [number, number, number], rot?: [number, number, number]) {
  b[key].push({ size, pos, rot });
}

function finalize(b: Buckets): GeoMap {
  const geos: GeoMap = {};
  for (const key of Object.keys(b) as MatKey[]) {
    if (b[key].length > 0) geos[key] = mergeBoxes(b[key]);
  }
  return geos;
}

interface BuiltRoom {
  geos: GeoMap;
  core: THREE.BufferGeometry | null;
}

function buildEscalatorRoom(config: EscalatorConfig): BuiltRoom {
  const spec = getEscalatorModel(config.modelId);
  const isWalk = spec.id === 'FEW';
  const riseM = isWalk ? 0 : Math.max(0, config.riseMm / 1000);
  const lengthM = isWalk ? Math.max(6, Math.min(24, config.riseMm / 1000)) : Math.max(6, computeEscalatorLengthMm(config.modelId, config.riseMm) / 1000);
  const halfL = lengthM / 2;
  const slabY = isWalk ? 0 : Math.max(2.2, Math.min(9.5, riseM));
  const slabEdgeZ = -halfL;
  const roomX = 12;
  const roomZ = 16;
  const ceilY = 11.6;
  const holeHalfW = outerWidthForStepWidth(config.modelId, config.stepWidthMm) / 2000 + 0.28;
  const holeHalfL = halfL + 1.15;
  const pitFloorY = -1.28;
  const hasSlab = !isWalk && slabEdgeZ > -roomZ + 0.5;

  const b = emptyBuckets();

  // floor built around escalator pit opening
  add(b, 'floor', [roomX - holeHalfW, 0.04, roomZ * 2], [-(roomX + holeHalfW) / 2, -0.02, 0]);
  add(b, 'floor', [roomX - holeHalfW, 0.04, roomZ * 2], [(roomX + holeHalfW) / 2, -0.02, 0]);
  add(b, 'floor', [holeHalfW * 2, 0.04, roomZ - holeHalfL], [0, -0.02, (roomZ + holeHalfL) / 2]);
  add(b, 'floor', [holeHalfW * 2, 0.04, roomZ - holeHalfL], [0, -0.02, -(roomZ + holeHalfL) / 2]);

  // pit walls + pit base
  const pitH = Math.abs(pitFloorY) - 0.04;
  const pitMidY = (pitFloorY - 0.04) / 2;
  add(b, 'dark', [0.12, pitH, holeHalfL * 2], [-holeHalfW, pitMidY, 0]);
  add(b, 'dark', [0.12, pitH, holeHalfL * 2], [holeHalfW, pitMidY, 0]);
  add(b, 'dark', [holeHalfW * 2, pitH, 0.12], [0, pitMidY, -holeHalfL]);
  add(b, 'dark', [holeHalfW * 2, pitH, 0.12], [0, pitMidY, holeHalfL]);
  add(b, 'accent', [holeHalfW * 2, 0.06, holeHalfL * 2], [0, pitFloorY, 0]);

  // ceiling (thin slab replaces the old plane) + coffers
  add(b, 'ceiling', [roomX * 2, 0.05, roomZ * 2], [0, ceilY, 0]);
  for (const z of [-8, -3, 2, 7]) {
    add(b, 'ceiling', [roomX * 1.8, 0.18, 0.28], [0, ceilY - 0.12, z]);
    add(b, 'light', [roomX * 1.45, 0.04, 0.16], [0, ceilY - 0.23, z]);
  }
  for (const x of [-7, -3.5, 0, 3.5, 7]) {
    add(b, 'accent', [0.14, 0.5, roomZ * 1.92], [x, ceilY - 0.32, 0]);
  }

  // side + end walls
  add(b, 'wall', [0.3, ceilY, roomZ * 2], [-roomX, ceilY / 2, 0]);
  add(b, 'wall', [0.3, ceilY, roomZ * 2], [roomX, ceilY / 2, 0]);
  add(b, 'wall', [roomX * 2, ceilY, 0.3], [0, ceilY / 2, -roomZ]);
  add(b, 'wall', [roomX * 2, ceilY, 0.3], [0, ceilY / 2, roomZ]);

  // skirting and shadow reveals
  add(b, 'trim', [roomX * 2, 0.16, 0.1], [0, 0.08, roomZ - 0.16]);
  add(b, 'trim', [roomX * 2, 0.16, 0.1], [0, 0.08, -roomZ + 0.16]);
  add(b, 'trim', [0.1, 0.16, roomZ * 2], [-roomX + 0.16, 0.08, 0]);
  add(b, 'trim', [0.1, 0.16, roomZ * 2], [roomX - 0.16, 0.08, 0]);

  // upper mezzanine slab for inclined escalators
  if (hasSlab) {
    add(b, 'floor', [roomX * 2, 0.26, Math.max(0.4, slabEdgeZ + roomZ)], [0, slabY - 0.13, (slabEdgeZ - roomZ) / 2]);
    add(b, 'accent', [roomX * 2, 0.42, 0.18], [0, slabY - 0.2, slabEdgeZ]);
    add(b, 'cove', [roomX * 2, 0.05, 0.04], [0, slabY - 0.07, slabEdgeZ + 0.1]);
    // glass guardrails either side of escalator opening
    for (const side of [-1, 1]) {
      const inner = 1.45;
      const outer = roomX - 0.1;
      const w = outer - inner;
      const cx = side * (inner + w / 2);
      add(b, 'glass', [w, 1.1, 0.03], [cx, slabY + 0.55, slabEdgeZ + 0.04]);
      add(b, 'metal', [w, 0.045, 0.05], [cx, slabY + 1.13, slabEdgeZ + 0.04]);
      add(b, 'metal', [0.05, 1.1, 0.06], [side * inner, slabY + 0.55, slabEdgeZ + 0.04]);
    }
  }

  // wall storefront bays / facade rhythm (glass planes → thin boxes)
  const bayLift = slabY > 3 ? 0.6 : 0;
  for (const z of [-10, -5, 0, 5, 10]) {
    add(b, 'accent', [0.1, 3.6, 3.2], [-roomX + 0.26, 4.2 + bayLift, z]);
    add(b, 'accent', [0.1, 3.6, 3.2], [roomX - 0.26, 4.2 + bayLift, z]);
    add(b, 'glass', [0.02, 2.4, 2.6], [-roomX + 0.34, 4.7 + bayLift, z]);
    add(b, 'glass', [0.02, 2.4, 2.6], [roomX - 0.34, 4.7 + bayLift, z]);
  }

  // end wall feature panels
  add(b, 'accent', [10, 3.2, 0.12], [0, 2.5, -roomZ + 0.25]);
  add(b, 'cove', [9.2, 0.08, 0.08], [0, 2.5, -roomZ + 0.34]);
  add(b, 'accent', [12, 2.6, 0.12], [0, 1.6, roomZ - 0.25]);
  add(b, 'accentPaint', [0.08, 2.2, 0.08], [-6, 1.6, roomZ - 0.33]);
  add(b, 'accentPaint', [0.08, 2.2, 0.08], [6, 1.6, roomZ - 0.33]);

  // corner columns
  for (const x of [-roomX + 0.35, roomX - 0.35]) {
    for (const z of [-roomZ + 0.35, roomZ - 0.35]) {
      add(b, 'trim', [0.55, ceilY, 0.55], [x, ceilY / 2, z]);
    }
  }

  return { geos: finalize(b), core: null };
}

function buildElevatorRoom(themeKey: ThemeKey): BuiltRoom {
  const roomX = 6;
  const roomZmin = -5;
  const roomZmax = 9;
  const roomY = 4.4;
  const coreHalf = 1.62;
  const coreDepthBack = -1.55;
  const coreDepthFront = 1.58;

  const b = emptyBuckets();

  // floor + ceiling (thin slabs replace the old planes)
  add(b, 'floor', [roomX * 2, 0.04, roomZmax - roomZmin], [0, -0.02, 2]);
  add(b, 'ceiling', [roomX * 2, 0.04, roomZmax - roomZmin], [0, roomY, 2]);

  // side walls, front wall behind camera, back wall
  add(b, 'wall', [0.25, roomY, 14], [-roomX, roomY / 2, 2]);
  add(b, 'wall', [0.25, roomY, 14], [roomX, roomY / 2, 2]);
  add(b, 'wall', [roomX * 2, roomY, 0.25], [0, roomY / 2, roomZmax]);
  add(b, 'wall', [roomX * 2, roomY, 0.25], [0, roomY / 2, roomZmin]);

  // feature back wall panel behind lift core
  add(b, 'accent', [8.8, 3.4, 0.12], [0, 2.1, roomZmin + 0.2]);
  add(b, 'cove', [8.0, 0.07, 0.08], [0, 3.45, roomZmin + 0.28]);

  // skirting
  add(b, 'trim', [roomX * 2, 0.14, 0.08], [0, 0.07, roomZmin + 0.16]);
  add(b, 'trim', [roomX * 2, 0.14, 0.08], [0, 0.07, roomZmax - 0.16]);
  add(b, 'trim', [0.08, 0.14, 14], [-roomX + 0.16, 0.07, 2]);
  add(b, 'trim', [0.08, 0.14, 14], [roomX - 0.16, 0.07, 2]);

  // elevator core cladding wrap (kept separate: xray-transparent material)
  const coreBoxes: BoxSpec[] = [
    { size: [0.14, roomY, coreDepthFront - coreDepthBack], pos: [-coreHalf, roomY / 2, (coreDepthBack + coreDepthFront) / 2] },
    { size: [0.14, roomY, coreDepthFront - coreDepthBack], pos: [coreHalf, roomY / 2, (coreDepthBack + coreDepthFront) / 2] },
    { size: [coreHalf * 2 + 0.28, roomY, 0.16], pos: [0, roomY / 2, coreDepthBack] },
    { size: [coreHalf * 2 + 0.28, roomY - 2.48, 0.18], pos: [0, (roomY + 2.48) / 2, coreDepthFront] },
  ];
  // vertical corner reveal trims (merged into the trim bucket)
  add(b, 'trim', [0.035, roomY, 0.035], [-coreHalf, roomY / 2, coreDepthFront + 0.09]);
  add(b, 'trim', [0.035, roomY, 0.035], [coreHalf, roomY / 2, coreDepthFront + 0.09]);

  // scenario-specific architecture
  if (themeKey === 'office') {
    // linear cove ceiling
    for (const z of [-1.2, 0.2, 1.6, 3.0, 4.4, 5.8, 7.2]) {
      add(b, 'accent', [11.2, 0.12, 0.16], [0, roomY - 0.14, z]);
      add(b, 'cove', [10.6, 0.035, 0.09], [0, roomY - 0.22, z]);
    }
    // bronze mullions
    for (const x of [-4.8, -3.4, -2.1, 2.1, 3.4, 4.8]) {
      add(b, 'trim', [0.07, roomY, 0.08], [x, roomY / 2, roomZmin + 0.34]);
    }
    // travertine wall dados
    add(b, 'accent', [0.08, 1.1, 13.4], [-roomX + 0.2, 0.55, 2]);
    add(b, 'accent', [0.08, 1.1, 13.4], [roomX - 0.2, 0.55, 2]);
    // reception console silhouette
    add(b, 'trim', [2.2, 0.95, 0.65], [-3.9, 0.48, 4.6]);
    add(b, 'metal', [2.28, 0.08, 0.72], [-3.9, 0.99, 4.6]);
  }

  if (themeKey === 'hospital') {
    // corridor ceiling troffers
    for (const z of [-3.5, -1.5, 0.5, 2.5, 4.5, 6.5]) {
      add(b, 'light', [2.6, 0.06, 0.8], [0, roomY - 0.06, z]);
      add(b, 'metal', [2.9, 0.03, 1.06], [0, roomY - 0.02, z]);
    }
    // stainless crash rails both sides
    for (const x of [-roomX + 0.26, roomX - 0.26]) {
      add(b, 'metal', [0.06, 0.12, 12.8], [x, 1.0, 2]);
      add(b, 'trim', [0.06, 0.06, 12.8], [x, 0.25, 2]);
    }
    // sanitization alcove accent
    add(b, 'accent', [1.5, 2.2, 0.1], [4.3, 1.4, 3.6]);
    add(b, 'metal', [1.2, 0.08, 0.12], [4.3, 2.55, 3.52]);
  }

  if (themeKey === 'hotel') {
    // fluted walnut panels
    for (let i = 0; i < 11; i++) {
      add(b, 'accent', [0.16, 3.4, 0.08], [-roomX + 0.23, 2.05, -5 + i]);
    }
    for (const x of [-4.2, -2.8, 2.8, 4.2]) {
      add(b, 'metal', [0.42, 0.72, 0.05], [x, 2.35, roomZmin + 0.35]);
      add(b, 'cove', [0.24, 0.46, 0.02], [x, 2.35, roomZmin + 0.4]);
    }
    // brass ceiling ribbons
    for (const z of [-1.0, 1.2, 3.4, 5.6, 7.8]) {
      add(b, 'trim', [11.6, 0.07, 0.12], [0, roomY - 0.1, z]);
    }
    // stone floor inlay border
    add(b, 'metal', [11.0, 0.012, 0.08], [0, 0.01, 3.2]);
    add(b, 'metal', [11.0, 0.012, 0.08], [0, 0.01, 6.2]);
  }

  if (themeKey === 'mall') {
    // retail facade bands & light coves
    for (const z of [-3.8, -1.9, 0.0, 1.9, 3.8, 5.7, 7.6]) {
      add(b, 'accent', [11.4, 0.14, 0.18], [0, roomY - 0.16, z]);
      add(b, 'light', [10.8, 0.04, 0.1], [0, roomY - 0.25, z]);
    }
    for (const x of [-4.6, -3.5, 3.5, 4.6]) {
      add(b, 'accent', [0.92, 2.4, 0.08], [x, 1.5, roomZmin + 0.3]);
      add(b, 'glass', [0.72, 1.9, 0.02], [x, 1.65, roomZmin + 0.36]);
    }
    // planter / bench
    add(b, 'trim', [1.9, 0.45, 0.75], [4.2, 0.23, 4.4]);
    add(b, 'metal', [2.0, 0.07, 0.85], [4.2, 0.48, 4.4]);
  }

  if (themeKey === 'transit') {
    for (let i = 0; i < 15; i++) {
      add(b, 'accent', [0.13, 0.42, 13.4], [-5.1 + i * 0.73, roomY - 0.24, 2]);
    }
    add(b, 'light', [10.2, 0.05, 13.0], [0, roomY - 0.05, 2]);
    // wayfinding yellow band
    add(b, 'accentPaint', [0.06, 0.2, 13.0], [-roomX + 0.2, 2.35, 2]);
    add(b, 'accentPaint', [0.06, 0.2, 13.0], [roomX - 0.2, 2.35, 2]);
    add(b, 'cove', [8.2, 0.03, 0.1], [0, roomY - 0.32, 4.4]);
  }

  if (themeKey === 'cargo') {
    for (const z of [-3.4, -1.7, 0, 1.7, 3.4, 5.1, 6.8]) {
      add(b, 'trim', [11.8, 0.2, 0.24], [0, roomY - 0.18, z]);
    }
    for (const x of [-4.6, -2.2, 2.2, 4.6]) {
      add(b, 'accentPaint', [0.22, 0.9, 0.22], [x, 0.45, 4.8]);
      add(b, 'dark', [0.26, 0.1, 0.26], [x, 0.92, 4.8]);
    }
    // high-bay lanterns
    for (const x of [-2.2, 2.2]) {
      add(b, 'dark', [0.5, 0.14, 0.5], [x, roomY - 0.45, 2.2]);
      add(b, 'light', [0.36, 0.03, 0.36], [x, roomY - 0.54, 2.2]);
    }
    // yellow floor safety stripes
    add(b, 'accentPaint', [10.4, 0.012, 0.12], [0, 0.01, 2.6]);
    add(b, 'dark', [10.4, 0.012, 0.12], [0, 0.01, 2.85]);
  }

  return { geos: finalize(b), core: mergeBoxes(coreBoxes) };
}

export function EnclosedEnvironment() {
  const productMode = useAppStore((s) => s.productMode);
  const productCategory = useAppStore((s) => s.productCategory);
  const useCase = useAppStore((s) => s.useCase);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const escalatorConfig = useAppStore((s) => s.escalatorConfig);
  const conveyorConfig = useAppStore((s) => s.conveyorConfig);
  const config = productCategory === 'conveyor' ? conveyorConfig : escalatorConfig;
  const themeKey: ThemeKey = (useCase as ThemeKey) ?? (productMode === 'escalator' ? 'mall' : 'office');
  const theme = THEMES[themeKey] ?? THEMES.office;

  const mats = useMemo(() => {
    const floorTex = getFloorTexture(themeKey);
    return {
      wall: new THREE.MeshStandardMaterial({ color: theme.wall, roughness: theme.roughness, metalness: theme.metalness }),
      accent: new THREE.MeshStandardMaterial({ color: theme.wallAccent, roughness: theme.roughness + 0.05, metalness: theme.metalness }),
      floor: new THREE.MeshStandardMaterial({ color: floorTex ? '#ffffff' : theme.floor, map: floorTex ?? null, roughness: 0.46, metalness: 0.05 }),
      ceiling: new THREE.MeshStandardMaterial({ color: theme.ceiling, roughness: 0.82, metalness: 0.02 }),
      trim: new THREE.MeshStandardMaterial({ color: theme.trim, roughness: 0.38, metalness: 0.55 }),
      metal: new THREE.MeshStandardMaterial({ color: theme.metal, roughness: 0.28, metalness: 0.82 }),
      accentPaint: new THREE.MeshStandardMaterial({ color: theme.accent, roughness: 0.42, metalness: 0.25 }),
      light: new THREE.MeshStandardMaterial({ color: theme.light, emissive: theme.light, emissiveIntensity: 1.25, roughness: 0.4 }),
      cove: new THREE.MeshStandardMaterial({ color: theme.cove, emissive: theme.cove, emissiveIntensity: 1.45, roughness: 0.4 }),
      glass: new THREE.MeshStandardMaterial({ color: '#b9d6e2', transparent: true, opacity: 0.22, roughness: 0.06, metalness: 0.15, depthWrite: false }),
      dark: new THREE.MeshStandardMaterial({ color: '#1d2024', roughness: 0.6, metalness: 0.35 }),
    };
  }, [theme, themeKey]);

  const coreMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: theme.wallAccent,
        roughness: theme.roughness,
        metalness: theme.metalness,
        transparent: xrayMode,
        opacity: xrayMode ? 0.14 : 1,
        depthWrite: !xrayMode,
      }),
    [theme, xrayMode],
  );

  const built = useMemo<BuiltRoom>(
    () => (productMode === 'escalator' ? buildEscalatorRoom(config) : buildElevatorRoom(themeKey)),
    [productMode, config, themeKey],
  );

  // Dispose merged geometries / materials when they are rebuilt or unmounted.
  useEffect(() => {
    return () => {
      for (const g of Object.values(built.geos)) g?.dispose();
      built.core?.dispose();
    };
  }, [built]);
  useEffect(() => {
    return () => {
      for (const m of Object.values(mats)) m.dispose();
    };
  }, [mats]);
  useEffect(() => () => coreMat.dispose(), [coreMat]);

  return (
    <group>
      {(Object.keys(built.geos) as MatKey[]).map((key) => {
        const geo = built.geos[key];
        if (!geo) return null;
        const noShadow = key === 'glass';
        const cast = !noShadow && key !== 'floor' && key !== 'ceiling';
        return (
          <mesh
            key={key}
            geometry={geo}
            material={mats[key]}
            castShadow={cast}
            receiveShadow={!noShadow}
          />
        );
      })}
      {built.core ? <mesh geometry={built.core} material={coreMat} castShadow receiveShadow /> : null}
    </group>
  );
}
