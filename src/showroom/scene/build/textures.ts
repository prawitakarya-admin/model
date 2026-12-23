import * as THREE from 'three';

/** Deterministic PRNG so captured stills are identical run to run. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export type SurfaceKind = 'limestone' | 'vinyl' | 'marble' | 'terrazzo' | 'granite' | 'epoxy' | 'walnut' | 'plaster' | 'concrete';

export interface SurfaceSpec {
  kind: SurfaceKind;
  base: string; // css colour
  /** tile size in px on the 1024 canvas; 0 = seamless sheet */
  tileX: number;
  tileY: number;
  joint: string;
  rough: [number, number]; // roughness range 0..1
  seed?: number;
  size?: number;
}

export interface SurfaceSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap?: THREE.CanvasTexture;
}

function canvas(n: number) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return c;
}

function tex(c: HTMLCanvasElement, srgb: boolean, aniso = 8) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function shade(hex: string, k: number) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, k);
  return `#${c.getHexString()}`;
}

/** Albedo + roughness (+ normal from a height field) for floors and walls. */
export function makeSurface(spec: SurfaceSpec, withNormal: boolean): SurfaceSet {
  const N = spec.size ?? 1024;
  const r = rng(spec.seed ?? 7);
  const albedo = canvas(N), rough = canvas(N), height = canvas(N);
  const a = albedo.getContext('2d')!, ro = rough.getContext('2d')!, h = height.getContext('2d')!;
  a.fillStyle = spec.base; a.fillRect(0, 0, N, N);
  const rv = (spec.rough[0] + spec.rough[1]) / 2;
  ro.fillStyle = `rgb(${rv * 255},${rv * 255},${rv * 255})`; ro.fillRect(0, 0, N, N);
  h.fillStyle = '#808080'; h.fillRect(0, 0, N, N);

  const tx = spec.tileX || N, ty = spec.tileY || N;
  // per-tile tonal variation (stone is never uniform)
  for (let y = 0; y < N; y += ty) {
    for (let x = 0; x < N; x += tx) {
      const k = (r() - 0.5) * (spec.kind === 'walnut' ? 0.1 : 0.045);
      a.fillStyle = shade(spec.base, k);
      a.fillRect(x, y, tx, ty);
      const rr = spec.rough[0] + r() * (spec.rough[1] - spec.rough[0]);
      ro.fillStyle = `rgb(${rr * 255},${rr * 255},${rr * 255})`;
      ro.fillRect(x, y, tx, ty);
    }
  }

  // material grain
  const grains = spec.kind === 'terrazzo' ? 9000 : spec.kind === 'granite' ? 14000 : spec.kind === 'concrete' || spec.kind === 'epoxy' ? 7000 : 2600;
  for (let i = 0; i < grains; i++) {
    const x = r() * N, y = r() * N;
    const s = spec.kind === 'terrazzo' ? 1 + r() * 4 : spec.kind === 'granite' ? 0.8 + r() * 2.2 : 0.6 + r() * 1.6;
    const k = spec.kind === 'terrazzo' ? (r() < 0.5 ? -0.28 : 0.2) * r() : (r() - 0.5) * 0.12;
    a.globalAlpha = spec.kind === 'terrazzo' ? 0.8 : 0.35;
    a.fillStyle = shade(spec.base, k);
    a.beginPath(); a.arc(x, y, s, 0, Math.PI * 2); a.fill();
  }
  a.globalAlpha = 1;

  // veining for limestone / marble, grain lines for walnut
  if (spec.kind === 'limestone' || spec.kind === 'marble') {
    // broad soft clouds first, then a few long flowing veins (quadratic curves, blurred)
    a.filter = `blur(${Math.round(N / 40)}px)`;
    for (let i = 0; i < 40; i++) {
      a.globalAlpha = 0.08 + r() * 0.08;
      a.fillStyle = shade(spec.base, (r() - 0.5) * 0.12);
      a.beginPath(); a.ellipse(r() * N, r() * N, 40 + r() * N * 0.3, 20 + r() * N * 0.12, r() * Math.PI, 0, Math.PI * 2); a.fill();
    }
    a.filter = spec.kind === 'marble' ? 'blur(1.2px)' : 'blur(2px)';
    a.lineCap = 'round';
    for (let i = 0; i < (spec.kind === 'marble' ? 5 : 4); i++) {
      a.strokeStyle = spec.kind === 'marble' ? shade(spec.base, r() < 0.5 ? 0.22 : -0.12) : shade(spec.base, -0.05);
      a.globalAlpha = 0.12 + r() * 0.16;
      a.lineWidth = 0.6 + r() * 1.4;
      let x = r() * N, y = -20;
      a.beginPath(); a.moveTo(x, y);
      while (y < N + 20) { const nx = x + (r() - 0.5) * 160, ny = y + 60 + r() * 120; a.quadraticCurveTo(x + (r() - 0.5) * 120, (y + ny) / 2, nx, ny); x = nx; y = ny; }
      a.stroke();
    }
    a.filter = 'none';
    a.globalAlpha = 1;
  }
  if (spec.kind === 'walnut') {
    // vertical book-matched grain with gentle waviness
    for (let x = 0; x < N; x += 2) {
      a.globalAlpha = 0.06 + r() * 0.1;
      a.strokeStyle = shade(spec.base, (r() - 0.55) * 0.22);
      a.lineWidth = 1 + r() * 2;
      a.beginPath(); a.moveTo(x, 0);
      for (let y = 0; y <= N; y += 64) a.lineTo(x + Math.sin(y / 90 + x / 37) * 3, y);
      a.stroke();
    }
    a.globalAlpha = 1;
  }

  // joints: dark recessed grout in albedo, lower height, higher roughness
  if (spec.tileX || spec.tileY) {
    a.fillStyle = spec.joint; h.fillStyle = '#3a3a3a'; ro.fillStyle = 'rgb(235,235,235)';
    const jw = spec.kind === 'walnut' ? 3 : 2;
    for (let x = 0; x < N; x += tx) { a.fillRect(x, 0, jw, N); h.fillRect(x, 0, jw, N); ro.fillRect(x, 0, jw, N); }
    for (let y = 0; y < N; y += ty) { a.fillRect(0, y, N, jw); h.fillRect(0, y, N, jw); ro.fillRect(0, y, N, jw); }
  }

  const set: SurfaceSet = { map: tex(albedo, true), roughnessMap: tex(rough, false) };
  if (withNormal) set.normalMap = tex(heightToNormal(height, 2.2), false);
  return set;
}

