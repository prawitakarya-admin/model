import * as THREE from 'three';
import { getCapacitySpec, getModelById } from '../../data/catalog';
import type { ButtonCode, CopCode, DisplayCode, Locale, ModelId } from '../../types/sjec';
import { mulberry32 } from '../geometry';
import { liveMaterialSet } from './pbrLibrary';

/*
 * High-DPI procedural COP faceplates. Canvas is 512x1536; layout is authored
 * in a 512x1600 design space and aspect-compensated so buttons stay perfectly
 * round and typography undistorted on the physical (very tall) faceplate.
 */

const COP_W = 512;
const COP_H = 1536;
const DESIGN_H = 1600;

interface Ctx2 {
  ctx: CanvasRenderingContext2D;
  /** vertical stretch of design space on the physical face */
  k: number;
}

function correctedText(
  c: Ctx2,
  text: string,
  x: number,
  y: number,
  fontPx: number,
  color: string,
  align: CanvasTextAlign = 'center',
  weight = 600,
): void {
  const { ctx, k } = c;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 1 / k);
  ctx.font = `${weight} ${fontPx}px "Segoe UI", system-ui, Arial, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function brushedBackground(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rnd = mulberry32(seed);
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#b9bec6');
  g.addColorStop(0.5, '#d2d6dc');
  g.addColorStop(1, '#b4b9c1');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * w;
    const l = 165 + Math.floor(rnd() * 70);
    ctx.strokeStyle = `rgba(${l},${l + 2},${l + 5},${0.12 + rnd() * 0.16})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rnd() - 0.5) * 3, h);
    ctx.stroke();
  }
}

/* ---------------- floor displays ---------------- */

const SEG_MAP: Record<string, number[]> = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
};

