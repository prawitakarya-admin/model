import * as THREE from 'three';
import { getFloorFinish, getWallFinish } from '../../data/catalog';
import { mulberry32 } from '../geometry';

/* ------------------------------------------------------------------ */
/* Canvas helpers                                                      */
/* ------------------------------------------------------------------ */

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return [c, ctx];
}

function toTexture(c: HTMLCanvasElement, srgb: boolean, repeat = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

type Painter = (ctx: CanvasRenderingContext2D, size: number, rnd: () => number) => void;

function paintTexture(size: number, seed: number, srgb: boolean, painter: Painter, repeat = true): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size, size);
  painter(ctx, size, mulberry32(seed));
  return toTexture(c, srgb, repeat);
}

/* ------------------------------------------------------------------ */
/* Procedural finish painters                                          */
/* ------------------------------------------------------------------ */

/** Fine horizontal anisotropic brushed micro-streaks (albedo, 1024 to kill moire).
 *  Broad directional sheen bands under the micro-streaks read as real brushed
 *  grain (anisotropic highlight) rather than uniform noise — calm, not sparkly. */
function paintHairlineAlbedo(ctx: CanvasRenderingContext2D, s: number, rnd: () => number): void {
  ctx.fillStyle = '#c9cdd3';
  ctx.fillRect(0, 0, s, s);
  // wide directional sheen bands (brushed anisotropy, low alpha = premium)
  for (let i = 0; i < 8; i++) {
    const y = rnd() * s;
    const h = s * (0.05 + rnd() * 0.11);
    const a = 0.028 + rnd() * 0.04;
    const g = ctx.createLinearGradient(0, y - h, 0, y + h);
    g.addColorStop(0, 'rgba(240,244,250,0)');
    g.addColorStop(0.5, `rgba(240,244,250,${a})`);
    g.addColorStop(1, 'rgba(240,244,250,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y - h, s, h * 2);
  }
  for (let i = 0; i < 5600; i++) {
    const y = rnd() * s;
    const l = 184 + Math.floor(rnd() * 56);
    ctx.strokeStyle = `rgba(${l},${l + 2},${l + 6},${0.07 + rnd() * 0.13})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(s, y + (rnd() - 0.5) * 1.5);
    ctx.stroke();
  }
}

function paintHairlineRough(ctx: CanvasRenderingContext2D, s: number, rnd: () => number): void {
  ctx.fillStyle = '#4a4a4a'; // ~0.29
  ctx.fillRect(0, 0, s, s);
  // directional polish bands: smoother along the brush → anisotropic streak highlight
  for (let i = 0; i < 6; i++) {
    const y = rnd() * s;
    const h = s * (0.04 + rnd() * 0.09);
    const v = Math.floor((0.2 + rnd() * 0.05) * 255);
    const g = ctx.createLinearGradient(0, y - h, 0, y + h);
    g.addColorStop(0, 'rgba(74,74,74,0)');
    g.addColorStop(0.5, `rgba(${v},${v},${v},0.3)`);
    g.addColorStop(1, 'rgba(74,74,74,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y - h, s, h * 2);
  }
  for (let i = 0; i < 4600; i++) {
    const y = rnd() * s;
    const v = Math.floor((0.23 + rnd() * 0.12) * 255);
    ctx.strokeStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(s, y);
    ctx.stroke();
  }
}

function paintHairlineBump(ctx: CanvasRenderingContext2D, s: number, rnd: () => number): void {
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 3600; i++) {
    const y = rnd() * s;
    const v = 118 + Math.floor(rnd() * 20);
    ctx.strokeStyle = `rgba(${v},${v},${v},0.25)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(s, y);
    ctx.stroke();
  }
}

function paintMirrorRough(ctx: CanvasRenderingContext2D, s: number, rnd: () => number): void {
  ctx.fillStyle = '#171717'; // ~0.09
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 300; i++) {
    const x = rnd() * s;
    const y = rnd() * s;
    const r = 10 + rnd() * 50;
    const v = Math.floor((0.08 + rnd() * 0.04) * 255);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v},${v},${v},0.5)`);
    g.addColorStop(1, 'rgba(23,23,23,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

/** Fine low-contrast etched micro-lattice over mirror background (anisotropic sheen). */
function paintEtchedGeo(ctx: CanvasRenderingContext2D, s: number, rnd: () => number, mode: 'albedo' | 'rough' | 'bump', gold: boolean): void {
  const base = mode === 'albedo' ? (gold ? '#c8b078' : '#a8adb5') : mode === 'rough' ? '#333333' : '#808080';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);
  const cell = s / 28;
  const motif = mode === 'albedo' ? (gold ? 'rgba(105,80,36,0.15)' : 'rgba(70,75,84,0.12)') : mode === 'rough' ? '#4d4d4d' : '#6e6e6e';
  const edge = mode === 'albedo' ? 'rgba(255,255,255,0.06)' : mode === 'rough' ? '#2e2e2e' : '#949494';
  for (let ix = -1; ix < 29; ix++) {
    for (let iy = -1; iy < 29; iy++) {
      // per-motif jitter breaks translational repetition (etched, not printed)
      const cx = ix * cell + cell / 2 + (iy % 2 ? cell / 2 : 0) + (rnd() - 0.5) * cell * 0.42;
      const cy = iy * cell + cell / 2 + (rnd() - 0.5) * cell * 0.42;
      const r = cell * 0.34 * (0.82 + rnd() * 0.36);
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.fillStyle = motif;
      ctx.fill();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  // second, finer scale lattice at low alpha for multi-scale etch depth
  const cell2 = cell * 0.37;
  ctx.fillStyle = mode === 'albedo' ? (gold ? 'rgba(105,80,36,0.05)' : 'rgba(70,75,84,0.04)') : mode === 'rough' ? '#3a3a3a' : '#787878';
  for (let ix = 0; ix < s / cell2; ix++) {
    for (let iy = 0; iy < s / cell2; iy++) {
      const cx = ix * cell2 + cell2 / 2 + (rnd() - 0.5) * cell2 * 0.5;
      const cy = iy * cell2 + cell2 / 2 + (rnd() - 0.5) * cell2 * 0.5;
      const r = cell2 * 0.3;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.fill();
    }
  }
  // brushed anisotropic streak overlay so highlights streak like real etched Ti
  for (let i = 0; i < 1600; i++) {
    const y = rnd() * s;
    if (mode === 'albedo') ctx.strokeStyle = `rgba(255,255,255,${0.02 + rnd() * 0.05})`;
    else if (mode === 'rough') ctx.strokeStyle = `rgba(38,38,38,${0.1 + rnd() * 0.15})`;
    else ctx.strokeStyle = `rgba(140,140,140,${0.1 + rnd() * 0.12})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(s, y);
    ctx.stroke();
  }
}

