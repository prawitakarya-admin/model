import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import * as THREE from 'three';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useAppStore } from '../../store/useAppStore';
import type { DisplayCode, Locale, ModelId } from '../../types/sjec';
import { useCabinDims } from '../hooks';
import { getCopPlacement } from '../placement';
import { CopBezelAsset, PROP_HERO_PATHS } from '../assets/PropAssetLoader';

/* ─────────────────────────────────────────────────────────────────────────────
 * Q6 · Real tactile COP hardware (right-front interior, facing inward -X)
 * - Mounts Q2 hero GLBs: CopBezel + ButtonRound (BC001) / ButtonSquare (BS001)
 * - 12-floor matrix + Open / Close / Alarm, machined ring, brushed cap,
 *   1024 px numeral atlas, raised Braille domes, obsidian glass display.
 * - Textures: 1 button atlas + 1 display canvas + 1 CD-400 canvas = 3 max.
 * ──────────────────────────────────────────────────────────────────────────── */

const NOMINAL_BUTTON_DIA = 0.058;
const FACE_Z = 0.022;
const FRAME_Z = FACE_Z + 0.013;
const DISPLAY_Z = FACE_Z + 0.0195;
const CAP_Z = FACE_Z + 0.020;
const LABEL_Z = FACE_Z + 0.0255;
const RING_Z = FACE_Z + 0.0256;
const DOT_Z = FACE_Z + 0.0264;

type ButtonKind = 'floor' | 'open' | 'close' | 'alarm';

interface SlotDef {
  kind: ButtonKind;
  floor?: number;
  cell: number;
  key: string;
}

interface LayoutSlot extends SlotDef {
  x: number;
  y: number;
}

interface CopLayout {
  slots: LayoutSlot[];
  btnR: number;
  display: { w: number; h: number; y: number };
}

const GRID_DEFS: SlotDef[][] = [
  [
    { kind: 'floor', floor: 10, cell: 9, key: 'f10' },
    { kind: 'floor', floor: 11, cell: 10, key: 'f11' },
    { kind: 'floor', floor: 12, cell: 11, key: 'f12' },
  ],
  [
    { kind: 'floor', floor: 7, cell: 6, key: 'f7' },
    { kind: 'floor', floor: 8, cell: 7, key: 'f8' },
    { kind: 'floor', floor: 9, cell: 8, key: 'f9' },
  ],
  [
    { kind: 'floor', floor: 4, cell: 3, key: 'f4' },
    { kind: 'floor', floor: 5, cell: 4, key: 'f5' },
    { kind: 'floor', floor: 6, cell: 5, key: 'f6' },
  ],
  [
    { kind: 'floor', floor: 1, cell: 0, key: 'f1' },
    { kind: 'floor', floor: 2, cell: 1, key: 'f2' },
    { kind: 'floor', floor: 3, cell: 2, key: 'f3' },
  ],
  [
    { kind: 'open', cell: 12, key: 'open' },
    { kind: 'close', cell: 13, key: 'close' },
    { kind: 'alarm', cell: 14, key: 'alarm' },
  ],
];

function buildLayout(width: number, height: number): CopLayout {
  const W = Math.max(0.24, width);
  const H = Math.max(0.44, height);
  const marginX = W * 0.08;
  const marginTop = H * 0.052;
  const displayW = W - marginX * 2;
  const displayH = H * 0.17;
  const displayY = H / 2 - marginTop - displayH / 2;
  const gridTop = displayY - displayH / 2 - H * 0.048;
  const gridBottom = -H / 2 + H * 0.055;
  const rowGap = (gridTop - gridBottom) / 4;
  const colGap = W * 0.265;
  const btnR = Math.max(0.012, Math.min(W * 0.095, rowGap * 0.31));

  const slots: LayoutSlot[] = [];
  for (let r = 0; r < GRID_DEFS.length; r++) {
    for (let c = 0; c < 3; c++) {
      const def = GRID_DEFS[r][c];
      slots.push({
        ...def,
        x: (c - 1) * colGap,
        y: gridTop - r * rowGap,
      });
    }
  }
  return { slots, btnR, display: { w: displayW, h: displayH, y: displayY } };
}