function sevenSegDigit(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ch: string, color: string): void {
  const segs = SEG_MAP[ch] ?? SEG_MAP['8'];
  const t = w * 0.16; // segment thickness
  const gap = t * 0.35;
  const hh = h / 2;
  const polys: Array<Array<[number, number]>> = [
    // a (top), b (top-right), c (bottom-right), d (bottom), e (bottom-left), f (top-left), g (middle)
    [[x + gap, y], [x + w - gap, y], [x + w - t, y + t], [x + t, y + t]],
    [[x + w, y + gap], [x + w, y + hh - gap], [x + w - t, y + hh - t * 0.6], [x + w - t, y + t]],
    [[x + w, y + hh + gap], [x + w, y + h - gap], [x + w - t, y + h - t], [x + w - t, y + hh + t * 0.6]],
    [[x + gap, y + h], [x + w - gap, y + h], [x + w - t, y + h - t], [x + t, y + h - t]],
    [[x, y + hh + gap], [x, y + h - gap], [x + t, y + h - t], [x + t, y + hh + t * 0.6]],
    [[x, y + gap], [x, y + hh - gap], [x + t, y + hh - t * 0.6], [x + t, y + t]],
    [[x + t * 0.7, y + hh], [x + t, y + hh - t * 0.55], [x + w - t, y + hh - t * 0.55], [x + w - t * 0.7, y + hh], [x + w - t, y + hh + t * 0.55], [x + t, y + hh + t * 0.55]],
  ];
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  segs.forEach((on, i) => {
    if (!on) return;
    ctx.beginPath();
    polys[i].forEach(([px, py], j) => (j === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.fill();
  });
  ctx.restore();
}

const DOT_FONT: Record<string, string[]> = {
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  up: ['00100', '01110', '11111', '00100', '00100', '00100', '00100'],
};

function dotMatrixChar(ctx: CanvasRenderingContext2D, x: number, y: number, ch: string, dot: number, pitch: number, color: string): void {
  const rows = DOT_FONT[ch] ?? DOT_FONT['2'];
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.fillStyle = color;
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      if (row[rx] !== '1') continue;
      ctx.beginPath();
      ctx.arc(x + rx * pitch, y + ry * pitch, dot, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.restore();
}

function drawDisplay(c: Ctx2, display: DisplayCode, persons: number, loadKg: number, speedMs: number, locale: Locale): void {
  const { ctx } = c;
  const x = 40;
  const y = 620;
  const w = COP_W - 80;
  const h = 170;
  // bezel
  roundRect(ctx, x - 10, y - 10, w + 20, h + 20, 14);
  ctx.fillStyle = '#1a1d22';
  ctx.fill();
  roundRect(ctx, x, y, w, h, 8);
  if (display === 'lcd-10') {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#0a2038');
    g.addColorStop(1, '#05101f');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    // direction arrow
    ctx.fillStyle = '#4de8ff';
    ctx.shadowColor = '#4de8ff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(x + 36, y + 70);
    ctx.lineTo(x + 60, y + 28);
    ctx.lineTo(x + 84, y + 70);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    correctedText(c, '12', x + w - 95, y + 62, 110, '#5ff0ff', 'center', 700);
    correctedText(c, `${loadKg} kg · ${persons} ${locale === 'id' ? 'Org' : 'P'}`, x + 26, y + 105, 26, '#9fd8e8', 'left');
    correctedText(c, `${speedMs.toFixed(2)} m/s`, x + w - 26, y + 105, 26, '#9fd8e8', 'right');
    // load bar
    ctx.fillStyle = '#123048';
    roundRect(ctx, x + 26, y + 126, w - 52, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#37d6f2';
    roundRect(ctx, x + 26, y + 126, (w - 52) * 0.08, 12, 6);
    ctx.fill();
    const now = new Date();
    const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthsId = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const months = locale === 'id' ? monthsId : monthsEn;
    const dateStr = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    correctedText(c, dateStr, x + 26, y + 152, 22, '#6fa8bd', 'left');
    correctedText(c, timeStr, x + w - 26, y + 152, 22, '#6fa8bd', 'right');
    ctx.restore();
  } else {
    ctx.fillStyle = '#0b0c0f';
    ctx.fill();
    const amber = '#ffb340';
    if (display === 'segment-led') {
      // up arrow
      ctx.save();
      ctx.shadowColor = amber;
      ctx.shadowBlur = 12;
      ctx.fillStyle = amber;
      ctx.beginPath();
      ctx.moveTo(x + 40, y + 120);
      ctx.lineTo(x + 70, y + 50);
      ctx.lineTo(x + 100, y + 120);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      sevenSegDigit(ctx, x + 140, y + 35, 78, 105, '1', amber);
      sevenSegDigit(ctx, x + 240, y + 35, 78, 105, '2', amber);
    } else {
      dotMatrixChar(ctx, x + 50, y + 50, 'up', 5.5, 15, amber);
      dotMatrixChar(ctx, x + 170, y + 50, '1', 5.5, 15, amber);
      dotMatrixChar(ctx, x + 265, y + 50, '2', 5.5, 15, amber);
    }
  }
}

/* ---------------- buttons ---------------- */

const BRAILLE: Record<string, number[]> = {
  G: [1, 1, 0, 1, 0, 0],
  '1': [1, 0, 0, 0, 0, 0],
  '2': [1, 1, 0, 0, 0, 0],
  '3': [1, 0, 0, 1, 0, 0],
  '4': [1, 0, 0, 1, 1, 0],
  '5': [1, 0, 0, 0, 1, 0],
  '6': [1, 1, 0, 1, 0, 0],
  '7': [1, 1, 0, 1, 1, 0],
};

function brailleDots(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, k: number): void {
  const pattern = BRAILLE[label] ?? BRAILLE['1'];
  const r = 8;
  for (let i = 0; i < 6; i++) {
    if (!pattern[i]) continue;
    const col = i < 3 ? 0 : 1;
    const row = i % 3;
    const px = x + col * 26;
    const py = y + row * 26;
    // recessed emboss ring so the cell reads against the brushed plate
    ctx.beginPath();
    ctx.ellipse(px, py, r + 3, (r + 3) / k, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(38,42,48,0.38)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(px, py, r, r / k, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#565c66';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(px - 2, py - 2 / k, r * 0.42, (r * 0.42) / k, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#eef1f4';
    ctx.fill();
  }
}

function drawButton(c: Ctx2, x: number, y: number, r: number, label: string, button: ButtonCode, lit: boolean): void {
  const { ctx, k } = c;
  const ry = r / k;
  // outer machined ring
  ctx.beginPath();
  ctx.ellipse(x, y, r + 8, (r + 8) / k, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#6f757e';
  ctx.fill();
  if (lit) {
    ctx.save();
    ctx.shadowColor = '#ffb340';
    ctx.shadowBlur = 22;
    ctx.strokeStyle = '#ffc35c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(x, y, r + 5, (r + 5) / k, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // metallic face
  const g = ctx.createRadialGradient(x - r * 0.35, y - ry * 0.4, r * 0.1, x, y, r * 1.15);
  g.addColorStop(0, '#f4f6f8');
  g.addColorStop(0.55, '#c3c8cf');
  g.addColorStop(1, '#8f959e');
  ctx.fillStyle = g;
  if (button === 'BC001') {
    ctx.beginPath();
    ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    roundRect(ctx, x - r, y - ry, r * 2, ry * 2, r * 0.24);
    ctx.fill();
  }
  correctedText(c, label, x, y + 2, r * 0.95, '#22262c', 'center', 700);
  brailleDots(ctx, x + r + 24, y - 26, label, k);
}

function drawDoorIcon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, open: boolean, k: number): void {
  ctx.save();
  ctx.strokeStyle = '#22262c';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  const s = r * 0.55;
  const dir = open ? 1 : -1;
  // center seam
  ctx.beginPath();
  ctx.moveTo(x, y - s / k);
  ctx.lineTo(x, y + s / k);
  ctx.stroke();
  for (const side of [-1, 1]) {
    const bx = x + side * s * 0.55;
    ctx.beginPath();
    ctx.moveTo(bx, y - s * 0.6 / k);
    ctx.lineTo(bx, y + s * 0.6 / k);
    ctx.stroke();
    // arrow
    const ax = bx + side * dir * s * 0.5;
    ctx.beginPath();
    ctx.moveTo(bx + side * dir * s * 0.12, y);
    ctx.lineTo(ax, y);
    ctx.moveTo(ax - side * dir * s * 0.22, y - s * 0.2 / k);
    ctx.lineTo(ax, y);
    ctx.lineTo(ax - side * dir * s * 0.22, y + s * 0.2 / k);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBellIcon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, k: number): void {
  ctx.save();
  ctx.strokeStyle = '#22262c';
  ctx.fillStyle = '#22262c';
  ctx.lineWidth = 5;
  const s = r * 0.6;
  ctx.beginPath();
  ctx.moveTo(x - s, y + s * 0.45 / k);
  ctx.quadraticCurveTo(x - s, y - s * 0.9 / k, x, y - s * 0.95 / k);
  ctx.quadraticCurveTo(x + s, y - s * 0.9 / k, x + s, y + s * 0.45 / k);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - s * 1.2, y + s * 0.62 / k);
  ctx.lineTo(x + s * 1.2, y + s * 0.62 / k);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.9 / k, s * 0.22, (s * 0.22) / k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFunctionButton(c: Ctx2, x: number, y: number, r: number, kind: 'open' | 'close' | 'alarm', button: ButtonCode): void {
  const { ctx, k } = c;
  const ry = r / k;
  ctx.beginPath();
  ctx.ellipse(x, y, r + 7, (r + 7) / k, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#6f757e';
  ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.3, y - ry * 0.4, r * 0.1, x, y, r * 1.1);
  g.addColorStop(0, '#f2f4f6');
  g.addColorStop(0.6, '#c0c5cc');
  g.addColorStop(1, '#8d939c');
  ctx.fillStyle = g;
  if (button === 'BC001') {
    ctx.beginPath();
    ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    roundRect(ctx, x - r, y - ry, r * 2, ry * 2, r * 0.24);
    ctx.fill();
  }
  if (kind === 'alarm') drawBellIcon(ctx, x, y, r, k);
  else drawDoorIcon(ctx, x, y, r, kind === 'open', k);
}

/* ---------------- main COP face ---------------- */

export interface CopTexRequest {
  cop: CopCode;
  display: DisplayCode;
  button: ButtonCode;
  modelId: ModelId;
  capacityId: string;
  locale: Locale;
  faceW: number;
  faceH: number;
}

function paintCopFace(req: CopTexRequest): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = COP_W;
  canvas.height = COP_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const A = req.faceH / req.faceW;
  const k = (A * COP_W) / DESIGN_H; // vertical stretch on the physical face
  ctx.scale(1, COP_H / DESIGN_H);
  const c: Ctx2 = { ctx, k };

  brushedBackground(ctx, COP_W, DESIGN_H, 77);
  // edge bezel
  ctx.strokeStyle = 'rgba(40,44,50,0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, COP_W - 6, DESIGN_H - 6);

  const spec = getCapacitySpec(req.modelId, req.capacityId);
  const model = getModelById(req.modelId);
  const persons = spec.persons;

  // SJEC mark (compact content zone centred ~0.46 of car height)
  correctedText(c, 'SJEC', COP_W / 2, 560, 64, '#1d2127', 'center', 800);
  correctedText(c, `${model.model} · ${req.locale === 'id' ? 'Lift Penumpang' : 'Passenger Lift'}`, COP_W / 2, 600, 22, '#4a505a', 'center', 500);

  drawDisplay(c, req.display, persons, spec.load_kg, 1.75, req.locale);

  // capacity engraving (embossed)
  const capText = `${spec.load_kg} kg · ${persons} ${req.locale === 'id' ? 'Orang' : 'Persons'}`;
  correctedText(c, capText, COP_W / 2, 822 + 2, 32, 'rgba(255,255,255,0.75)', 'center', 600);
  correctedText(c, capText, COP_W / 2, 822, 32, '#3a3f47', 'center', 600);
  ctx.strokeStyle = 'rgba(30,33,39,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(60, 850);
  ctx.lineTo(COP_W - 60, 850);
  ctx.stroke();

  // floor buttons: 2 columns x 2 rows
  const floors = ['G', '1', '2', '3'];
  const colX = [140, 352];
  const rowY = [900, 985];
  floors.forEach((f, i) => {
    const x = colX[i % 2];
    const y = rowY[Math.floor(i / 2)];
    drawButton(c, x, y, 44, f, req.button, f === '1');
  });

  // function row: door open / door close / alarm
  drawFunctionButton(c, 110, 1060, 36, 'open', req.button);
  drawFunctionButton(c, 256, 1060, 36, 'close', req.button);
  drawFunctionButton(c, 402, 1060, 36, 'alarm', req.button);

  // intercom grille
  roundRect(ctx, 80, 1095, COP_W - 160, 80, 14);
  ctx.fillStyle = '#2a2e35';
  ctx.fill();
  ctx.fillStyle = '#14171c';
  for (let ry = 0; ry < 3; ry++) {
    for (let rx = 0; rx < 12; rx++) {
      ctx.beginPath();
      ctx.ellipse(108 + rx * 25, 1113 + ry * 22, 5, 5 / k, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  correctedText(c, req.locale === 'id' ? 'INTERKOM · DARURAT' : 'INTERCOM · EMERGENCY', COP_W / 2, 1200, 22, '#4a505a', 'center', 600);

  // key switch
  ctx.beginPath();
  ctx.ellipse(COP_W / 2, 1516, 30, 30 / k, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#585e67';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(COP_W / 2, 1516, 20, 20 / k, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#22262c';
  ctx.fill();
  ctx.fillStyle = '#0e1013';
  ctx.fillRect(COP_W / 2 - 3, 1516 - 12 / k, 6, 24 / k);

  return canvas;
}

/* ---------------- CD-400 disability auxiliary panel ---------------- */

function paintCd400(locale: Locale): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  // face 0.42 x 0.14 -> design 512 x 170, k ~ 1
  const k = (0.14 / 0.42) * (512 / 170);
  ctx.scale(1, 192 / 170);
  const c: Ctx2 = { ctx, k };
  brushedBackground(ctx, 512, 170, 91);
  ctx.strokeStyle = 'rgba(40,44,50,0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 166);

  // wheelchair symbol (EN 81-70)
  ctx.save();
  ctx.strokeStyle = '#1d2127';
  ctx.fillStyle = '#1d2127';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  const wx = 78;
  const wy = 62;
  ctx.beginPath();
  ctx.arc(wx + 6, wy - 26, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(wx + 4, wy - 10);
  ctx.lineTo(wx + 2, wy + 18);
  ctx.lineTo(wx + 30, wy + 20);
  ctx.lineTo(wx + 40, wy + 46);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(wx + 8, wy + 34, 26, Math.PI * 0.32, Math.PI * 1.85);
  ctx.stroke();
  ctx.restore();

  drawFunctionButton(c, 220, 78, 40, 'open', 'BC001');
  drawFunctionButton(c, 330, 78, 40, 'alarm', 'BC001');

  correctedText(c, locale === 'id' ? 'BANTUAN' : 'ASSISTANCE', 432, 52, 26, '#2a2f37', 'center', 700);
  correctedText(c, 'CD-400', 432, 86, 24, '#4a505a', 'center', 600);
  correctedText(c, 'EN 81-70', 432, 116, 20, '#4a505a', 'center', 500);
  // braille strip
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.ellipse(180 + i * 22, 148, 4.5, 4.5 / k, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#7d838c';
    ctx.fill();
  }
  return canvas;
}

/* ---------------- material cache ---------------- */

interface CopEntry {
  material: THREE.MeshStandardMaterial;
  texture: THREE.CanvasTexture;
  lastUsed: number;
}

const COP_CACHE_MAX = 2;
const copCache = new Map<string, CopEntry>();

function copCacheGet(key: string): CopEntry | undefined {
  const e = copCache.get(key);
  if (e) {
    e.lastUsed = performance.now();
    copCache.delete(key);
    copCache.set(key, e);
  }
  sweepCopCache();
  return e;
}

/** Release stale faceplates that are no longer mounted (locale/preset churn). */
export function sweepCopCache(): void {
  const now = performance.now();
  const live = liveMaterialSet();
  for (const [k, e] of [...copCache]) {
    if (now - e.lastUsed > 350 && !live.has(e.material)) {
      copCache.delete(k);
      e.material.dispose();
      e.texture.dispose();
    }
  }
  while (copCache.size > COP_CACHE_MAX) {
    let oldestKey: string | null = null;
    for (const [k, e2] of copCache) {
      if (now - e2.lastUsed > 350 && !live.has(e2.material)) {
        oldestKey = k;
        break;
      }
    }
    if (!oldestKey) break;
    const oldest = copCache.get(oldestKey);
    copCache.delete(oldestKey);
    if (oldest) {
      oldest.material.dispose();
      oldest.texture.dispose();
    }
  }
}

function copCacheSet(key: string, entry: CopEntry): CopEntry {
  entry.lastUsed = performance.now();
  copCache.set(key, entry);
  while (copCache.size > COP_CACHE_MAX) {
    const now = performance.now();
    let oldestKey: string | null = null;
    for (const [k, e] of copCache) {
      if (now - e.lastUsed > 350) {
        oldestKey = k;
        break;
      }
    }
    if (!oldestKey) break;
    const oldest = copCache.get(oldestKey);
    copCache.delete(oldestKey);
    if (oldest) {
      oldest.material.dispose();
      oldest.texture.dispose();
    }
  }
  return entry;
}

function makeFaceMaterial(canvas: HTMLCanvasElement): CopEntry {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    metalness: 0.82,
    roughness: 0.42,
    envMapIntensity: 0.9,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: texture,
    emissiveIntensity: 0.18,
  });
  return { material, texture, lastUsed: 0 };
}

/** Cached, locale-aware COP faceplate material. */
export function getCopMaterial(req: CopTexRequest): THREE.MeshStandardMaterial {
  const key = `cop:${req.cop}:${req.display}:${req.button}:${req.modelId}:${req.capacityId}:${req.locale}:${req.faceW.toFixed(3)}x${req.faceH.toFixed(3)}`;
  const hit = copCacheGet(key);
  if (hit) return hit.material;
  return copCacheSet(key, makeFaceMaterial(paintCopFace(req))).material;
}

/** Cached CD-400 auxiliary panel material. */
export function getCd400Material(locale: Locale): THREE.MeshStandardMaterial {
  const key = `cd400:${locale}`;
  const hit = copCacheGet(key);
  if (hit) return hit.material;
  return copCacheSet(key, makeFaceMaterial(paintCd400(locale))).material;
}