/** Dark obsidian mirror micro-polish (ES-002). */
function paintObsidianRough(ctx: CanvasRenderingContext2D, s: number, rnd: () => number): void {
  ctx.fillStyle = '#616161'; // ~0.38 — dark mirror, blurred enough to tame key-light hotspots
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 420; i++) {
    const x = rnd() * s;
    const y = rnd() * s;
    const r = 8 + rnd() * 46;
    const v = Math.floor((0.34 + rnd() * 0.1) * 255);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v},${v},${v},0.45)`);
    g.addColorStop(1, 'rgba(97,97,97,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

/** Flowing vertical wave / ribbon etch. */
function paintEtchedWave(ctx: CanvasRenderingContext2D, s: number, rnd: () => number, mode: 'albedo' | 'rough' | 'bump'): void {
  ctx.fillStyle = mode === 'albedo' ? '#d6d9de' : mode === 'rough' ? '#1a1a1a' : '#808080';
  ctx.fillRect(0, 0, s, s);
  const ribbons = 7;
  for (let i = 0; i < ribbons; i++) {
    const x0 = (i + 0.5) * (s / ribbons);
    const amp = s * 0.035 * (0.6 + rnd() * 0.8);
    const phase = rnd() * Math.PI * 2;
    const width = s * 0.028;
    ctx.beginPath();
    for (let y = 0; y <= s; y += 4) {
      const x = x0 + Math.sin((y / s) * Math.PI * 4 + phase) * amp;
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = mode === 'albedo' ? 'rgba(112,118,126,0.5)' : mode === 'rough' ? '#666666' : '#5e5e5e';
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.strokeStyle = mode === 'albedo' ? 'rgba(255,255,255,0.28)' : mode === 'rough' ? '#242424' : '#a8a8a8';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

/** Rich layered walnut grain with cathedral rings. */
function paintWalnut(ctx: CanvasRenderingContext2D, s: number, rnd: () => number, mode: 'albedo' | 'rough' | 'bump'): void {
  if (mode === 'albedo') {
    const g = ctx.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, '#5b3a26');
    g.addColorStop(0.45, '#6d4730');
    g.addColorStop(0.75, '#54331f');
    g.addColorStop(1, '#63402a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  } else {
    ctx.fillStyle = mode === 'rough' ? '#8c8c8c' : '#808080'; // ~0.55
    ctx.fillRect(0, 0, s, s);
  }
  // long grain streaks (horizontal)
  for (let i = 0; i < 240; i++) {
    const y = rnd() * s;
    const wob = 2 + rnd() * 7;
    const phase = rnd() * Math.PI * 2;
    ctx.beginPath();
    for (let x = 0; x <= s; x += 8) {
      const yy = y + Math.sin((x / s) * Math.PI * 2 + phase) * wob;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    if (mode === 'albedo') {
      const dark = rnd() < 0.5;
      ctx.strokeStyle = dark ? `rgba(38,22,12,${0.12 + rnd() * 0.22})` : `rgba(168,116,72,${0.08 + rnd() * 0.16})`;
    } else if (mode === 'rough') {
      const v = Math.floor((0.48 + rnd() * 0.14) * 255);
      ctx.strokeStyle = `rgba(${v},${v},${v},0.5)`;
    } else {
      const v = 104 + Math.floor(rnd() * 48);
      ctx.strokeStyle = `rgba(${v},${v},${v},0.5)`;
    }
    ctx.lineWidth = 0.8 + rnd() * 2.2;
    ctx.stroke();
  }
  // cathedral grain rings
  for (let i = 0; i < 5; i++) {
    const cx = rnd() * s;
    const cy = rnd() * s;
    for (let r = 8; r < 90; r += 7 + rnd() * 6) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 2.4, r, 0, 0, Math.PI * 2);
      ctx.strokeStyle = mode === 'albedo' ? 'rgba(32,18,10,0.14)' : mode === 'rough' ? 'rgba(120,120,120,0.35)' : 'rgba(96,96,96,0.4)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
}

/** Crisp vertical 3D fluted ribs, warm white. */
function paintFluted(ctx: CanvasRenderingContext2D, s: number, _rnd: () => number, mode: 'albedo' | 'rough' | 'bump'): void {
  const ribs = 16;
  const w = s / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * w;
    if (mode === 'bump') {
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, '#3c3c3c');
      g.addColorStop(0.28, '#c8c8c8');
      g.addColorStop(0.5, '#ffffff');
      g.addColorStop(0.72, '#c8c8c8');
      g.addColorStop(1, '#3c3c3c');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, w + 1, s);
    } else if (mode === 'albedo') {
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, '#cfc7ba');
      g.addColorStop(0.35, '#f4efe6');
      g.addColorStop(0.55, '#faf6ee');
      g.addColorStop(0.8, '#e8e1d4');
      g.addColorStop(1, '#cfc7ba');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, w + 1, s);
    } else {
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, '#9a9a9a');
      g.addColorStop(0.5, '#6e6e6e');
      g.addColorStop(1, '#9a9a9a');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, w + 1, s);
    }
  }
}

/** Powder-coat micro orange peel (RAL 7035 light grey). */
function paintPowder(ctx: CanvasRenderingContext2D, s: number, rnd: () => number, mode: 'albedo' | 'rough' | 'bump'): void {
  ctx.fillStyle = mode === 'albedo' ? '#d8dad7' : mode === 'rough' ? '#5c5c5c' : '#808080';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 4200; i++) {
    const x = rnd() * s;
    const y = rnd() * s;
    const r = 0.8 + rnd() * 2.4;
    if (mode === 'bump') {
      const v = 108 + Math.floor(rnd() * 44);
      ctx.fillStyle = `rgba(${v},${v},${v},0.5)`;
    } else if (mode === 'rough') {
      const v = Math.floor((0.3 + rnd() * 0.14) * 255);
      ctx.fillStyle = `rgba(${v},${v},${v},0.4)`;
    } else {
      const v = 205 + Math.floor(rnd() * 26);
      ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Commercial mineral-fleck PVC vinyl. */
function paintPvc(ctx: CanvasRenderingContext2D, s: number, rnd: () => number, dark: boolean, mode: 'albedo' | 'rough' | 'bump'): void {
  ctx.fillStyle = mode === 'albedo' ? (dark ? '#3b4046' : '#e7e4dd') : mode === 'rough' ? '#8a8a8a' : '#808080';
  ctx.fillRect(0, 0, s, s);
  const flecks = dark ? ['#5a6169', '#272b30', '#767e87', '#9aa1a9', '#4a5058'] : ['#cfc9be', '#f4f1ea', '#b8b2a6', '#d9d4c9', '#a8a296'];
  for (let i = 0; i < 3600; i++) {
    const x = rnd() * s;
    const y = rnd() * s;
    const r = 0.6 + rnd() * 2.6;
    ctx.fillStyle = flecks[Math.floor(rnd() * flecks.length)];
    ctx.globalAlpha = mode === 'albedo' ? 0.5 + rnd() * 0.4 : 0.3;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.5 + rnd() * 0.7), rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Multi-octave veined marble base. */
function paintMarbleBase(ctx: CanvasRenderingContext2D, s: number, rnd: () => number, warm: boolean): void {
  const g = ctx.createLinearGradient(0, 0, s, s);
  if (warm) {
    g.addColorStop(0, '#f2ead9');
    g.addColorStop(0.5, '#efe5d0');
    g.addColorStop(1, '#f5eede');
  } else {
    g.addColorStop(0, '#f4f4f2');
    g.addColorStop(0.5, '#ececea');
    g.addColorStop(1, '#f6f6f4');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  // soft cloud patches
  for (let i = 0; i < 40; i++) {
    const x = rnd() * s;
    const y = rnd() * s;
    const r = s * (0.06 + rnd() * 0.16);
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    const v = warm ? 'rgba(214,199,170,' : 'rgba(190,192,196,';
    rg.addColorStop(0, `${v}${0.05 + rnd() * 0.08})`);
    rg.addColorStop(1, `${v}0)`);
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // veins: random-walk polylines with shadow blur
  for (let i = 0; i < 26; i++) {
    let x = rnd() * s;
    let y = rnd() * s;
    let ang = rnd() * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 24 + Math.floor(rnd() * 30);
    for (let k = 0; k < steps; k++) {
      ang += (rnd() - 0.5) * 0.9;
      x += Math.cos(ang) * (s * 0.02);
      y += Math.sin(ang) * (s * 0.02);
      ctx.lineTo(x, y);
    }
    const major = rnd() < 0.3;
    ctx.strokeStyle = warm ? `rgba(120,98,70,${major ? 0.38 : 0.17})` : `rgba(96,100,108,${major ? 0.38 : 0.17})`;
    ctx.lineWidth = major ? 2.4 : 1.1;
    ctx.shadowColor = warm ? 'rgba(120,98,70,0.25)' : 'rgba(96,100,108,0.25)';
    ctx.shadowBlur = major ? 7 : 3;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}

type MarbleBorder = 'DP-001' | 'DP-004' | 'DS-007' | 'DS-010' | 'FL-103' | 'plain';

function paintMarbleBorder(ctx: CanvasRenderingContext2D, s: number, border: MarbleBorder): void {
  const m = s * 0.055; // border inset
  const bw = s * 0.035; // band width
  switch (border) {
    case 'DP-001': {
      ctx.strokeStyle = '#15161a';
      ctx.lineWidth = bw;
      ctx.strokeRect(m, m, s - 2 * m, s - 2 * m);
      ctx.strokeStyle = 'rgba(21,22,26,0.85)';
      ctx.lineWidth = bw * 0.28;
      ctx.strokeRect(m + bw * 1.1, m + bw * 1.1, s - 2 * (m + bw * 1.1), s - 2 * (m + bw * 1.1));
      break;
    }
    case 'DP-004': {
      ctx.strokeStyle = '#23262c';
      ctx.lineWidth = bw * 1.35;
      ctx.strokeRect(m, m, s - 2 * m, s - 2 * m);
      // geometric notches
      ctx.fillStyle = '#e8e8e6';
      const step = s / 14;
      for (let i = 1; i < 14; i++) {
        const p = i * step;
        ctx.fillRect(p - step * 0.16, m - bw * 0.4, step * 0.32, bw * 0.8);
        ctx.fillRect(p - step * 0.16, s - m - bw * 0.4, step * 0.32, bw * 0.8);
        ctx.fillRect(m - bw * 0.4, p - step * 0.16, bw * 0.8, step * 0.32);
        ctx.fillRect(s - m - bw * 0.4, p - step * 0.16, bw * 0.8, step * 0.32);
      }
      break;
    }
    case 'DS-007': {
      ctx.fillStyle = '#2b2e34';
      ctx.fillRect(0, 0, s * 0.16, s);
      ctx.fillRect(s * 0.84, 0, s * 0.16, s);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let i = 0; i < 240; i++) {
        const side = i % 2 === 0 ? 0 : s * 0.84;
        ctx.fillRect(side + Math.random() * s * 0.16, Math.random() * s, 2, 2);
      }
      ctx.strokeStyle = '#171a1f';
      ctx.lineWidth = s * 0.008;
      ctx.strokeRect(s * 0.16, 0, s * 0.68, s);
      break;
    }
    case 'DS-010': {
      ctx.fillStyle = '#dcdcd8';
      ctx.fillRect(s * 0.36, 0, s * 0.28, s);
      for (let i = 0; i < 1500; i++) {
        const x = s * 0.36 + Math.random() * s * 0.28;
        const y = Math.random() * s;
        const v = Math.random();
        ctx.fillStyle = v < 0.5 ? 'rgba(43,46,52,0.55)' : 'rgba(160,160,156,0.6)';
        ctx.fillRect(x, y, 1.6 + Math.random() * 2.4, 1.6 + Math.random() * 2.4);
      }
      ctx.strokeStyle = '#2b2e34';
      ctx.lineWidth = s * 0.006;
      ctx.beginPath();
      ctx.moveTo(s * 0.36, 0);
      ctx.lineTo(s * 0.36, s);
      ctx.moveTo(s * 0.64, 0);
      ctx.lineTo(s * 0.64, s);
      ctx.stroke();
      break;
    }
    case 'FL-103': {
      ctx.strokeStyle = '#2a1d14';
      ctx.lineWidth = bw * 1.2;
      ctx.strokeRect(m, m, s - 2 * m, s - 2 * m);
      ctx.strokeStyle = '#b08d4f';
      ctx.lineWidth = bw * 0.34;
      ctx.strokeRect(m + bw * 0.95, m + bw * 0.95, s - 2 * (m + bw * 0.95), s - 2 * (m + bw * 0.95));
      break;
    }
    default:
      break;
  }
}

/* ------------------------------------------------------------------ */
/* Finish material cache (LRU materials + refcounted shared textures)  */
/* ------------------------------------------------------------------ */

interface TexSet {
  map?: THREE.Texture;
  roughnessMap?: THREE.Texture;
  bumpMap?: THREE.Texture;
}

const texCache = new Map<string, { set: TexSet; refs: number }>();

function acquireTex(key: string, build: () => TexSet): TexSet {
  let e = texCache.get(key);
  if (!e) {
    e = { set: build(), refs: 0 };
    texCache.set(key, e);
  }
  e.refs++;
  return e.set;
}

function releaseTex(key: string): void {
  const e = texCache.get(key);
  if (!e) return;
  e.refs = Math.max(0, e.refs - 1);
  // Disposal is deferred to sweepTexCache: a texture must NEVER be freed while
  // any live material still references it (e.g. cutaway clones that share these
  // maps outside this cache). Disposing an in-use texture forces a re-upload
  // that permanently inflates gl.info.memory.textures.
}

interface FinishEntry {
  material: THREE.MeshStandardMaterial;
  texKey: string;
  lastUsed: number;
}

const FINISH_CACHE_MAX = 6;
const finishCache = new Map<string, FinishEntry>();

let sceneRef: THREE.Scene | null = null;

/** Bound by StudioCanvas so cache sweeps can protect materials still mounted. */
export function bindSceneRef(s: THREE.Scene | null): void {
  sceneRef = s;
}

/** Materials currently attached to scene meshes (eviction must never orphan them). */
export function liveMaterialSet(): Set<THREE.Material> {
  const live = new Set<THREE.Material>();
  if (!sceneRef) return live;
  sceneRef.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const m = mesh.material;
    if (Array.isArray(m)) m.forEach((x) => live.add(x));
    else if (m) live.add(m);
  });
  return live;
}

/** Every texture referenced by a live mesh material (incl. cutaway clones that
 *  share finish maps but live outside this cache). A texSet may only be freed
 *  when none of its maps appear here. */
function liveTextureSet(): Set<THREE.Texture> {
  const live = new Set<THREE.Texture>();
  if (!sceneRef) return live;
  sceneRef.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      const sm = m as THREE.MeshStandardMaterial;
      for (const t of [sm.map, sm.roughnessMap, sm.bumpMap, sm.normalMap, sm.metalnessMap, sm.aoMap, sm.emissiveMap]) {
        if (t) live.add(t);
      }
    }
  });
  return live;
}

/** Free texSets that are unreferenced by the cache AND by any live material. */
function sweepTexCache(liveTex: Set<THREE.Texture>): void {
  for (const [k, e] of [...texCache]) {
    if (e.refs > 0) continue;
    const inUse =
      (e.set.map && liveTex.has(e.set.map)) ||
      (e.set.roughnessMap && liveTex.has(e.set.roughnessMap)) ||
      (e.set.bumpMap && liveTex.has(e.set.bumpMap));
    if (inUse) continue;
    e.set.map?.dispose();
    e.set.roughnessMap?.dispose();
    e.set.bumpMap?.dispose();
    texCache.delete(k);
  }
}

/** Evict stale entries that are no longer mounted, so preset/locale/custom
 *  finish churn releases GPU textures promptly (never orphans live materials,
 *  which would re-upload disposed textures outside cache tracking).
 *  Runs post-commit (per-frame), never during React render: the live sets are
 *  only stable once the reconciler has committed. Texture disposal is guarded
 *  by liveTextureSet so shared maps (cutaway clones) are never freed in use. */
const STALE_MS = 250;
function sweepFinishCache(): void {
  const now = performance.now();
  const live = liveMaterialSet();
  for (const [k, e] of [...finishCache]) {
    if (now - e.lastUsed > STALE_MS && !live.has(e.material)) {
      finishCache.delete(k);
      e.material.dispose();
      releaseTex(e.texKey);
    }
  }
  while (finishCache.size > FINISH_CACHE_MAX) {
    // oldest non-live entry past the stale window (never evict mounted materials)
    let oldestKey: string | null = null;
    let oldestAge = STALE_MS;
    for (const [k, e] of finishCache) {
      const age = now - e.lastUsed;
      if (age > oldestAge && !live.has(e.material)) {
        oldestAge = age;
        oldestKey = k;
      }
    }
    if (!oldestKey) break;
    const oldest = finishCache.get(oldestKey);
    finishCache.delete(oldestKey);
    if (oldest) {
      oldest.material.dispose();
      releaseTex(oldest.texKey);
    }
  }
  // Deferred disposal: free any texSet that is unreferenced by the cache AND
  // not used by a currently mounted material (prevents both leaks and orphaning).
  sweepTexCache(liveTextureSet());
}

/** Per-frame cache sweep (demand frameloop): releases stale unmounted finishes. */
export function sweepMaterialCaches(): void {
  sweepFinishCache();
}

function cacheGet(key: string): FinishEntry | undefined {
  const e = finishCache.get(key);
  if (e) {
    e.lastUsed = performance.now();
    finishCache.delete(key);
    finishCache.set(key, e); // touch (LRU)
  }
  sweepFinishCache();
  return e;
}

function cacheSet(key: string, entry: FinishEntry): FinishEntry {
  entry.lastUsed = performance.now();
  finishCache.set(key, entry);
  sweepFinishCache();
  return entry;
}

type MetalKind = 'hairline-ss' | 'mirror-ss' | 'obsidian' | 'etched-geo' | 'etched-wave' | 'wood-walnut' | 'fluted-3d' | 'painted-steel';

function buildTexSet(kind: MetalKind, gold: boolean): TexSet {
  const S = kind === 'hairline-ss' ? 1024 : 512;
  switch (kind) {
    case 'hairline-ss':
      return {
        map: paintTexture(S, 101, true, paintHairlineAlbedo),
        roughnessMap: paintTexture(S, 102, false, paintHairlineRough),
        bumpMap: paintTexture(S, 103, false, paintHairlineBump),
      };
    case 'mirror-ss':
      return {
        roughnessMap: paintTexture(S, 202, false, paintMirrorRough),
      };
    case 'obsidian':
      return {
        roughnessMap: paintTexture(S, 212, false, paintObsidianRough),
      };
    case 'etched-geo':
      return {
        map: paintTexture(S, 301, true, (c, s, r) => paintEtchedGeo(c, s, r, 'albedo', gold)),
        roughnessMap: paintTexture(S, 302, false, (c, s, r) => paintEtchedGeo(c, s, r, 'rough', gold)),
        bumpMap: paintTexture(S, 303, false, (c, s, r) => paintEtchedGeo(c, s, r, 'bump', gold)),
      };
    case 'etched-wave':
      return {
        map: paintTexture(S, 401, true, (c, s, r) => paintEtchedWave(c, s, r, 'albedo')),
        roughnessMap: paintTexture(S, 402, false, (c, s, r) => paintEtchedWave(c, s, r, 'rough')),
      };
    case 'wood-walnut':
      return {
        map: paintTexture(S, 501, true, (c, s, r) => paintWalnut(c, s, r, 'albedo')),
      };
    case 'fluted-3d':
      return {
        map: paintTexture(S, 601, true, (c, s, r) => paintFluted(c, s, r, 'albedo')),
        bumpMap: paintTexture(S, 603, false, (c, s, r) => paintFluted(c, s, r, 'bump')),
      };
    case 'painted-steel':
      return {
        map: paintTexture(S, 701, true, (c, s, r) => paintPowder(c, s, r, 'albedo')),
        bumpMap: paintTexture(S, 703, false, (c, s, r) => paintPowder(c, s, r, 'bump')),
      };
  }
}

function buildMetalEntry(kind: MetalKind, gold: boolean, tint: string | null): FinishEntry {
  const texKey = `tex:${kind}:${gold ? 'gold' : 'std'}`;
  const set = acquireTex(texKey, () => buildTexSet(kind, gold));
  const params: THREE.MeshStandardMaterialParameters = {
    metalness: 1,
    roughness: 1,
    envMapIntensity: 1.0,
    map: set.map ?? null,
    roughnessMap: set.roughnessMap ?? null,
    bumpMap: set.bumpMap ?? null,
  };
  switch (kind) {
    case 'hairline-ss':
      params.bumpScale = 0.008;
      params.envMapIntensity = 1.12;
      break;
    case 'mirror-ss':
      params.color = new THREE.Color('#e9ebef');
      params.envMapIntensity = 1.4;
      break;
    case 'obsidian':
      params.color = new THREE.Color('#12151a');
      params.envMapIntensity = 1.35;
      break;
    case 'etched-geo':
      params.bumpScale = 0.004;
      params.envMapIntensity = 1.25;
      break;
    case 'etched-wave':
      params.envMapIntensity = 1.25;
      break;
    case 'wood-walnut':
      params.metalness = 0;
      params.roughness = 0.55;
      params.envMapIntensity = 0.55;
      break;
    case 'fluted-3d':
      params.bumpScale = 0.02;
      params.roughness = 0.5;
      params.metalness = 0.05;
      params.envMapIntensity = 0.7;
      break;
    case 'painted-steel':
      params.bumpScale = 0.004;
      params.roughness = 0.36;
      params.metalness = 0.25;
      params.envMapIntensity = 0.8;
      if (tint) params.color = new THREE.Color(tint);
      break;
  }
  const material = new THREE.MeshStandardMaterial(params);
  return { material, texKey, lastUsed: 0 };
}

function resolveMetalKind(code: string, generator: string | undefined): { kind: MetalKind; gold: boolean } {
  const g = (generator ?? '').toLowerCase();
  const c = code.toUpperCase();
  const gold = c.includes('GOLD') || g.includes('gold');
  if (g.includes('obsidian') || c === 'ES-002') return { kind: 'obsidian', gold };
  if (g.includes('mirror') || c.startsWith('MR')) return { kind: 'mirror-ss', gold };
  if (g.includes('wave') || c === 'ES-003') return { kind: 'etched-wave', gold };
  if (g.includes('etch') || g.includes('geo') || g.includes('diamond') || c.startsWith('ES') || c.startsWith('TI-'))
    return { kind: 'etched-geo', gold };
  if (g.includes('wood') || g.includes('walnut') || c === 'FM088') return { kind: 'wood-walnut', gold };
  if (g.includes('flut') || c === 'FM102') return { kind: 'fluted-3d', gold };
  if (g.includes('paint') || g.includes('powder') || g.includes('ral') || c.startsWith('RAL'))
    return { kind: 'painted-steel', gold };
  return { kind: 'hairline-ss', gold };
}

/** Cached PBR material for a wall / front-return finish code. */
export function getWallMaterial(code: string): THREE.MeshStandardMaterial {
  const finish = getWallFinish(code);
  const { kind, gold } = resolveMetalKind(finish.code, finish.generator);
  const key = `wall:${kind}:${gold ? 'gold' : 'std'}:${kind === 'painted-steel' ? finish.color : ''}`;
  const hit = cacheGet(key);
  if (hit) return hit.material;
  return cacheSet(key, buildMetalEntry(kind, gold, kind === 'painted-steel' ? finish.color : null)).material;
}

/** Cached PBR material for the door leaf finish (doors carry no color data). */
export function getDoorMaterial(code: string): THREE.MeshStandardMaterial {
  const c = code.toLowerCase();
  const kind: MetalKind = c.includes('mirror')
    ? 'mirror-ss'
    : c.includes('etch') || c.includes('gold') || c.includes('ti-')
      ? 'etched-geo'
      : c.includes('wave')
        ? 'etched-wave'
        : c.includes('paint') || c.includes('ral')
          ? 'painted-steel'
          : 'hairline-ss';
  const gold = c.includes('gold');
  const key = `door:${kind}:${gold ? 'gold' : 'std'}`;
  const hit = cacheGet(key);
  if (hit) return hit.material;
  return cacheSet(key, buildMetalEntry(kind, gold, null)).material;
}

/** Cached PBR material for a floor finish code, with architectural inlay borders. */
export function getFloorMaterial(code: string): THREE.MeshStandardMaterial {
  const finish = getFloorFinish(code);
  const c = finish.code.toUpperCase();
  const g = (finish.generator ?? '').toLowerCase();
  let border: MarbleBorder = 'plain';
  let warm = false;
  let pvc: 'light' | 'dark' | null = null;
  if (c === 'DP-001') border = 'DP-001';
  else if (c === 'DP-004') border = 'DP-004';
  else if (c === 'DS-007') border = 'DS-007';
  else if (c === 'DS-010') border = 'DS-010';
  else if (c === 'FL-103') {
    border = 'FL-103';
    warm = true;
  } else if (g.includes('pvc') || c.startsWith('BN')) {
    pvc = c === 'BN2038' || g.includes('dark') ? 'dark' : 'light';
  } else if (g.includes('marble') || c.startsWith('DP') || c.startsWith('DS') || c.startsWith('FL')) {
    border = 'plain';
  } else {
    pvc = 'light';
  }
  const key = `floor:${pvc ? `pvc-${pvc}` : `marble-${border}-${warm}`}`;
  const hit = cacheGet(key);
  if (hit) return hit.material;

  const texKey = `tex:${key}`;
  const set = acquireTex(texKey, () => {
    const S = pvc ? 512 : 1024;
    if (pvc) {
      return {
        map: paintTexture(S, pvc === 'dark' ? 811 : 801, true, (ctx, s, r) => paintPvc(ctx, s, r, pvc === 'dark', 'albedo'), false),
        roughnessMap: paintTexture(S, pvc === 'dark' ? 812 : 802, false, (ctx, s, r) => paintPvc(ctx, s, r, pvc === 'dark', 'rough'), false),
      };
    }
    return {
      map: paintTexture(
        S,
        901,
        true,
        (ctx, s, r) => {
          paintMarbleBase(ctx, s, r, warm);
          paintMarbleBorder(ctx, s, border);
        },
        false,
      ),
      roughnessMap: paintTexture(S, 902, false, (ctx, s, r) => {
        ctx.fillStyle = '#8c8c8c'; // ~0.55 — blurs grazing softbox reflection below clipping
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 500; i++) {
          const v = Math.floor((0.5 + r() * 0.12) * 255);
          ctx.fillStyle = `rgba(${v},${v},${v},0.4)`;
          ctx.beginPath();
          ctx.arc(r() * s, r() * s, 4 + r() * 26, 0, Math.PI * 2);
          ctx.fill();
        }
      }, false),
    };
  });
  const material = new THREE.MeshPhysicalMaterial({
    metalness: 0,
    roughness: 1,
    map: set.map ?? null,
    roughnessMap: set.roughnessMap ?? null,
    envMapIntensity: pvc ? 0.4 : 0.5,
    specularIntensity: 0.5,
  });
  return cacheSet(key, { material, texKey, lastUsed: 0 }).material;
}

/* ------------------------------------------------------------------ */
/* Shared singleton materials & utility textures                       */
/* ------------------------------------------------------------------ */

let aoTexture: THREE.CanvasTexture | null = null;

/** Baked 256x256 corner AO (edge darkening), sampled through uv1. */
export function getCornerAO(): THREE.CanvasTexture {
  if (aoTexture) return aoTexture;
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  const edge = 52;
  const sides: Array<[number, number, number, number]> = [
    [0, 0, 0, edge],
    [0, 256, 0, 256 - edge],
    [0, 0, edge, 0],
    [256, 0, 256 - edge, 0],
  ];
  for (const [x0, y0, x1, y1] of sides) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(0,0,0,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  for (const [cx, cy] of [
    [0, 0],
    [256, 0],
    [0, 256],
    [256, 256],
  ]) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 84);
    g.addColorStop(0, 'rgba(0,0,0,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  aoTexture = toTexture(c, false, false);
  aoTexture.channel = 1;
  return aoTexture;
}

let glowTexture: THREE.CanvasTexture | null = null;

/** Soft radial gradient used by zero-cost additive glow planes. */
export function getGlowTexture(): THREE.CanvasTexture {
  if (glowTexture) return glowTexture;
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,244,224,0.10)');
  g.addColorStop(0.45, 'rgba(255,238,210,0.18)');
  g.addColorStop(0.75, 'rgba(255,238,210,0.45)');
  g.addColorStop(1, 'rgba(255,238,210,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  glowTexture = toTexture(c, true, false);
  return glowTexture;
}

let diffuserTexture: THREE.CanvasTexture | null = null;

/** Acrylic diffuser micro-detail: louver lines, perforation, edge falloff. */
export function getDiffuserTexture(): THREE.CanvasTexture {
  if (diffuserTexture) return diffuserTexture;
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#f4efe4';
  ctx.fillRect(0, 0, 512, 512);
  // subtle radial falloff so the panel never reads as a flat clipped billboard
  const g = ctx.createRadialGradient(256, 256, 40, 256, 256, 300);
  g.addColorStop(0, 'rgba(255,252,244,0.55)');
  g.addColorStop(0.7, 'rgba(226,218,200,0.30)');
  g.addColorStop(1, 'rgba(176,168,150,0.65)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  // fine louvers
  ctx.strokeStyle = 'rgba(140,132,114,0.22)';
  ctx.lineWidth = 1.5;
  for (let y = 4; y < 512; y += 10) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  // faint perforation grid
  ctx.fillStyle = 'rgba(130,122,106,0.14)';
  for (let y = 10; y < 512; y += 16) {
    for (let x = 10; x < 512; x += 16) {
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  diffuserTexture = toTexture(c, true, false);
  return diffuserTexture;
}

let contactBlobTexture: THREE.CanvasTexture | null = null;

/** Soft radial contact-shadow pool (zero render-target cost, adapts via scale). */
export function getContactBlobTexture(): THREE.CanvasTexture {
  if (contactBlobTexture) return contactBlobTexture;
  const [c, ctx] = makeCanvas(512, 512);
  const g = ctx.createRadialGradient(256, 256, 20, 256, 256, 252);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.85, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  contactBlobTexture = toTexture(c, true, false);
  return contactBlobTexture;
}

export const sharedMaterials = {
  /** Matte charcoal reveal channels / shadow gaps / sill grooves. Deepened so
   *  wall reveals read as genuine shadow depth, not a painted stripe. */
  reveal: new THREE.MeshStandardMaterial({ color: '#0c0f14', roughness: 0.92, metalness: 0.08 }),
  /** Extruded aluminum sill — a touch more polish so architectural bevels catch
   *  a crisp (but never blown) edge highlight. */
  aluminum: new THREE.MeshStandardMaterial({ color: '#c8cdd4', roughness: 0.38, metalness: 0.9, envMapIntensity: 1.25 }),
  /** Warm acrylic ceiling diffuser — unlit so luminance is deterministic
   *  (micro-louvered canvas map, tone-mapped, never clips). */
  diffuser: new THREE.MeshBasicMaterial({
    color: '#e6e0d2',
    map: getDiffuserTexture(),
    toneMapped: true,
  }),
  /** Recessed LED downlight disc. */
  led: new THREE.MeshStandardMaterial({
    color: '#fff8ec',
    emissive: new THREE.Color('#ffedd0'),
    emissiveIntensity: 1.6,
    roughness: 0.4,
    metalness: 0,
  }),
  /** Dark anodized downlight trim / ceiling lattice. */
  trimDark: new THREE.MeshStandardMaterial({ color: '#1b1f26', roughness: 0.5, metalness: 0.7 }),
};

/** Dedicated brushed hairline stainless for kickplates / jamb trim / handrails. */
export function getKickplateMaterial(): THREE.MeshStandardMaterial {
  const key = 'trim:hairline-ss';
  const hit = cacheGet(key);
  if (hit) return hit.material;
  return cacheSet(key, buildMetalEntry('hairline-ss', false, null)).material;
}

/** Warm walnut grip sleeve (HC-102) independent of catalog wall entries. */
export function getWoodGripMaterial(): THREE.MeshStandardMaterial {
  const key = 'trim:wood-walnut';
  const hit = cacheGet(key);
  if (hit) return hit.material;
  return cacheSet(key, buildMetalEntry('wood-walnut', false, null)).material;
}

/** Ultra-clean mirror stainless for ceiling panels / trim. */
export function getMirrorTrimMaterial(): THREE.MeshStandardMaterial {
  const key = 'trim:mirror-ss';
  const hit = cacheGet(key);
  if (hit) return hit.material;
  return cacheSet(key, buildMetalEntry('mirror-ss', false, null)).material;
}

/** Brushed graphite-titanium exterior cladding (reads as metal, not a black slab). */
export function getShellMaterial(): THREE.MeshStandardMaterial {
  const key = 'trim:shell-graphite';
  const hit = cacheGet(key);
  if (hit) return hit.material;
  const set = acquireTex('tex:hairline-ss:std', () => buildTexSet('hairline-ss', false));
  const material = new THREE.MeshStandardMaterial({
    color: '#8a919c',
    map: set.map ?? null,
    roughnessMap: set.roughnessMap ?? null,
    bumpMap: set.bumpMap ?? null,
    bumpScale: 0.006,
    metalness: 0.9,
    roughness: 1,
    envMapIntensity: 1.5,
  });
  return cacheSet(key, { material, texKey: 'tex:hairline-ss:std', lastUsed: 0 }).material;
}

/** Additive glow plane material (zero-cost bloom substitute). */
export function makeGlowMaterial(opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    map: getGlowTexture(),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: true,
    side: THREE.DoubleSide,
  });
}