/* ───────────────────────── cached canvas textures ───────────────────────── */

let atlasTex: THREE.CanvasTexture | null = null;

function drawDoorIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, kind: 'open' | 'close' | 'alarm'): void {
  ctx.save();
  ctx.strokeStyle = '#f7f9fb';
  ctx.fillStyle = '#f7f9fb';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 3;
  if (kind === 'alarm') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 60);
    ctx.lineTo(cx + 68, cy + 46);
    ctx.lineTo(cx - 68, cy + 46);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - 18);
    ctx.lineTo(cx, cy + 14);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + 31, 6.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const dir = kind === 'open' ? 1 : -1;
    // two door leaves + arrows
    for (const s of [-1, 1]) {
      const baseX = cx + s * 34;
      ctx.beginPath();
      ctx.moveTo(baseX - 10, cy - 56);
      ctx.lineTo(baseX - 10, cy + 56);
      ctx.stroke();
      const arrowBase = cx + s * 66;
      const tipX = arrowBase + s * 16 * dir;
      ctx.beginPath();
      ctx.moveTo(arrowBase, cy - 16 * dir);
      ctx.lineTo(tipX, cy);
      ctx.lineTo(arrowBase, cy + 16 * dir);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function buildButtonAtlas(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 1024;
  const cell = size / 4;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, size, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < 15; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x0 = col * cell;
    const y0 = row * cell;
    const cx = x0 + cell / 2;
    if (i < 12) {
      const text = String(i + 1).padStart(2, '0');
      // engraved hairline halo
      ctx.save();
      ctx.font = '800 126px "Helvetica Neue", Arial, sans-serif';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(8,12,16,0.85)';
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 4;
      ctx.strokeText(text, cx, y0 + cell * 0.40);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#f7f9fb';
      ctx.fillText(text, cx, y0 + cell * 0.40);
      // bright top-left bevel highlight
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text, cx - 1, y0 + cell * 0.40 - 1);
      ctx.restore();
    } else {
      const kind = i === 12 ? 'open' : i === 13 ? 'close' : 'alarm';
      drawDoorIcon(ctx, cx, y0 + cell * 0.43, kind);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function getButtonAtlas(): THREE.CanvasTexture | null {
  if (!atlasTex) atlasTex = buildButtonAtlas();
  return atlasTex;
}

function buildCd400Texture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createLinearGradient(0, 0, 0, 160);
  g.addColorStop(0, '#20252c');
  g.addColorStop(0.5, '#12161b');
  g.addColorStop(1, '#0b0e12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = 'rgba(190,205,220,0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, 502, 150);

  // small display
  ctx.fillStyle = '#030609';
  roundRect(ctx, 22, 30, 112, 100, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,170,195,0.35)';
  ctx.lineWidth = 2;
  roundRect(ctx, 22, 30, 112, 100, 8);
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.shadowColor = '#ff9a2e';
  ctx.shadowBlur = 12;
  ctx.font = '700 62px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('01', 78, 83);
  ctx.shadowColor = 'transparent';

  // horizontal row of tactile 48 mm buttons
  const btnY = 82;
  const xs = [190, 254, 318, 382];
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    ctx.beginPath();
    ctx.arc(x, btnY, 27, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0d11';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#b7c0ca';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, btnY, 18, 0, Math.PI * 2);
    ctx.fillStyle = '#dfe4ea';
    ctx.fill();
    ctx.fillStyle = '#30363d';
    ctx.font = '700 19px Arial, sans-serif';
    const labels = ['▲', '▼', '◄►', '!'];
    ctx.fillText(labels[i], x, btnY + 1);
  }
  // Braille row under buttons
  ctx.fillStyle = '#d7dde4';
  for (let i = 0; i < 18; i++) {
    const bx = 168 + i * 17;
    if (i % 5 === 4) continue;
    ctx.beginPath();
    ctx.arc(bx, 128, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(225,232,239,0.72)';
  ctx.textAlign = 'left';
  ctx.font = '600 15px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('CD-400  ·  EN 81-70', 168, 36);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,180,70,0.8)';
  ctx.fillText('AUX', 480, 148);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

const DIGIT_SEGMENTS: number[][] = [
  [0, 1, 2, 3, 4, 5],
  [1, 2],
  [0, 1, 6, 4, 3],
  [0, 1, 6, 2, 3],
  [5, 6, 1, 2],
  [0, 5, 6, 2, 3],
  [0, 5, 6, 4, 2, 3],
  [0, 1, 2],
  [0, 1, 2, 3, 4, 5, 6],
  [0, 1, 2, 3, 5, 6],
];

const DOT_FONT: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '10000', '11110', '00001', '00001', '11110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
};

function drawDisplay(canvas: HTMLCanvasElement, display: DisplayCode, floor: number, modelId: ModelId, locale: Locale): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  // deep obsidian glass
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#080c11');
  bg.addColorStop(0.48, '#020406');
  bg.addColorStop(1, '#0a1118');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = 0.055;
  ctx.fillStyle = '#cfe6ff';
  ctx.beginPath();
  ctx.moveTo(W * 0.08, 0);
  ctx.lineTo(W * 0.28, 0);
  ctx.lineTo(W * 0.12, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(150,172,190,0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  const text = String(floor).padStart(2, '0');

  if (display === 'segment-led') {
    const segs = [
      [0.14, 0.05, 0.86, 0.05],
      [0.92, 0.12, 0.92, 0.42],
      [0.92, 0.58, 0.92, 0.88],
      [0.14, 0.95, 0.86, 0.95],
      [0.08, 0.58, 0.08, 0.88],
      [0.08, 0.12, 0.08, 0.42],
      [0.14, 0.5, 0.86, 0.5],
    ];
    const drawDigit = (ch: string, ox: number, oy: number, w: number, h: number) => {
      const lit = DIGIT_SEGMENTS[Number(ch)] ?? [];
      for (let s = 0; s < 7; s++) {
        const isLit = lit.includes(s);
        ctx.beginPath();
        ctx.lineCap = 'round';
        ctx.lineWidth = 13;
        ctx.moveTo(ox + segs[s][0] * w, oy + segs[s][1] * h);
        ctx.lineTo(ox + segs[s][2] * w, oy + segs[s][3] * h);
        if (isLit) {
          ctx.strokeStyle = '#ffb445';
          ctx.shadowColor = '#ff8c1a';
          ctx.shadowBlur = 16;
        } else {
          ctx.strokeStyle = 'rgba(255,120,30,0.075)';
          ctx.shadowBlur = 0;
        }
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    };
    const dw = 86;
    const dh = 148;
    drawDigit(text[0], 150, 54, dw, dh);
    drawDigit(text[1], 276, 54, dw, dh);
    // direction arrow
    ctx.fillStyle = '#ffc56b';
    ctx.shadowColor = '#ff8c1a';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(432, 84);
    ctx.lineTo(466, 132);
    ctx.lineTo(398, 132);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,190,110,0.55)';
    ctx.font = '600 20px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(modelId === 'sjec-m300' ? 'M300' : 'M670', 432, 190);
  } else if (display === 'dot-matrix') {
    const pitch = 15;
    const dotR = 5.6;
    const cols = 11;
    const rows = 7;
    const startX = W / 2 - ((cols * pitch) - pitch) / 2;
    const startY = H / 2 - ((rows * pitch) - pitch) / 2 + 6;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = startX + c * pitch;
        const y = startY + r * pitch;
        ctx.beginPath();
        ctx.arc(x, y, dotR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(80,120,150,0.10)';
        ctx.fill();
      }
    }
    const drawGlyph = (ch: string, colOffset: number) => {
      const pattern = DOT_FONT[ch] ?? DOT_FONT['0'];
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          if (pattern[r][c] !== '1') continue;
          const x = startX + (colOffset + c) * pitch;
          const y = startY + r * pitch;
          ctx.beginPath();
          ctx.arc(x, y, dotR, 0, Math.PI * 2);
          ctx.fillStyle = '#dff4ff';
          ctx.shadowColor = '#7fd2ff';
          ctx.shadowBlur = 12;
          ctx.fill();
        }
      }
      ctx.shadowBlur = 0;
    };
    drawGlyph(text[0], 0);
    drawGlyph(text[1], 6);
    // dot arrow chevron at right
    ctx.fillStyle = '#9fe4ff';
    for (let r = 0; r < 5; r++) {
      const n = 3 - Math.abs(r - 2);
      for (let c = 0; c < n; c++) {
        ctx.beginPath();
        ctx.arc(430 + c * 14, 92 + r * 14, 4.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // 10" TFT LCD
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0b1622');
    grad.addColorStop(1, '#050a10');
    ctx.fillStyle = grad;
    ctx.fillRect(14, 14, W - 28, H - 28);
    ctx.fillStyle = 'rgba(80,170,255,0.16)';
    ctx.fillRect(14, 14, W - 28, 42);
    ctx.fillStyle = '#9cc8ee';
    ctx.font = '700 19px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SJEC', 30, 36);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(190,220,245,0.75)';
    ctx.font = '600 16px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(modelId === 'sjec-m300' ? 'M300 MRL' : 'M670 Mini-MR', W - 30, 36);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f2f8ff';
    ctx.shadowColor = 'rgba(90,180,255,0.55)';
    ctx.shadowBlur = 16;
    ctx.font = '700 138px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(text, 42, H * 0.55);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(150,200,240,0.72)';
    ctx.font = '600 18px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(locale === 'id' ? 'LANTAI' : 'FLOOR', 48, H - 28);

    // direction tile
    ctx.fillStyle = 'rgba(70,150,230,0.16)';
    roundRect(ctx, 352, 78, 118, 112, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(130,195,255,0.45)';
    ctx.lineWidth = 3;
    roundRect(ctx, 352, 78, 118, 112, 14);
    ctx.stroke();
    ctx.fillStyle = '#67c8ff';
    ctx.beginPath();
    ctx.moveTo(411, 98);
    ctx.lineTo(452, 152);
    ctx.lineTo(370, 152);
    ctx.closePath();
    ctx.fill();

    // status pips
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(380 + i * 22, H - 30, 5, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? '#4dffa2' : 'rgba(110,150,185,0.35)';
      ctx.fill();
    }
  }
}

/* ──────────────────────────────────────────────────────────────────────────── */
/* Instanced hero button matrix (4 draw calls for 15 buttons × 4 GLB parts)   */
/* ──────────────────────────────────────────────────────────────────────────── */

const BUTTON_PARTS = ['base', 'collar', 'halo', 'cap'] as const;
type ButtonPartName = (typeof BUTTON_PARTS)[number];

interface InstancedButtonPart {
  name: ButtonPartName;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

class InstancedAssetBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

function useButtonGlbParts(round: boolean): InstancedButtonPart[] {
  const gltf = useGLTF(round ? PROP_HERO_PATHS.buttonRound : PROP_HERO_PATHS.buttonSquare);
  const parts = useMemo(() => {
    const scene = gltf.scene;
    scene.updateMatrixWorld(true);
    const rootInv = new THREE.Matrix4().copy(scene.matrixWorld).invert();
    const named = new Map<string, THREE.Mesh>();
    const meshes: THREE.Mesh[] = [];
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      meshes.push(mesh);
      if ((BUTTON_PARTS as readonly string[]).includes(mesh.name) && !named.has(mesh.name)) {
        named.set(mesh.name, mesh);
      }
    });
    // robust fallback when node names are absent: assign remaining meshes in order
    const assigned = new Set<THREE.Mesh>(named.values());
    for (const name of BUTTON_PARTS) {
      if (named.has(name)) continue;
      const next = meshes.find((m) => !assigned.has(m));
      if (next) {
        named.set(name, next);
        assigned.add(next);
      }
    }

    const out: InstancedButtonPart[] = [];
    for (const name of BUTTON_PARTS) {
      const mesh = named.get(name);
      if (!mesh) continue;
      const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (!material) continue;
      const geometry = mesh.geometry.clone();
      // bake part transform into its own pivot relative to the GLB root
      geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld));
      geometry.clearGroups();
      out.push({ name, geometry, material });
    }
    return out;
  }, [gltf]);

  useEffect(
    () => () => {
      parts.forEach((p) => p.geometry.dispose());
    },
    [parts],
  );
  return parts;
}

function InstancedPart({
  geometry,
  material,
  matrices,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrices: THREE.Matrix4[];
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < matrices.length; i++) mesh.setMatrixAt(i, matrices[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, matrices.length]}
      frustumCulled={false}
      dispose={null}
    />
  );
}