function heightToNormal(src: HTMLCanvasElement, strength: number) {
  const N = src.width;
  const d = src.getContext('2d')!.getImageData(0, 0, N, N).data;
  const out = canvas(N);
  const ctx = out.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  const H = (x: number, y: number) => d[(((y + N) % N) * N + ((x + N) % N)) * 4] / 255;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * N + x) * 4;
      img.data[i] = (-dx / l * 0.5 + 0.5) * 255;
      img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

/** Brushed hairline stainless: long horizontal streaks (roughness map). */
export function hairlineRoughness(): THREE.CanvasTexture {
  const N = 512, c = canvas(N), x = c.getContext('2d')!, r = rng(42);
  x.fillStyle = 'rgb(80,80,80)'; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 2600; i++) {
    const v = 40 + r() * 110;
    x.fillStyle = `rgba(${v},${v},${v},0.5)`;
    x.fillRect(r() * N - 200, r() * N, 120 + r() * 400, 1);
  }
  const t = tex(c, false, 4);
  t.repeat.set(2, 6);
  return t;
}

/** Soft vertical gradient used for baked contact-shadow strips (alpha). */
export function aoGradient(): THREE.CanvasTexture {
  const c = canvas(64), x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 64, 0, 0);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** Exterior daylight backdrop seen through curtain walls: sky gradient + far skyline + haze. */