function InstancedButtonMatrix({
  round,
  layout,
  assetScale,
}: {
  round: boolean;
  layout: CopLayout;
  assetScale: number;
}): JSX.Element {
  const parts = useButtonGlbParts(round);
  const matrices = useMemo(() => {
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    return layout.slots.map((slot) => {
      p.set(slot.x, slot.y, FACE_Z);
      s.setScalar(assetScale);
      return new THREE.Matrix4().compose(p, q, s);
    });
  }, [layout, assetScale]);

  return (
    <>
      {parts.map((part) => (
        <InstancedPart
          key={`${round ? 'r' : 's'}-${part.name}`}
          geometry={part.geometry}
          material={part.material}
          matrices={matrices}
        />
      ))}
    </>
  );
}

export function CopHardware3D(props?: { interactive?: boolean }): JSX.Element {
  const interactive = props?.interactive ?? true;
  const config = useAppStore((s) => s.config);
  const locale = useAppStore((s) => s.locale);
  const pressedFloor = useAppStore((s) => s.pressedFloor);
  const setPressedFloor = useAppStore((s) => s.setPressedFloor);
  const dims = useCabinDims();
  const invalidate = useThree((s) => s.invalidate);

  const cop = useMemo(() => getCopPlacement(config, dims), [config, dims]);
  const layout = useMemo(() => buildLayout(cop.width, cop.height), [cop.width, cop.height]);
  const copRef = useRef<THREE.Group>(null);
  const [funcKey, setFuncKey] = useState<ButtonKind | null>(null);
  useEffect(() => {
    setFuncKey(null);
  }, [pressedFloor]);

  const atlas = useMemo(() => getButtonAtlas(), []);
  const showCd = config.auxiliaryDisabilityCop;
  // lazy EN 81-70 CD-400 texture: only built when the side COP is actually enabled
  const cdTex = useMemo(() => (showCd ? buildCd400Texture() : null), [showCd]);
  useEffect(() => () => cdTex?.dispose(), [cdTex]);

  const displayCanvas = useMemo(() => (typeof document !== 'undefined' ? document.createElement('canvas') : null), []);
  const displayTex = useMemo(() => {
    if (!displayCanvas) return null;
    displayCanvas.width = 512;
    displayCanvas.height = 256;
    const tex = new THREE.CanvasTexture(displayCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }, [displayCanvas]);
  useEffect(() => () => displayTex?.dispose(), [displayTex]);

  useEffect(() => {
    if (!displayCanvas || !displayTex) return;
    drawDisplay(displayCanvas, config.display, pressedFloor, config.modelId, locale);
    displayTex.needsUpdate = true;
    invalidate();
  }, [displayCanvas, displayTex, config.display, config.modelId, pressedFloor, locale, invalidate]);

  const screenMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x05070a,
        roughness: 0.1,
        metalness: 0.45,
        emissive: 0xffffff,
        emissiveIntensity: 1.02,
        map: displayTex ?? null,
        emissiveMap: displayTex ?? null,
      }),
    [displayTex],
  );
  useEffect(() => () => screenMat.dispose(), [screenMat]);

  const mats = useMemo(() => {
    const label = new THREE.MeshBasicMaterial({
      map: atlas ?? null,
      transparent: true,
      alphaTest: 0.06,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const cap = new THREE.MeshStandardMaterial({ color: 0xd6dbe0, metalness: 0.92, roughness: 0.24, envMapIntensity: 1.1 });
    const ringDim = new THREE.MeshStandardMaterial({
      color: 0x2a2e34,
      metalness: 0.7,
      roughness: 0.35,
      emissive: 0x3a1c05,
      emissiveIntensity: 0.35,
    });
    const ringActive = new THREE.MeshBasicMaterial({
      color: 0xffd58a,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      forceSinglePass: true,
    });
    const bezel = new THREE.MeshStandardMaterial({ color: 0x15181c, metalness: 0.55, roughness: 0.38 });
    return { label, cap, ringDim, ringActive, bezel };
  }, [atlas]);
  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
    },
    [mats],
  );

  const cdMat = useMemo(
    () => (cdTex ? new THREE.MeshBasicMaterial({ map: cdTex, toneMapped: false }) : null),
    [cdTex],
  );
  useEffect(() => () => cdMat?.dispose(), [cdMat]);

  const geos = useMemo(() => {
    const R = layout.btnR;
    const capParts: THREE.BufferGeometry[] = [];
    const ringDimParts: THREE.BufferGeometry[] = [];
    const labelParts: THREE.BufferGeometry[] = [];
    const dotR = Math.max(0.0009, R * 0.046);

    for (const s of layout.slots) {
      const cap = new THREE.CylinderGeometry(R * 0.6, R * 0.67, 0.010, 20);
      cap.rotateX(Math.PI / 2);
      cap.translate(s.x, s.y, CAP_Z);
      capParts.push(cap);

      // raised Braille dome cell
      let bits = (s.cell * 13 + 7 + (s.floor ?? 3)) % 63;
      if (bits === 0) bits = 0x15;
      for (let b = 0; b < 6; b++) {
        if (!((bits >> b) & 1)) continue;
        const dot = new THREE.SphereGeometry(dotR, 6, 4);
        const col = b % 2;
        const row = Math.floor(b / 2);
        dot.translate(
          s.x + (col - 0.5) * R * 0.14,
          s.y - R * 0.36 + (1 - row) * R * 0.105,
          DOT_Z,
        );
        capParts.push(dot);
      }

      // machined machined ring seat (dim state)
      const ring = new THREE.RingGeometry(R * 0.78, R * 0.94, 28);
      ring.translate(s.x, s.y, RING_Z);
      ringDimParts.push(ring);

      // engraved numeral / icon decal from 1024 px atlas
      const lw = R * 1.15;
      const label = new THREE.PlaneGeometry(lw, lw);
      const uv = label.attributes.uv as THREE.BufferAttribute;
      const col = s.cell % 4;
      const row = Math.floor(s.cell / 4);
      const u0 = col / 4;
      const u1 = (col + 1) / 4;
      const vTop = 1 - row / 4;
      const vBot = 1 - (row + 1) / 4;
      for (let i = 0; i < uv.count; i++) {
        const u = u0 + uv.getX(i) * (u1 - u0);
        const v = vBot + uv.getY(i) * (vTop - vBot);
        uv.setXY(i, u, v);
      }
      uv.needsUpdate = true;
      label.translate(s.x, s.y, LABEL_Z);
      labelParts.push(label);
    }

    const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
      const merged = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
      parts.forEach((p) => p.dispose());
      return merged;
    };

    const activeParts: THREE.BufferGeometry[] = [
      new THREE.RingGeometry(R * 0.8, R * 0.96, 32),
      new THREE.RingGeometry(R * 1.0, R * 1.11, 32),
    ];
    const frame = new THREE.BoxGeometry(layout.display.w + 0.02, layout.display.h + 0.018, 0.012);
    frame.translate(0, layout.display.y, FRAME_Z);
    const screen = new THREE.PlaneGeometry(layout.display.w, layout.display.h);
    screen.translate(0, layout.display.y, DISPLAY_Z);
    const cdBody = new THREE.BoxGeometry(0.42, 0.14, 0.026);
    const cdFace = new THREE.PlaneGeometry(0.405, 0.128);

    return {
      caps: merge(capParts),
      ringsDim: merge(ringDimParts),
      labels: merge(labelParts),
      activeRing: merge(activeParts),
      frame,
      screen,
      cdBody,
      cdFace,
    };
  }, [layout]);
  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose());
    },
    [geos],
  );

  const activeSlot = useMemo(() => {
    if (funcKey) return layout.slots.find((s) => s.kind === funcKey);
    return layout.slots.find((s) => s.kind === 'floor' && s.floor === pressedFloor) ?? layout.slots[7];
  }, [layout, funcKey, pressedFloor]);

  const selectSlot = (slot: LayoutSlot): void => {
    if (!interactive) return;
    if (slot.kind === 'floor' && slot.floor != null) {
      setFuncKey(null);
      setPressedFloor(slot.floor);
    } else {
      setFuncKey(slot.kind);
    }
    invalidate();
  };

  const handleCopClick = (e: ThreeEvent<MouseEvent>): void => {
    if (!interactive) return;
    const g = copRef.current;
    if (!g) return;
    e.stopPropagation();
    const local = g.worldToLocal(e.point.clone());
    let best: LayoutSlot | null = null;
    let bestD = Infinity;
    for (const s of layout.slots) {
      const dx = local.x - s.x;
      const dy = local.y - s.y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    const hitR = layout.btnR * 1.3;
    if (best && bestD <= hitR * hitR) selectSlot(best);
  };

  const assetScale = (layout.btnR * 2) / NOMINAL_BUTTON_DIA;
  const round = config.button === 'BC001';

  return (
    <>
      <group
        ref={copRef}
        position={[cop.x, cop.y, cop.z]}
        rotation={[0, cop.rotY, 0]}
        onClick={interactive ? handleCopClick : undefined}
      >
        <Suspense fallback={null}>
          <CopBezelAsset position={[0, 0, 0]} />
        </Suspense>

        {/* display assembly */}
        <mesh geometry={geos.frame} material={mats.bezel} dispose={null} />
        <mesh geometry={geos.screen} material={screenMat} dispose={null} />

        {/* machined seats + active amber/white LED ring */}
        <mesh geometry={geos.ringsDim} material={mats.ringDim} dispose={null} />

        {/* hero button bezels: 15 slots instanced across 4 GLB part meshes */}
        <Suspense fallback={null}>
          <InstancedAssetBoundary key={round ? 'round' : 'square'}>
            <InstancedButtonMatrix round={round} layout={layout} assetScale={assetScale} />
          </InstancedAssetBoundary>
        </Suspense>

        {/* proud brushed steel caps with raised Braille domes */}
        <mesh geometry={geos.caps} material={mats.cap} dispose={null} />

        {/* razor-sharp tactile numerals / icons */}
        <mesh geometry={geos.labels} material={mats.label} dispose={null} />

        {activeSlot && (
          <mesh
            geometry={geos.activeRing}
            material={mats.ringActive}
            position={[activeSlot.x, activeSlot.y, RING_Z + 0.001]}
            dispose={null}
          />
        )}
      </group>

      {/* EN 81-70 horizontal CD-400 side COP */}
      {showCd && cdMat && (
        <group position={[-dims.W / 2 + 0.014, 1.02, 0.1]} rotation={[0, Math.PI / 2, 0]}>
          <mesh geometry={geos.cdBody} material={mats.bezel} dispose={null} />
          <mesh geometry={geos.cdFace} material={cdMat} position={[0, 0, 0.0135]} dispose={null} />
        </group>
      )}
    </>
  );
}