export function skyBackdrop(tint: 'day' | 'warm' = 'day'): THREE.CanvasTexture {
  const W = 1024, H = 512, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!, r = rng(11);
  const g = x.createLinearGradient(0, 0, 0, H);
  if (tint === 'warm') { g.addColorStop(0, '#c9d7e4'); g.addColorStop(0.62, '#f4e6d2'); g.addColorStop(1, '#efe2cf'); }
  else { g.addColorStop(0, '#a9c3dc'); g.addColorStop(0.6, '#e5edf2'); g.addColorStop(1, '#f1f0ea'); }
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // distant towers
  for (let layer = 0; layer < 2; layer++) {
    x.fillStyle = layer === 0 ? 'rgba(150,165,180,0.35)' : 'rgba(120,134,150,0.45)';
    let px = 0;
    while (px < W) {
      const w = 30 + r() * 70, h = (layer === 0 ? 90 : 50) + r() * (layer === 0 ? 170 : 110);
      x.fillRect(px, H * 0.72 - h, w, h + H);
      px += w + r() * 22;
    }
  }
  x.fillStyle = 'rgba(244,242,236,0.55)'; x.fillRect(0, H * 0.7, W, H * 0.3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Handrail stripe so travel speed is visible. */
export function stripeTexture(): THREE.CanvasTexture {
  const c = canvas(64), x = c.getContext('2d')!;
  x.fillStyle = '#16171a'; x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#26282c'; x.fillRect(0, 0, 6, 64);
  const t = tex(c, true, 2);
  return t;
}

/** Generic lit shop interior seen through storefront glass (no brands): warm light, shelving, display tables. */
export function shopInterior(): THREE.CanvasTexture {
  const W = 512, H = 384, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!, r = rng(5);
  x.filter = 'blur(2.5px) saturate(0.7)'; // read as an out-of-focus interior behind glass
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#e9dcc6'); g.addColorStop(0.65, '#d2bfa2'); g.addColorStop(1, '#a8957b');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const bands = ['#8c2f39', '#2f5d62', '#b07d2b', '#3d3f58', '#6b7b3a'];
  x.fillStyle = bands[Math.floor(r() * bands.length)]; x.fillRect(0, 0, W, 34);
  for (let i = 0; i < 4; i++) { // shelving bays
    const sx = 20 + i * 124;
    x.fillStyle = 'rgba(60,45,35,0.55)'; x.fillRect(sx, 70, 104, 230);
    for (let k = 0; k < 4; k++) {
      x.fillStyle = 'rgba(250,240,225,0.9)'; x.fillRect(sx + 4, 82 + k * 54, 96, 6);
      for (let j = 0; j < 6; j++) { x.fillStyle = bands[Math.floor(r() * bands.length)]; x.globalAlpha = 0.75; x.fillRect(sx + 8 + j * 15, 52 + k * 54, 11, 28); x.globalAlpha = 1; }
    }
  }
  x.fillStyle = 'rgba(70,52,40,0.7)'; x.fillRect(150, 300, 210, 36); // display table
  x.fillStyle = 'rgba(255,248,230,0.7)'; for (let i = 0; i < 8; i++) x.fillRect(30 + i * 62, 40, 30, 6); // downlights
  x.filter = 'none';
  // storefront glass reflections
  const rg = x.createLinearGradient(0, 0, W, H);
  rg.addColorStop(0, 'rgba(255,255,255,0.0)'); rg.addColorStop(0.45, 'rgba(255,255,255,0.0)'); rg.addColorStop(0.5, 'rgba(255,255,255,0.22)'); rg.addColorStop(0.58, 'rgba(255,255,255,0.0)');
  x.fillStyle = rg; x.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
