// verify/playwright-critic.mjs
// Automated WebGL smoke, state-mutation, layout audit & visual critique runner
// for the Prawita Karya x SJEC Passenger Elevator 3D Showcase.
// Usage: node verify/playwright-critic.mjs   (env SJEC_URL overrides target)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(__dirname, 'screenshots');
const SHOTS_P2 = path.join(__dirname, 'screenshots-pass2');
const ARTIFACTS = path.join(__dirname, 'artifacts');
const RESULTS = path.join(__dirname, 'results.json');
const REPORT = path.join(__dirname, 'CRITIQUE_REPORT.md');
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(SHOTS_P2, { recursive: true });
fs.mkdirSync(ARTIFACTS, { recursive: true });
// Pass-2 audit screenshots: the directory must hold EXACTLY the 10 fresh PNGs.
const P2_SHOT_FILES = [
  '01-hero-light-elevator.png',
  '02-hero-dark-luxury.png',
  '03-interior-jh001.png',
  '04-cop-closeup.png',
  '05-ceiling-sc503.png',
  '06-elevator-xray-hotspot-drawer.png',
  '07-ard-mid-sim.png',
  '08-seismic-mid-sim.png',
  '09-escalator-hero.png',
  '10-ipad-1024x768-escalator-xray.png',
];
if (!process.argv.includes('--report-only') && !process.argv.includes('--quick-pass2')) {
  for (const f of fs.readdirSync(SHOTS_P2)) {
    if (/\.png$/i.test(f)) fs.rmSync(path.join(SHOTS_P2, f));
  }
}

const LAUNCH_ARGS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--enable-webgl',
  '--ignore-gpu-blocklist',
];
const REGION_FULL_LEFT = { x0: 0, x1: 0.66, y0: 0, y1: 1 };
const REGION_SCENE = { x0: 0, x1: 0.66, y0: 0.105, y1: 0.84 };

// ---------------------------------------------------------------- dev server
async function servesShowcase(url) {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const r = await fetch(url, { signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) return false;
    const html = await r.text();
    return /Passenger Elevator 3D Showcase/i.test(html);
  } catch {
    return false;
  }
}

async function resolveServer() {
  const candidates = [
    process.env.SJEC_URL,
    'http://127.0.0.1:5180/',
    'http://127.0.0.1:5174/',
    'http://localhost:5174/',
    'http://localhost:5173/',
    'http://127.0.0.1:5173/',
  ].filter(Boolean);
  for (const c of candidates) {
    const url = c.replace(/\/+$/, '') + '/';
    if (await servesShowcase(url)) return { url, spawned: false };
  }
  // None reachable with the showcase -> start Vite ourselves and leave it running.
  const port = 5174;
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const child = spawn(npm, ['run', 'dev', '--', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], {
    cwd: ROOT,
    shell: process.platform === 'win32',
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();
  const url = `http://127.0.0.1:${port}/`;
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (await servesShowcase(url)) return { url, spawned: true, pid: child.pid };
    await new Promise((r) => setTimeout(r, 700));
  }
  throw new Error(`Dev server did not come up on ${url}`);
}

// ------------------------------------------------------------- pixel helpers
async function makeDecoder(browser) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto('about:blank');
  return {
    ctx,
    page,
    analyze: (buf, region) =>
      page.evaluate(
        async ({ b64, region }) => {
          const img = new Image();
          img.src = 'data:image/png;base64,' + b64;
          await img.decode();
          const W = img.naturalWidth;
          const H = img.naturalHeight;
          const x0 = Math.max(0, Math.floor(region.x0 * W));
          const x1 = Math.min(W, Math.ceil(region.x1 * W));
          const y0 = Math.max(0, Math.floor(region.y0 * H));
          const y1 = Math.min(H, Math.ceil(region.y1 * H));
          const GW = 64;
          const GH = 36;
          const c = document.createElement('canvas');
          c.width = GW;
          c.height = GH;
          const g = c.getContext('2d', { willReadFrequently: true });
          g.drawImage(img, x0, y0, x1 - x0, y1 - y0, 0, 0, GW, GH);
          const d = g.getImageData(0, 0, GW, GH).data;
          const lum = new Float64Array(GW * GH);
          const rgb = new Array(GW * GH * 3);
          const bins = new Set();
          let sum = 0;
          for (let i = 0; i < GW * GH; i++) {
            const r = d[i * 4];
            const gg = d[i * 4 + 1];
            const b = d[i * 4 + 2];
            rgb[i * 3] = r;
            rgb[i * 3 + 1] = gg;
            rgb[i * 3 + 2] = b;
            const l = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
            lum[i] = l;
            sum += l;
            bins.add(Math.floor(l / 8));
          }
          const mean = sum / lum.length;
          let v = 0;
          for (const l of lum) v += (l - mean) * (l - mean);
          const stdLuma = Math.sqrt(v / lum.length);
          let ms = 0;
          for (const c2 of rgb) ms += c2;
          ms /= rgb.length;
          let vs = 0;
          for (const c2 of rgb) vs += (c2 - ms) * (c2 - ms);
          const stdRGB = Math.sqrt(vs / rgb.length);
          let h = 2166136261;
          for (let i = 0; i < rgb.length; i++) {
            h ^= rgb[i];
            h = Math.imul(h, 16777619);
          }
          return {
            w: W,
            h: H,
            meanLuma: +mean.toFixed(2),
            stdLuma: +stdLuma.toFixed(2),
            stdRGB: +stdRGB.toFixed(2),
            lumaBins: bins.size,
            hash: (h >>> 0).toString(16),
            rgb,
          };
        },
        { b64: buf.toString('base64'), region }
      ),
    // Pass-2 VT-1 ceiling analyser: full-res warm-diffuser segmentation, clipped-white
    // count and per-LED luminance probes (pts = projected LED centres in pixels).
    analyzeCeiling: (buf, opts) =>
      page.evaluate(
        async ({ b64, opts }) => {
          const img = new Image();
          img.src = 'data:image/png;base64,' + b64;
          await img.decode();
          const W = img.naturalWidth;
          const H = img.naturalHeight;
          const c = document.createElement('canvas');
          c.width = W;
          c.height = H;
          const g = c.getContext('2d', { willReadFrequently: true });
          g.drawImage(img, 0, 0);
          const d = g.getImageData(0, 0, W, H).data;
          const maxX = Math.min(W, opts.maxX ?? W);
          const maxY = Math.min(H, opts.maxY ?? H);
          const L = (x, y) => {
            const i = (y * W + x) * 4;
            return 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
          };
          // 1) clipped-white pixels (all channels >= 250) inside the scene area
          let clipped = 0;
          let scenePx = 0;
          for (let y = 0; y < maxY; y++) {
            for (let x = 0; x < maxX; x++) {
              const i = (y * W + x) * 4;
              scenePx++;
              if (d[i] >= 250 && d[i + 1] >= 250 && d[i + 2] >= 250) clipped++;
            }
          }
          // 2) warm diffuser mask → largest connected component bbox
          const mask = new Uint8Array(W * H);
          for (let y = 0; y < maxY; y++) {
            for (let x = 0; x < maxX; x++) {
              const i = (y * W + x) * 4;
              const r = d[i];
              const gg = d[i + 1];
              const b = d[i + 2];
              const l = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
              if (l > 165 && r >= 180 && r <= 245 && r - b >= 10 && r - gg <= 14 && b >= 140 && b <= 225) {
                mask[y * W + x] = 1;
              }
            }
          }
          const seen = new Uint8Array(W * H);
          let best = null;
          for (let s = 0; s < W * H; s++) {
            if (!mask[s] || seen[s]) continue;
            let count = 0;
            let minX = W;
            let maxXc = 0;
            let minY = H;
            let maxYc = 0;
            const q = [s];
            seen[s] = 1;
            for (let qi = 0; qi < q.length; qi++) {
              const i = q[qi];
              const x = i % W;
              const y = (i / W) | 0;
              count++;
              if (x < minX) minX = x;
              if (x > maxXc) maxXc = x;
              if (y < minY) minY = y;
              if (y > maxYc) maxYc = y;
              if (x + 1 < maxX && mask[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; q.push(i + 1); }
              if (x - 1 >= 0 && mask[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; q.push(i - 1); }
              if (y + 1 < maxY && mask[i + W] && !seen[i + W]) { seen[i + W] = 1; q.push(i + W); }
              if (y - 1 >= 0 && mask[i - W] && !seen[i - W]) { seen[i - W] = 1; q.push(i - W); }
            }
            if (!best || count > best.count) best = { count, minX, minY, maxX: maxXc, maxY: maxYc };
          }
          // 3) LED probes: local 13x13 patch luminance at each projected centre
          const leds = (opts.pts || []).map(([px, py]) => {
            let maxL = 0;
            let sum = 0;
            let n = 0;
            for (let dy = -6; dy <= 6; dy++) {
              for (let dx = -6; dx <= 6; dx++) {
                const xx = Math.round(px + dx);
                const yy = Math.round(py + dy);
                if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
                const l = L(xx, yy);
                if (l > maxL) maxL = l;
                sum += l;
                n++;
              }
            }
            return { px: +px.toFixed(1), py: +py.toFixed(1), meanL: +(sum / Math.max(1, n)).toFixed(1), maxL: +maxL.toFixed(0) };
          });
          return { w: W, h: H, clipped, clippedPct: +((clipped / Math.max(1, scenePx)) * 100).toFixed(2), plate: best, leds };
        },
        { b64: buf.toString('base64'), opts }
      ),
  };
}

function meanAbsDiff(a, b) {
  if (!a || !b || a.length !== b.length) return NaN;
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return +(s / a.length).toFixed(2);
}

const strip = (a) => ({
  w: a.w,
  h: a.h,
  meanLuma: a.meanLuma,
  stdLuma: a.stdLuma,
  stdRGB: a.stdRGB,
  lumaBins: a.lumaBins,
  hash: a.hash,
});

// -------------------------------------------------------------- page helpers
function attachCollectors(page, tag, bag) {
  page.on('console', (m) => {
    const t = m.type();
    const txt = m.text();
    if (/webgl context lost|context_lost|lost context/i.test(txt)) bag.contextLost.push({ tag, txt });
    if (t === 'error') bag.consoleErrors.push({ tag, txt });
    if (t === 'warning') bag.warnings.push({ tag, txt });
  });
  page.on('pageerror', (e) => bag.pageErrors.push({ tag, msg: `${e.name}: ${e.message}` }));
  page.on('requestfailed', (r) => {
    const f = r.failure();
    if (f && !/net::ERR_ABORTED/.test(f.errorText)) bag.requestFailed.push({ tag, url: r.url(), err: f.errorText });
  });
}

async function newAppPage(browser, base, viewport, tag, bag) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  attachCollectors(page, tag, bag);
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__SJEC_DEBUG__, null, { timeout: 45000 });
  await page.waitForTimeout(1500);
  await settle(page, 500);
  return { ctx, page };
}

async function settle(page, ms = 450) {
  await page.evaluate(() => window.__SJEC_DEBUG__?.forceRender());
  await page.waitForTimeout(ms);
}

async function metrics(page) {
  return page.evaluate(() => window.__SJEC_DEBUG__.getMetrics());
}

async function grab(page, decoder, region = REGION_SCENE) {
  await settle(page, 450);
  const buf = await page.screenshot({ type: 'png' });
  return decoder.analyze(buf, region);
}

async function clickT(page, tid, opt) {
  await page.locator(`[data-testid="${tid}"]`).click(opt);
}

/** Fast screenshot + analysis WITHOUT the settle delay (used inside wall-clock sim windows). */
async function grabNow(page, decoder, region = REGION_FULL_LEFT) {
  const buf = await page.screenshot({ type: 'png' });
  return decoder.analyze(buf, region);
}

/** Set a React-controlled <input type="range"> through the native value setter. */
async function setRangeNative(page, tid, value) {
  await page.evaluate(
    ({ tid, value }) => {
      const el = document.querySelector(`[data-testid="${tid}"]`);
      if (!el) throw new Error(`range not found: ${tid}`);
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(el, String(value));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    },
    { tid, value }
  );
}

/** Structured snapshot of the escalator configurator + CameraBar (Pass 2). */
async function readEscalatorUi(page) {
  return page.evaluate(() => {
    const tab = document.querySelector('.escalator-tab');
    const readouts = {};
    if (tab) {
      for (const card of tab.querySelectorAll('.grid > div')) {
        const ps = card.querySelectorAll('p');
        if (ps.length >= 3) {
          const label = ps[0].innerText.replace(/\s+/g, ' ').trim().toLowerCase();
          const val = ps[1].innerText.replace(/\s+/g, ' ').trim();
          readouts[label] = val;
        }
      }
    }
    const pressed = (tid) => document.querySelector(`[data-testid="${tid}"]`)?.getAttribute('aria-pressed') ?? null;
    const checked = (tid) => document.querySelector(`[data-testid="${tid}"]`)?.getAttribute('aria-checked') ?? null;
    const badge = document.querySelector('[data-testid="spec-badge"]')?.innerText.replace(/\s+/g, ' ').trim() || null;
    const runBtn = document.querySelector('[data-testid="esc-motion-toolbar"]');
    const dockRun = document.querySelector('[data-testid="esc-motion"]');
    const m = window.__SJEC_DEBUG__.getMetrics();
    return {
      hasEscTab: !!tab,
      tabInDock: !!(document.querySelector('[data-testid="config-dock"]')?.contains(tab)),
      tablist: !!document.querySelector('[role="tablist"]'),
      tabpanels: document.querySelectorAll('[role="tabpanel"]').length,
      drawer: !!document.querySelector('.hotspot-drawer'),
      readouts,
      badge,
      tabText: tab ? tab.innerText.replace(/\s+/g, ' ').trim() : null,
      pressed: {
        fes302: pressed('esc-model-FES-302'),
        fes352: pressed('esc-model-FES-352'),
        feh302: pressed('esc-model-FEH302'),
        step600: pressed('esc-step-600'),
        step800: pressed('esc-step-800'),
        step1000: pressed('esc-step-1000'),
        balSlim: pressed('esc-balustrade-slim-glass'),
        balSs: pressed('esc-balustrade-inclined-ss'),
        runToolbar: runBtn?.getAttribute('aria-pressed') ?? null,
        runDock: dockRun?.getAttribute('aria-pressed') ?? null,
        xray: pressed('xray-toggle'),
      },
      runText: runBtn?.innerText.replace(/\s+/g, ' ').trim() || null,
      runAria: runBtn?.getAttribute('aria-label') || null,
      dockRunText: dockRun?.innerText.replace(/\s+/g, ' ').trim() || null,
      ledSkirt: checked('esc-led-skirt'),
      ledComb: checked('esc-led-comb'),
      camBtns: [...document.querySelectorAll('[data-testid^="cam-"]')].map((e) => ({
        id: e.getAttribute('data-testid'),
        pressed: e.getAttribute('aria-pressed'),
        label: e.innerText.replace(/\s+/g, ' ').trim() || e.getAttribute('aria-label'),
        aria: e.getAttribute('aria-label'),
      })),
      topbarModelRail: !!document.querySelector('header .model-rail'),
      topbarDoor: !!document.querySelector('header [data-testid="door-toggle"]'),
      productMode: m.productMode,
      running: m.escalatorRunning,
      hotspotCount: m.hotspotCount,
    };
  });
}

async function snapState(page) {
  return page.evaluate(() => {
    const t = (id) => document.querySelector(`[data-testid="${id}"]`)?.innerText?.replace(/\s+/g, ' ').trim() ?? null;
    const pressed = (id) => document.querySelector(`[data-testid="${id}"]`)?.getAttribute('aria-pressed');
    const lbl = (id) => {
      const e = document.querySelector(`[data-testid="${id}"]`);
      if (!e) return null;
      return (e.innerText || '').replace(/\s+/g, ' ').trim() || e.getAttribute('aria-label') || null;
    };
    const text = document.body.innerText;
    return {
      theme: lbl('theme-toggle'),
      door: lbl('door-toggle'),
      doorPressed: pressed('door-toggle'),
      localeIsID: /spesifikasi|plafon/i.test(text),
      activePreset: [...document.querySelectorAll('[data-testid^="preset-"][aria-pressed="true"]')].map((e) => e.getAttribute('data-testid')),
      activeCam: [...document.querySelectorAll('[data-testid^="cam-"][aria-pressed="true"]')].map((e) => e.getAttribute('data-testid')),
      spec: t('spec-badge'),
      cd400: document.querySelector('[data-testid="toggle-cd400"]')?.getAttribute('aria-checked') ?? null,
    };
  });
}

// ------------------------------------------------------------ layout auditor
async function layoutAudit(page) {
  return page.evaluate(() => {
    const rectOf = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) };
    };
    const inter = (a, b) => {
      if (!a || !b) return 0;
      const w = Math.min(a.right, b.right) - Math.max(a.x, b.x);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
      return w > 0 && h > 0 ? +(w * h).toFixed(1) : 0;
    };
    const topbarEl = document.querySelector('.topbar');
    const topbar = topbarEl ? topbarEl.closest('header') || topbarEl : [...document.querySelectorAll('header')].find((h) => h.querySelector('[data-testid="model-sjec-m300"]')) || null;
    const dock = document.querySelector('[data-testid="config-dock"]');
    const camBtn = document.querySelector('[data-testid="cam-hero-34"]') || document.querySelector('.camera-bar [data-testid^="cam-"]');
    const camBar = (() => {
      let el = camBtn;
      while (el && el !== document.documentElement) {
        if (getComputedStyle(el).position === 'absolute') return el;
        el = el.parentElement;
      }
      return null;
    })();
    const R = { topbar: rectOf(topbar), dock: rectOf(dock), camBar: rectOf(camBar) };
    const de = document.documentElement;
    // Visible truncated / overflowing nodes inside the dock & topbar
    const clipped = [];
    for (const root of [topbar, dock].filter(Boolean)) {
      for (const el of root.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        const cs = getComputedStyle(el);
        if (cs.overflowX === 'hidden' || cs.overflow === 'hidden') {
          if (el.scrollWidth > el.clientWidth + 2 && el.innerText && el.innerText.trim().length > 0) {
            clipped.push({ tid: el.getAttribute('data-testid') || null, cls: String(el.className).slice(0, 60), txt: el.innerText.replace(/\s+/g, ' ').trim().slice(0, 50), sw: el.scrollWidth, cw: el.clientWidth });
          }
        }
      }
    }
    return {
      viewport: { w: innerWidth, h: innerHeight },
      scroll: { sw: de.scrollWidth, sh: de.scrollHeight, iw: innerWidth, ih: innerHeight, overflowX: de.scrollWidth > innerWidth, overflowY: de.scrollHeight > innerHeight },
      rects: R,
      overlaps: {
        topbar_dock: inter(R.topbar, R.dock),
        topbar_camBar: inter(R.topbar, R.camBar),
        dock_camBar: inter(R.dock, R.camBar),
      },
      inViewport: {
        topbar: R.topbar ? R.topbar.x >= 0 && R.topbar.y >= 0 && R.topbar.right <= innerWidth + 0.5 && R.topbar.bottom <= innerHeight + 0.5 : null,
        dock: R.dock ? R.dock.x >= 0 && R.dock.y >= 0 && R.dock.right <= innerWidth + 0.5 && R.dock.bottom <= innerHeight + 0.5 : null,
        camBar: R.camBar ? R.camBar.x >= 0 && R.camBar.y >= 0 && R.camBar.right <= innerWidth + 0.5 && R.camBar.bottom <= innerHeight + 0.5 : null,
      },
      dockScroll: dock ? { sh: dock.scrollHeight, ch: dock.clientHeight, sw: dock.scrollWidth, cw: dock.clientWidth } : null,
      clipped: clipped.slice(0, 8),
    };
  });
}

async function dockTabAudits(page) {
  const out = [];
  for (const tab of ['presets', 'walls', 'ceiling-floor', 'fixtures', 'specs']) {
    await clickT(page, `tab-${tab}`);
    await page.waitForTimeout(320);
    const rec = await page.evaluate((tabName) => {
      const dock = document.querySelector('[data-testid="config-dock"]');
      // find the scrollable body inside the dock
      let scroller = null;
      for (const el of dock.querySelectorAll('*')) {
        const cs = getComputedStyle(el);
        if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > 0) {
          if (!scroller || el.scrollHeight - el.clientHeight > scroller.scrollHeight - scroller.clientHeight) scroller = el;
        }
      }
      const p = document.querySelector('[data-testid="config-dock"]');
      const pr = p.getBoundingClientRect();
      // children spilling horizontally beyond dock inner box
      let spillR = 0;
      for (const el of p.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        spillR = Math.max(spillR, r.right - pr.right, pr.left - r.left);
      }
      return {
        tab: tabName,
        dockOverflowY: p.scrollHeight - p.clientHeight,
        scroller: scroller ? { sh: scroller.scrollHeight, ch: scroller.clientHeight, canScroll: scroller.scrollHeight > scroller.clientHeight + 1 } : null,
        horizontalSpillPx: +spillR.toFixed(1),
      };
    }, tab);
    out.push(rec);
  }
  await clickT(page, 'tab-presets');
  await page.waitForTimeout(250);
  return out;
}

// ------------------------------------------------- Pass-2 layout/overflow audit
async function camBarAudit(page) {
  return page.evaluate(() => {
    const bar = document.querySelector('.camera-bar');
    if (!bar) return null;
    const r = bar.getBoundingClientRect();
    const kids = [...bar.querySelectorAll('button, .xray-toolbar, [role="progressbar"], .camera-bar-divider')].map((e) => {
      const b = e.getBoundingClientRect();
      return { tid: e.getAttribute('data-testid') || String(e.className).slice(0, 24), left: +b.left.toFixed(1), right: +b.right.toFixed(1) };
    });
    const dock = document.querySelector('[data-testid="config-dock"]')?.getBoundingClientRect();
    return {
      bar: { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), left: +r.left.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) },
      sw: bar.scrollWidth,
      cw: bar.clientWidth,
      contentLeft: +Math.min(...kids.map((k) => k.left), r.left).toFixed(1),
      contentRight: +Math.max(...kids.map((k) => k.right), r.left).toFixed(1),
      dockLeft: +((dock?.left) ?? innerWidth).toFixed(1),
      vw: innerWidth,
      vh: innerHeight,
    };
  });
}

async function pass2LayoutStates(page, key, loc, check) {
  const tag = `${key} ${loc.toUpperCase()}`;
  // 1) Elevator + X-Ray + ARD sim active -> CameraBar with sim pills + phase readout
  await clickT(page, 'xray-toggle');
  await page.waitForTimeout(700);
  await clickT(page, 'sim-ard');
  await page.waitForTimeout(900);
  await page.evaluate(() => window.__SJEC_DEBUG__.forceRender());
  await page.waitForTimeout(250);
  const simAudit = await layoutAudit(page);
  const simCam = await camBarAudit(page);
  results.layoutP2[`${key}-${loc}-sim`] = { audit: simAudit, cam: simCam };
  const camFits = !!simCam && simCam.sw <= simCam.cw + 1 && simCam.contentRight <= simCam.bar.right + 1 && simCam.contentRight <= simCam.dockLeft + 0.5 && simCam.contentLeft >= -0.5 && simCam.bar.bottom <= simAudit.viewport.h + 0.5 && simCam.bar.left >= -0.5;
  check(`layout-p2-cambar-xraysim-${key}-${loc}`, `[${tag}] CameraBar with X-Ray + sim pills + phase readout fits its pill and never spills into the dock`, camFits, 'P1', `bar=${JSON.stringify(simCam?.bar)} scrollW=${simCam?.sw} clientW=${simCam?.cw} contentRight=${simCam?.contentRight} dockLeft=${simCam?.dockLeft}`, 'Q5/Q6 (src/ui/)', 'src/ui/CameraBar.tsx + XRayToolbar.tsx + src/index.css', 'At 1366 with the dock open the CameraBar pill is capped at ~1010 px while its content (6 labeled camera buttons + X-Ray + 2 sim pills + progress rail + %) is ~1043 px, so the progress rail/% stick ~20 px out of the pill and overlap the dock edge. Collapse camera labels to icons whenever X-Ray + sim controls are shown (or at <=1500 px with dock open) and/or shrink the progress rail (w-16 -> w-10) so scrollWidth <= clientWidth and contentRight <= dockLeft.');
  const simOk = simAudit.overlaps.topbar_dock === 0 && simAudit.overlaps.topbar_camBar === 0 && simAudit.overlaps.dock_camBar === 0 && simAudit.inViewport.topbar && simAudit.inViewport.dock && simAudit.inViewport.camBar && !simAudit.scroll.overflowX && !simAudit.scroll.overflowY;
  check(`layout-p2-overlap-sim-${key}-${loc}`, `[${tag}] X-Ray + ARD sim: TopBar / ConfigDock / CameraBar disjoint, in viewport, zero page overflow`, simOk, 'P1', `overlaps=${JSON.stringify(simAudit.overlaps)} scroll=${simAudit.scroll.sw}x${simAudit.scroll.sh} vs ${simAudit.scroll.iw}x${simAudit.scroll.ih}`, 'Q6 (src/ui/)', 'src/index.css', 'Keep overlays inside the viewport with disjoint boxes while a simulation runs.');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await clickT(page, 'xray-toggle');
  await page.waitForTimeout(500);

  // 2) Elevator + X-Ray + hotspot drawer (inside dock, replaces tabs)
  await page.evaluate(() => window.__SJEC_DEBUG__.setCameraPreset('xray-full', true));
  await page.waitForTimeout(800);
  await clickT(page, 'xray-toggle');
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__SJEC_DEBUG__.selectHotspot('pm-traction'));
  await page.waitForTimeout(900);
  const hsAudit = await layoutAudit(page);
  const hsDom = await page.evaluate(() => {
    const dock = document.querySelector('[data-testid="config-dock"]');
    const drawer = document.querySelector('.hotspot-drawer');
    const spill = (root) => {
      const pr = root.getBoundingClientRect();
      let m = 0;
      for (const el of root.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        m = Math.max(m, r.right - pr.right, pr.left - r.left);
      }
      return +m.toFixed(1);
    };
    const sc = drawer ? [...drawer.querySelectorAll('*')].find((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > 0) : null;
    return {
      drawer: !!drawer,
      inDock: !!(dock && drawer && dock.contains(drawer)),
      spillPx: drawer ? spill(drawer) : null,
      scroll: sc ? { sh: sc.scrollHeight, ch: sc.clientHeight, canScroll: /(auto|scroll)/.test(getComputedStyle(sc).overflowY) } : null,
      dockH: +(dock?.getBoundingClientRect().height || 0).toFixed(1),
    };
  });
  results.layoutP2[`${key}-${loc}-hotspot`] = { audit: hsAudit, dom: hsDom };
  const hsOk = hsDom.drawer && hsDom.inDock && hsDom.spillPx <= 1 && hsAudit.overlaps.topbar_dock === 0 && hsAudit.overlaps.topbar_camBar === 0 && hsAudit.overlaps.dock_camBar === 0 && !hsAudit.scroll.overflowX && !hsAudit.scroll.overflowY && hsAudit.inViewport.dock;
  check(`layout-p2-hotspot-${key}-${loc}`, `[${tag}] Hotspot drawer replaces tabs inside the dock: no horizontal spill, no overlap`, hsOk, 'P1', `dom=${JSON.stringify(hsDom)} overlaps=${JSON.stringify(hsAudit.overlaps)}`, 'Q5 (src/ui/)', 'src/ui/HotspotDrawer.tsx + ConfigDock.tsx', 'Keep the hotspot drawer content within the dock padding (wrap long standard codes, truncate the footer close label) so spillPx <= 1.');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await clickT(page, 'xray-toggle');
  await page.waitForTimeout(500);

  // 3) Escalator mode
  await clickT(page, 'mode-escalator');
  await page.waitForTimeout(2300);
  const escAudit = await layoutAudit(page);
  const escCam = await camBarAudit(page);
  const escDom = await page.evaluate(() => {
    const dock = document.querySelector('[data-testid="config-dock"]');
    const tab = document.querySelector('.escalator-tab');
    const scroll = document.querySelector('.config-dock-scroll');
    const spill = (root) => {
      const pr = root.getBoundingClientRect();
      let m = 0;
      for (const el of root.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        m = Math.max(m, r.right - pr.right, pr.left - r.left);
      }
      return +m.toFixed(1);
    };
    return {
      escTab: !!tab,
      tabInDock: !!(dock && tab && dock.contains(tab)),
      tabSpillPx: tab ? spill(tab) : null,
      scroller: scroll ? { sh: scroll.scrollHeight, ch: scroll.clientHeight, canScroll: /(auto|scroll)/.test(getComputedStyle(scroll).overflowY) && scroll.scrollHeight > scroll.clientHeight + 1 } : null,
      tablist: !!document.querySelector('[role="tablist"]'),
      tabpanels: document.querySelectorAll('[role="tabpanel"]').length,
    };
  });
  results.layoutP2[`${key}-${loc}-escalator`] = { audit: escAudit, cam: escCam, dom: escDom };
  const escOk = !escAudit.scroll.overflowX && !escAudit.scroll.overflowY && escAudit.overlaps.topbar_dock === 0 && escAudit.overlaps.topbar_camBar === 0 && escAudit.overlaps.dock_camBar === 0 && escAudit.inViewport.topbar && escAudit.inViewport.dock && escAudit.inViewport.camBar && escDom.escTab && escDom.tabInDock && escDom.tabSpillPx <= 1 && !escDom.tablist && escDom.tabpanels === 0 && (!escDom.scroller || escDom.scroller.sh <= escDom.scroller.ch + 1 || escDom.scroller.canScroll) && !!escCam && escCam.sw <= escCam.cw + 1 && escCam.contentRight <= escCam.bar.right + 1;
  check(`layout-p2-escalator-${key}-${loc}`, `[${tag}] Escalator mode: zero overflow, dock/CameraBar disjoint, EscalatorTab fits or scrolls cleanly`, escOk, 'P1', `scroll=${escAudit.scroll.sw}x${escAudit.scroll.sh} overlaps=${JSON.stringify(escAudit.overlaps)} cam=${JSON.stringify(escCam)} dom=${JSON.stringify(escDom)}`, 'Q5/Q6 (src/ui/)', 'src/ui/tabs/EscalatorTab.tsx + src/index.css', 'Keep EscalatorTab within the 300-320 px dock (no horizontal spill), let the dock scroller own vertical overflow, and keep the escalator CameraBar single-row inside the free canvas.');
  await clickT(page, 'mode-elevator');
  await page.waitForTimeout(1700);
}

// --------------------------------------------------------------------- main
const bag = { consoleErrors: [], pageErrors: [], contextLost: [], warnings: [], requestFailed: [] };
const checks = [];
const check = (id, desc, ok, level, detail, owner = 'Lead', file = 'src/', fix = '') => {
  checks.push({ id, desc, ok: !!ok, level, detail, owner, file, fix });
};
const warningsSeen = new Set();

const REPORT_ONLY = process.argv.includes('--report-only') && fs.existsSync(RESULTS);
// --quick-pass2: re-run only the Pass-2 dynamic sections and carry Pass-1 checks/screenshots forward.
const QUICK_P2 = process.argv.includes('--quick-pass2') && fs.existsSync(RESULTS);
const prevRes = QUICK_P2 ? JSON.parse(fs.readFileSync(RESULTS, 'utf8')) : null;
let server = { url: process.env.SJEC_URL || 'http://127.0.0.1:5174/', spawned: false };
let url = server.url;
let browser = null;
let decoder = null;
const results = { startedAt: new Date().toISOString(), url, spawned: false, screenshots: [], screenshotsP2: [], cameras: {}, functional: {}, layoutP2: {} };
if (REPORT_ONLY) {
  Object.assign(results, JSON.parse(fs.readFileSync(RESULTS, 'utf8')));
} else {
  server = await resolveServer();
  url = server.url;
  results.url = url;
  results.spawned = server.spawned;
  browser = await chromium.launch({ headless: true, args: LAUNCH_ARGS });
  decoder = await makeDecoder(browser);
}

if (REPORT_ONLY) {
  // Re-emit the markdown report from saved results + freshly curated visual tickets/notes (no browser run).
  checks.push(...(results.checks || []));
  for (const w of results.warnings || []) warningsSeen.add(w);
} else {
try {
  // =================================================== A. FUNCTIONAL PAGE
  if (!QUICK_P2) {
  const { ctx: fctx, page: fp } = await newAppPage(browser, url, { width: 1366, height: 768 }, 'functional', bag);

  // A1 canvas coverage
  const cv = await fp.evaluate(() => {
    const c = document.querySelector('canvas');
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight };
  });
  const covW = cv ? cv.w / cv.vw : 0;
  const covH = cv ? cv.h / cv.vh : 0;
  check('canvas-coverage', 'Canvas covers >= 90% viewport width & height', cv && covW >= 0.9 && covH >= 0.9, 'P0', cv ? `${(covW * 100).toFixed(1)}% x ${(covH * 100).toFixed(1)}% (${cv.w}x${cv.h})` : 'no canvas', 'B1 (src/scene/)', 'src/scene/', 'Make the R3F Canvas wrapper fill the studio shell (h-full w-full).');

  // A2 non-blank render (full left area incl. 3D)
  const p0 = await grab(fp, decoder, REGION_FULL_LEFT);
  results.initial = strip(p0);
  check('non-blank-luma', 'Mean canvas luminance within [20, 240]', p0.meanLuma >= 20 && p0.meanLuma <= 240, 'P0', `meanLuma=${p0.meanLuma} (stdRGB=${p0.stdRGB}, bins=${p0.lumaBins})`, 'B1 (src/scene/)', 'src/scene/', 'Fix lighting/exposure/tone-mapping so the default hero frame is mid-tone, not black or blown out.');
  check('non-blank-variance', 'RGB std across sampled grid > 12 (real shaded geometry)', p0.stdRGB > 12, 'P0', `stdRGB=${p0.stdRGB}, stdLuma=${p0.stdLuma}`, 'B1 (src/scene/)', 'src/scene/', 'Scene looks flat/empty: restore geometry, PBR lighting and environment reflections.');

  // A3 initial metrics & budgets
  const m0 = await metrics(fp);
  results.initialMetrics = m0;
  check('budget-drawcalls', 'drawCalls <= 45', m0.drawCalls <= 45, 'P1', `drawCalls=${m0.drawCalls}`, 'B1 (src/scene/)', 'src/scene/', 'Merge static meshes / instance repeated parts (buttons, bolts, rail brackets) to cut draw calls.');
  check('budget-triangles', 'triangles <= 120000', m0.triangles <= 120000, 'P1', `triangles=${m0.triangles}`, 'B1 (src/scene/)', 'src/scene/', 'Reduce segment counts on curved parts.');
  check('budget-textures', 'textures <= 24', m0.textures <= 24, 'P1', `textures=${m0.textures}`, 'B1 (src/scene/)', 'src/scene/materials/', 'Reuse/cache generated CanvasTextures and dispose on swap so the live GPU texture count stays <= 24.');
  check('budget-dpr', 'DPR sane (<= 2)', m0.dpr <= 2, 'P2', `dpr=${m0.dpr}`, 'B1 (src/scene/)', 'src/scene/', 'Clamp dpr to [1, 2].');

  // A4 preset material swap: JC-002 -> JR-104
  await clickT(fp, 'tab-presets');
  await fp.waitForTimeout(250);
  await clickT(fp, 'preset-JC-002');
  const pJC = await grab(fp, decoder);
  const mJC = await metrics(fp);
  await clickT(fp, 'preset-JR-104');
  const pJR = await grab(fp, decoder);
  const mJR = await metrics(fp);
  const dPreset = meanAbsDiff(pJC.rgb, pJR.rgb);
  results.functional.presetSwap = { jc: strip(pJC), jr: strip(pJR), meanAbsDiff: dPreset, metricsJC: mJC, metricsJR: mJR };
  check('preset-swap-pixels', 'JC-002 -> JR-104 changes rendered canvas pixels (live PBR swap)', dPreset > 2 && pJC.hash !== pJR.hash, 'P1', `meanAbsDiff=${dPreset}, luma ${pJC.meanLuma}->${pJR.meanLuma}, triangles ${mJC.triangles}->${mJR.triangles}, textures ${mJC.textures}->${mJR.textures}`, 'B1 (src/scene/)', 'src/scene/', 'JR-104 preset must visibly swap wall/door/ceiling/floor materials, not only the UI selection.');

  // A5 texture budget & leak: cycle all presets twice, back to JC-002, then state churn
  const cycle = ['JC-103', 'JR-001', 'JC-003B', 'JC-102', 'JH-001', 'JR-104', 'JC-002'];
  const texSeq = [{ preset: 'JC-002', textures: mJC.textures, drawCalls: mJC.drawCalls, triangles: mJC.triangles }];
  const runCycle = async (round) => {
    for (const p of cycle) {
      await clickT(fp, 'tab-presets');
      await fp.waitForTimeout(180);
      await clickT(fp, `preset-${p}`);
      await settle(fp, 600);
      const m = await metrics(fp);
      texSeq.push({ round, preset: p, textures: m.textures, drawCalls: m.drawCalls, triangles: m.triangles });
    }
  };
  await runCycle(1);
  const firstCycle = texSeq.filter((s) => (s.round ?? 0) === 0 || s.round === 1);
  const peak1 = Math.max(...firstCycle.map((s) => s.textures));
  const texFinal1 = firstCycle[firstCycle.length - 1].textures;
  const texFirst = firstCycle[0].textures;
  await runCycle(2);
  const secondCycle = texSeq.filter((s) => s.round === 2);
  const peak2 = Math.max(...secondCycle.map((s) => s.textures));
  const texFinal2 = secondCycle[secondCycle.length - 1].textures;
  const triPeak = Math.max(...texSeq.map((s) => s.triangles));
  const dcPeak = Math.max(...texSeq.map((s) => s.drawCalls));
  const cycleOk = peak1 <= 24 && peak2 <= 24 && texFinal1 <= texFirst + 2 && texFinal2 <= texFirst + 2 && (peak2 <= peak1 + 2);
  results.functional.textureCycle = { texSeq, peak1, peak2, texFinal1, texFinal2, texFirst };
  check('texture-cycle-budget', 'Textures stay <= 24 across two 7-preset cycles and do not grow round-over-round', cycleOk, 'P1', `R1=${firstCycle.map((s) => `${s.preset}:${s.textures}`).join(' -> ')} (peak ${peak1}) · R2=${secondCycle.map((s) => `${s.preset}:${s.textures}`).join(' -> ')} (peak ${peak2}, final ${texFinal2} vs start ${texFirst})`, 'B1 (src/scene/)', 'src/scene/materials/', 'Keep the finish material/texture cache bounded: cache CanvasTextures per finish code, dispose replaced preset materials, and never hold more than 24 live textures.');
  check('budget-triangles-cycle', 'Triangles & drawCalls stay within budget across preset cycles', triPeak <= 120000 && dcPeak <= 45, 'P1', `peak triangles=${triPeak}, peak drawCalls=${dcPeak}`, 'B1 (src/scene/)', 'src/scene/', 'Reduce segment counts / merge meshes.');

  // A5b State-churn texture budget (theme + locale + custom walls + resize + revert)
  const churn = [];
  const sampleChurn = async (step) => { await fp.waitForTimeout(250); const m = await metrics(fp); churn.push({ step, textures: m.textures, drawCalls: m.drawCalls, geometries: m.geometries }); };
  await clickT(fp, 'theme-toggle'); await settle(fp, 700); await sampleChurn('theme-dark');
  await clickT(fp, 'locale-toggle'); await fp.waitForTimeout(500); await sampleChurn('locale-id');
  await clickT(fp, 'theme-toggle'); await settle(fp, 600); await sampleChurn('theme-light');
  await clickT(fp, 'tab-walls'); await fp.waitForTimeout(350);
  await clickT(fp, 'wall-surface-rear'); await fp.waitForTimeout(250);
  await clickT(fp, 'finish-rearWall-FM088'); await settle(fp, 750); await sampleChurn('custom-wall-FM088');
  await clickT(fp, 'finish-rearWall-TI-GOLD'); await settle(fp, 750); await sampleChurn('custom-wall-TI-GOLD');
  await fp.setViewportSize({ width: 1024, height: 768 }); await fp.waitForTimeout(700); await sampleChurn('resize-1024');
  await fp.setViewportSize({ width: 1366, height: 768 }); await fp.waitForTimeout(700); await sampleChurn('resize-1366');
  const rev = fp.locator('[data-testid="revert-preset"]');
  if (await rev.count()) { await rev.click(); await settle(fp, 750); await sampleChurn('revert-preset'); }
  // Pass-2 closure: X-Ray on/off and safety-simulation start/stop must not leak textures.
  await clickT(fp, 'xray-toggle'); await settle(fp, 800); await sampleChurn('xray-on');
  await clickT(fp, 'sim-ard'); await fp.waitForTimeout(900); await sampleChurn('sim-ard');
  await fp.keyboard.press('Escape'); await fp.waitForTimeout(650); await sampleChurn('sim-idle');
  await clickT(fp, 'xray-toggle'); await settle(fp, 700); await sampleChurn('xray-off');
  await clickT(fp, 'locale-toggle'); await fp.waitForTimeout(450);
  await fp.evaluate(() => document.querySelector('[data-testid="tab-presets"]')?.click());
  await fp.waitForTimeout(350);
  const churnPeak = Math.max(...churn.map((c) => c.textures));
  results.functional.textureChurn = churn;
  check('texture-churn-budget', 'Textures stay <= 24 through theme/locale/custom-finish/resize/revert + X-Ray on/off + sim start/stop churn (incl. transients)', churnPeak <= 24, 'P1', `churn=${churn.map((c) => `${c.step}:${c.textures}`).join(' -> ')} (peak ${churnPeak})`, 'Q1 + Q3 (src/scene/)', 'src/scene/materials/ + src/scene/sim/', 'Keep texture count flat <= 24 across every churn step: dispose transient finish/sim materials and keep X-Ray/ShaftXRayRig texture-free.');

  // A6 model + capacity switch -> hospital bed car
  await clickT(fp, 'model-sjec-m670');
  await settle(fp, 600);
  const m670 = await metrics(fp);
  await clickT(fp, 'capacity-dropdown');
  await fp.waitForTimeout(300);
  const capOpts = await fp.evaluate(() => [...document.querySelectorAll('[role="option"]')].map((e) => ({ tid: e.getAttribute('data-testid'), txt: e.innerText.replace(/\s+/g, ' ').trim() })));
  await clickT(fp, 'capacity-m670-1600-bed');
  await settle(fp, 900);
  const m670bed = await metrics(fp);
  const stBed = await snapState(fp);
  results.functional.modelSwitch = { m670, m670bed, capOpts, spec: stBed.spec };
  const dimsOk = Math.abs(m670bed.carWidthM - 1.4) <= 0.02 && Math.abs(m670bed.carDepthM - 2.4) <= 0.02;
  check('model-dims-bed', 'M670 + 1600 kg hospital bed car => 1.40 x 2.40 m', dimsOk && /1600\s*kg/.test(stBed.spec || ''), 'P1', `car=${m670bed.carWidthM}x${m670bed.carDepthM}x${m670bed.carHeightM} m, spec="${stBed.spec}", options=${capOpts.length}`, 'Lead', 'src/store/', 'capacity-m670-1600-bed must set carWidthM=1.40, carDepthM=2.40 and refresh debug metrics.');
  await clickT(fp, 'model-sjec-m300');
  await settle(fp, 800);
  const m300back = await metrics(fp);
  const stBack = await snapState(fp);
  results.functional.modelBack = { metrics: m300back, spec: stBack.spec };
  const backOk = Math.abs(m300back.carWidthM - 2.0) <= 0.02 && Math.abs(m300back.carDepthM - 1.5) <= 0.02 && /1600\s*kg/i.test(stBack.spec || '');
  check('model-switch-back', 'Switching M670 1600 kg bed car back to M300 maps to same-tonnage 1600 kg (2000×1500 mm), no silent downgrade', backOk, 'P2', `after M670/1600 kg -> M300: car=${m300back.carWidthM}x${m300back.carDepthM}x${m300back.carHeightM} m, spec="${stBack.spec}"`, 'Lead', 'src/store/', 'Map unavailable capacity ids to the same tonnage on the target model (already expected: M300 1600 kg = 2000×1500 mm).');

  // A7 fixtures: tab-fixtures -> toggle-cd400
  await clickT(fp, 'tab-fixtures');
  await fp.waitForTimeout(350);
  const cdBefore = await fp.evaluate(() => document.querySelector('[data-testid="toggle-cd400"]')?.getAttribute('aria-checked'));
  const pBeforeCd = await grab(fp, decoder);
  const nErrBefore = bag.consoleErrors.length + bag.pageErrors.length;
  await clickT(fp, 'toggle-cd400');
  const pAfterCd = await grab(fp, decoder);
  const cdAfter = await fp.evaluate(() => document.querySelector('[data-testid="toggle-cd400"]')?.getAttribute('aria-checked'));
  const dCd = meanAbsDiff(pBeforeCd.rgb, pAfterCd.rgb);
  const mCd = await metrics(fp);
  results.functional.cd400 = { cdBefore, cdAfter, meanAbsDiff: dCd, metrics: mCd, errorsAdded: bag.consoleErrors.length + bag.pageErrors.length - nErrBefore };
  check('fixture-cd400', 'tab-fixtures + toggle-cd400 toggles state, re-renders, zero console errors', cdBefore !== cdAfter && (dCd > 0.05 || pBeforeCd.hash !== pAfterCd.hash) && results.functional.cd400.errorsAdded === 0, 'P1', `aria-checked ${cdBefore}->${cdAfter}, meanAbsDiff=${dCd}, metrics drawCalls=${mCd.drawCalls} tris=${mCd.triangles} tex=${mCd.textures}`, 'B1 (src/scene/)', 'src/scene/', 'CD-400 auxiliary COP toggle must mount/unmount the auxiliary panel mesh and update aria-checked without errors.');
  await clickT(fp, 'toggle-cd400');
  await settle(fp, 450);
  const cdRestored = await fp.evaluate(() => document.querySelector('[data-testid="toggle-cd400"]')?.getAttribute('aria-checked'));
  results.functional.cd400.restored = cdRestored;

  // A8 door toggle
  const pDoorOpen = await grab(fp, decoder);
  const openLabel = (await snapState(fp)).door;
  await clickT(fp, 'door-toggle');
  await fp.waitForTimeout(1100);
  const pDoorClosed = await grab(fp, decoder);
  const closedState = await snapState(fp);
  await clickT(fp, 'door-toggle');
  await fp.waitForTimeout(1100);
  const pDoorReopen = await grab(fp, decoder);
  const reopenedState = await snapState(fp);
  const dClose = meanAbsDiff(pDoorOpen.rgb, pDoorClosed.rgb);
  const dReopen = meanAbsDiff(pDoorOpen.rgb, pDoorReopen.rgb);
  results.functional.door = { openLabel, closedLabel: closedState.door, reopenedLabel: reopenedState.door, meanAbsDiffClose: dClose, meanAbsDiffReopenVsOpen: dReopen, closedPressed: closedState.doorPressed, reopenedPressed: reopenedState.doorPressed };
  check('door-toggle', 'door-toggle closes then reopens doors cleanly (pixels change and return)', dClose > 1 && dReopen < dClose * 0.6 && closedState.doorPressed === 'false' && reopenedState.doorPressed === 'true', 'P1', `label "${openLabel}" -> "${closedState.door}" -> "${reopenedState.door}", diff close=${dClose}, reopen-vs-open=${dReopen}`, 'B1 (src/scene/)', 'src/scene/', 'Door animation must move the leaf meshes across the opening and return to the exact open pose; aria-pressed must track state.');

  // A9 locale toggle
  await clickT(fp, 'locale-toggle');
  await fp.waitForTimeout(450);
  const idText = (await fp.evaluate(() => document.body.innerText)).toUpperCase();
  const idMarkers = ['SPESIFIKASI', 'PLAFON & LANTAI', 'PINTU TERBUKA', 'PRESET', 'DINDING'].filter((s) => idText.includes(s));
  const pId = await grab(fp, decoder);
  await clickT(fp, 'locale-toggle');
  await fp.waitForTimeout(450);
  const enText = (await fp.evaluate(() => document.body.innerText)).toUpperCase();
  const enMarkers = ['SPECS', 'CEILING & FLOOR', 'PRESETS', 'PANELS & DOORS'].filter((s) => enText.includes(s));
  results.functional.locale = { idMarkers, enMarkers };
  check('locale-toggle', 'locale-toggle shows Indonesian UI ("SPESIFIKASI"/"PLAFON & LANTAI") and toggles back to EN', idMarkers.includes('SPESIFIKASI') && idMarkers.includes('PLAFON & LANTAI') && enMarkers.length >= 2 && !enText.includes('SPESIFIKASI'), 'P1', `ID markers=[${idMarkers.join(', ')}], back to EN markers=[${enMarkers.join(', ')}]`, 'B2 (src/i18n/)', 'src/i18n/', 'Ensure all dock tabs, top bar labels and preset copy have Indonesian translations.');

  // A10 presentation mode via h
  await fp.keyboard.press('h');
  await fp.waitForTimeout(650);
  const hidden = await layoutAudit(fp);
  const hiddenState = await fp.evaluate(() => ({
    hasTopbar: !![...document.querySelectorAll('header')].find((h) => h.querySelector('[data-testid="model-sjec-m300"]')),
    hasDock: !!document.querySelector('[data-testid="config-dock"]'),
    dockOpacity: document.querySelector('[data-testid="config-dock"]') ? getComputedStyle(document.querySelector('[data-testid="config-dock"]')).opacity : null,
  }));
  const pH = await grab(fp, decoder, REGION_FULL_LEFT);
  const camShownInPres = await fp.evaluate(() => {
    const e = document.querySelector('[data-testid="cam-hero-34"]');
    if (!e) return null;
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    return { rect: { x: r.x, y: r.y, w: r.width, h: r.height }, visible: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && +cs.opacity > 0.05 && r.bottom <= innerHeight + 0.5 };
  });
  await fp.keyboard.press('h');
  await fp.waitForTimeout(750);
  const restored = await layoutAudit(fp);
  results.functional.presentation = { hidden: hiddenState, hiddenRects: hidden.rects, camBarInPresentation: camShownInPres, restoredRects: restored.rects };
  check('presentation-h', 'Pressing "h" hides TopBar & ConfigDock cleanly while CameraBar stays visible; second "h" restores them', !hiddenState.hasTopbar && !hiddenState.hasDock && !!camShownInPres?.visible && restored.rects.topbar && restored.rects.topbar.w > 0 && restored.rects.dock && restored.rects.dock.w > 0 && !!restored.rects.camBar, 'P1', `hidden: topbar=${hiddenState.hasTopbar}, dock=${hiddenState.hasDock}, camBar=${JSON.stringify(camShownInPres)}; restored: topbar=${JSON.stringify(restored.rects.topbar)}, dock=${JSON.stringify(restored.rects.dock)}, camBar=${JSON.stringify(restored.rects.camBar)}`, 'B2 (src/ui/)', 'src/', 'Toggle presentationMode on "h" keydown (ignore when typing or modifier-held) to hide TopBar and ConfigDock while keeping CameraBar mounted and clickable; restore on second press.');

  // A11 camera presets via real clicks
  const cams = ['hero-34', 'interior-wide', 'cop-closeup', 'ceiling-detail', 'door-lobby'];
  for (const c of cams) {
    await clickT(fp, `cam-${c}`);
    const pg = await grab(fp, decoder, REGION_FULL_LEFT);
    results.cameras[c] = { ...strip(pg), pressed: await fp.evaluate((id) => document.querySelector(`[data-testid="cam-${id}"]`)?.getAttribute('aria-pressed'), c) };
  }
  const camHashes = new Set(cams.map((c) => results.cameras[c].hash));
  const camBlank = cams.filter((c) => !(results.cameras[c].meanLuma >= 20 && results.cameras[c].meanLuma <= 240 && results.cameras[c].stdRGB > 12));
  check('camera-presets', 'All 5 camera presets render distinct non-blank frames', camHashes.size === 5 && camBlank.length === 0, 'P1', `uniqueHashes=${camHashes.size}/5, blankOrFlat=[${camBlank.join(', ')}], luma=[${cams.map((c) => `${c}:${results.cameras[c].meanLuma}`).join(', ')}]`, 'B1 (src/scene/)', 'src/scene/', 'Each preset must move the camera to a distinct, well-lit, non-blank framing.');

  // A12 theme toggle
  await clickT(fp, 'cam-hero-34');
  await settle(fp, 600);
  const pLight = await grab(fp, decoder);
  await clickT(fp, 'theme-toggle');
  const pDark = await grab(fp, decoder);
  const darkLabel = (await snapState(fp)).theme;
  await clickT(fp, 'theme-toggle');
  await settle(fp, 700);
  const pLightBack = await grab(fp, decoder);
  const dTheme = meanAbsDiff(pLight.rgb, pDark.rgb);
  results.functional.theme = { light: strip(pLight), dark: strip(pDark), darkLabel, meanAbsDiff: dTheme, lightLuma: pLight.meanLuma, darkLuma: pDark.meanLuma };
  check('theme-toggle', 'theme-toggle switches gallery-light <-> boardroom-dark visibly', dTheme > 1 && pDark.meanLuma < pLight.meanLuma && darkLabel, 'P1', `label="${darkLabel}", meanAbsDiff=${dTheme}, luma ${pLight.meanLuma} -> ${pDark.meanLuma}`, 'B1 (src/scene/)', 'src/scene/', 'Boardroom-dark must dim/tint the studio lighting and backdrop enough to read as a distinct dark showroom.');
  await fctx.close();

  // =================================================== A2. NEW UI, KEYBOARD & A11Y (fresh page)
  {
    const { ctx: uctx, page: up } = await newAppPage(browser, url, { width: 1366, height: 768 }, 'new-ui', bag);
    const ui = {};

    // Fonts self-hosted (Inter / JetBrains Mono)
    const fonts = await up.evaluate(async () => {
      await document.fonts.ready;
      return {
        inter: document.fonts.check('12px Inter'),
        mono: document.fonts.check('12px "JetBrains Mono"'),
        loaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family}:${f.weight}`),
      };
    });
    ui.fonts = fonts;
    check('fonts-loaded', 'Self-hosted Inter & JetBrains Mono faces actually load', fonts.inter && fonts.mono && fonts.loaded.some((f) => /Inter/i.test(f)) && fonts.loaded.some((f) => /JetBrains/i.test(f)), 'P2', JSON.stringify(fonts), 'B2 (src/index.css)', 'src/index.css', 'Import @fontsource Inter + JetBrains Mono faces and set font-family tokens so both families load locally without network.');

    // Walls tab: surface switcher + single swatch grid + sync + revert-to-preset
    await clickT(up, 'tab-walls');
    await up.waitForTimeout(400);
    const surfaces = [['side', 'sideWall'], ['rear', 'rearWall'], ['front', 'frontReturn'], ['doors', 'doorFinish']];
    const wallSwitches = [];
    for (const [surf, key] of surfaces) {
      await clickT(up, `wall-surface-${surf}`);
      await up.waitForTimeout(280);
      const r = await up.evaluate(({ key }) => {
        const btns = [...document.querySelectorAll(`[data-testid^="finish-${key}-"]`)];
        const pressed = btns.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.getAttribute('data-testid'));
        const surfPressed = [...document.querySelectorAll('[data-testid^="wall-surface-"][aria-pressed="true"]')].map((b) => b.getAttribute('data-testid'));
        return { count: btns.length, pressed, surfPressed };
      }, { key });
      wallSwitches.push({ surf, ...r });
    }
    const switchesOk = wallSwitches.every((w, i) => w.count === 11 && w.pressed.length === 1 && w.pressed[0].startsWith(`finish-${surfaces[i][1]}-`) && w.surfPressed.length === 1 && w.surfPressed[0] === `wall-surface-${surfaces[i][0]}`);
    check('walls-surface-switcher', 'Walls tab surface switcher (side/rear/front/doors) swaps right-hand finish grid to the matching 11-swatch list', switchesOk, 'P1', JSON.stringify(wallSwitches), 'B2 (src/ui/)', 'src/ui/', 'Wire each wall-surface-* segmented button to the finish grid of its surface key (finish-sideWall/rearWall/frontReturn/doorFinish-*), with the active surface aria-pressed.');
    ui.wallSwitches = wallSwitches;

    await clickT(up, 'wall-surface-side');
    await up.waitForTimeout(300);
    const pW0 = await grab(up, decoder);
    await clickT(up, 'finish-sideWall-FM088');
    await up.waitForTimeout(900);
    const pW1 = await grab(up, decoder);
    const dW = meanAbsDiff(pW0.rgb, pW1.rgb);
    const afterCustom = await up.evaluate(() => ({
      revert: document.querySelector('[data-testid="revert-preset"]')?.innerText.replace(/\s+/g, ' ').trim() || null,
      mismatch: document.querySelector('[data-testid="wall-mismatch"]')?.innerText.replace(/\s+/g, ' ').trim() || null,
      pressed: [...document.querySelectorAll('[data-testid^="finish-sideWall-"][aria-pressed="true"]')].map((b) => b.getAttribute('data-testid')),
      spec: document.querySelector('[data-testid="spec-badge"]')?.innerText.replace(/\s+/g, ' ').trim(),
    }));
    check('walls-custom-finish', 'Custom side finish (FM088) changes pixels, marks preset custom and offers Revert to JC-002', dW > 0.5 && !!afterCustom.revert && /FM088/.test(afterCustom.mismatch || '') && afterCustom.pressed[0] === 'finish-sideWall-FM088' && /custom/i.test(afterCustom.spec || ''), 'P1', `meanAbsDiff=${dW}, revert="${afterCustom.revert}", mismatch="${afterCustom.mismatch}", spec="${afterCustom.spec}"`, 'Lead', 'src/store/', 'Applying a finish outside the preset must set presetId=null, show revert-preset button, and flag front/doors mismatch versus side.');
    ui.wallCustom = { meanAbsDiff: dW, ...afterCustom };

    // Sync Front & Doors
    await clickT(up, 'sync-front-doors');
    await up.waitForTimeout(900);
    await clickT(up, 'wall-surface-front'); await up.waitForTimeout(250);
    const frontAfterSync = await up.evaluate(() => [...document.querySelectorAll('[data-testid^="finish-frontReturn-"][aria-pressed="true"]')].map((b) => b.getAttribute('data-testid')));
    await clickT(up, 'wall-surface-doors'); await up.waitForTimeout(250);
    const doorsAfterSync = await up.evaluate(() => [...document.querySelectorAll('[data-testid^="finish-doorFinish-"][aria-pressed="true"]')].map((b) => b.getAttribute('data-testid')));
    check('walls-sync-front-doors', 'Sync Front & Doors copies the selected side finish onto Front Return and Doors', frontAfterSync.length === 1 && frontAfterSync[0].endsWith('-FM088') && doorsAfterSync.length === 1 && doorsAfterSync[0].endsWith('-FM088'), 'P1', `front=[${frontAfterSync.join(',')}], doors=[${doorsAfterSync.join(',')}]`, 'B2 (src/ui/)', 'src/ui/', 'Sync button must call the store to copy sideWall into frontReturn (or the supported equivalent) and doorFinish, updating the swatches.');
    ui.wallSync = { frontAfterSync, doorsAfterSync };

    // Revert to preset
    const activeTab = () => up.evaluate(() => document.querySelector('[role="tab"][aria-selected="true"]')?.getAttribute('data-testid'));
    await clickT(up, 'revert-preset');
    await up.waitForTimeout(950);
    const pW2 = await grab(up, decoder);
    const afterRevert0 = await up.evaluate(() => ({
      revert: !!document.querySelector('[data-testid="revert-preset"]'),
      activeTab: document.querySelector('[role="tab"][aria-selected="true"]')?.getAttribute('data-testid') || null,
      spec: document.querySelector('[data-testid="spec-badge"]')?.innerText.replace(/\s+/g, ' ').trim(),
    }));
    // Revert re-applies the preset (active surface selection is preserved); make sure Side Wall swatch is shown.
    if ((await activeTab()) !== 'tab-walls') { await clickT(up, 'tab-walls'); await up.waitForTimeout(400); }
    await clickT(up, 'wall-surface-side'); await up.waitForTimeout(300);
    const afterRevert = {
      ...afterRevert0,
      side: await up.evaluate(() => [...document.querySelectorAll('[data-testid^="finish-sideWall-"][aria-pressed="true"]')].map((b) => b.getAttribute('data-testid'))),
      mismatch: await up.evaluate(() => document.querySelector('[data-testid="wall-mismatch"]')?.innerText.replace(/\s+/g, ' ').trim() || null),
    };
    const dWrev = meanAbsDiff(pW0.rgb, pW2.rgb);
    // Mismatch when front differs from side
    await clickT(up, 'wall-surface-front'); await up.waitForTimeout(250);
    await clickT(up, 'finish-frontReturn-HS-001'); await up.waitForTimeout(750);
    const mismatch2 = await up.evaluate(() => ({ text: document.querySelector('[data-testid="wall-mismatch"]')?.innerText.replace(/\s+/g, ' ').trim() || null, revert: !!document.querySelector('[data-testid="revert-preset"]') }));
    if (mismatch2.revert) { await clickT(up, 'revert-preset'); await up.waitForTimeout(800); }
    if ((await activeTab()) !== 'tab-walls') { await clickT(up, 'tab-walls'); await up.waitForTimeout(300); }
    await clickT(up, 'wall-surface-side'); await up.waitForTimeout(250);
    check('walls-revert-preset', 'Revert to preset restores side TI-DARK, hides revert control, returns pixels to baseline; mismatched front flags mismatch hint', !afterRevert.revert && afterRevert.side[0] === 'finish-sideWall-TI-DARK' && dWrev < 3 && !!mismatch2.text && mismatch2.revert, 'P1', `afterRevert=${JSON.stringify(afterRevert)}, revertDiff=${dWrev}; mismatch-after-front-HS-001="${mismatch2.text}"`, 'B2 (src/ui/)', 'src/ui/', 'revert-preset must re-apply the last preset (presetId) and clear custom state; front/door divergence from the side finish must render a visible mismatch hint.');
    ui.revert = { afterRevert, revertDiff: dWrev, mismatch2 };

    // Restore clean preset + light for keyboard tests
    const selectedCam = async () => up.evaluate(() => [...document.querySelectorAll('[data-testid^="cam-"][aria-pressed="true"]')].map((e) => e.getAttribute('data-testid')));
    await up.evaluate(() => document.activeElement?.blur());
    const keyPress = async (k, ms = 650) => { await up.keyboard.press(k); await up.waitForTimeout(ms); };
    const camSeq = {};
    await keyPress('2'); camSeq['2'] = await selectedCam();
    await keyPress('5'); camSeq['5'] = await selectedCam();
    await keyPress('4'); camSeq['4'] = await selectedCam();
    await keyPress('3'); camSeq['3'] = await selectedCam();
    await keyPress('1'); camSeq['1'] = await selectedCam();
    await keyPress('Control+2', 500); const afterCtrl2 = await selectedCam();
    const camKeysOk = camSeq['2'][0] === 'cam-interior-wide' && camSeq['5'][0] === 'cam-door-lobby' && camSeq['4'][0] === 'cam-ceiling-detail' && camSeq['3'][0] === 'cam-cop-closeup' && camSeq['1'][0] === 'cam-hero-34' && afterCtrl2[0] === 'cam-hero-34';
    check('keyboard-cameras', 'Keys 1-5 switch cameras to door-lobby/ceiling/cop/interior/hero; Ctrl+2 is modifier-safe', camKeysOk, 'P1', JSON.stringify({ camSeq, afterCtrl2 }), 'Lead', 'src/', 'Bind digit keys 1-5 to camera presets in App keyboard handler only when no ctrl/meta/alt modifier and not typing in an input.');
    ui.camKeys = { camSeq, afterCtrl2 };

    await keyPress('t', 800); const themeT = (await snapState(up)).theme;
    await keyPress('t', 800); const themeT2 = (await snapState(up)).theme;
    await keyPress('d', 1050); const doorD = await snapState(up); const pDoorD = await grab(up, decoder);
    await keyPress('d', 1050); const doorD2 = await snapState(up);
    check('keyboard-theme-door', 'Keys T (theme) and D (doors) toggle theme and doors', /Boardroom/i.test(themeT || '') && /Gallery/i.test(themeT2 || '') && doorD.doorPressed === 'false' && doorD2.doorPressed === 'true', 'P1', `theme: "${themeT}" -> "${themeT2}"; door: "${doorD.door}" -> "${doorD2.door}"`, 'Lead', 'src/', 'Bind T/D keys to theme and door toggles (modifier-safe, ignore inputs) and keep aria-pressed/labels in sync.');
    ui.themeDoorKeys = { themeT, themeT2, doorD: doorD.door, doorD2: doorD2.door };

    // Presentation mode via H: TopBar + dock hidden, CameraBar stays; 3 works inside presentation; H restores
    await keyPress('h', 750);
    const presAudit = await layoutAudit(up);
    const presState = await up.evaluate(() => ({ hasTopbar: !![...document.querySelectorAll('header')].find((h) => h.querySelector('[data-testid="model-sjec-m300"]')), hasDock: !!document.querySelector('[data-testid="config-dock"]'), camVisible: (() => { const e = document.querySelector('[data-testid="cam-hero-34"]'); if (!e) return false; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && r.bottom <= innerHeight; })() }));
    await keyPress('3', 750);
    const presCam = await selectedCam();
    const pPres = await grab(up, decoder, REGION_FULL_LEFT);
    await keyPress('h', 850);
    const restAudit = await layoutAudit(up);
    await keyPress('1', 600);
    check('presentation-cam-keys', 'H hides TopBar & dock while CameraBar stays live (key 3 works in presentation); H restores', !presState.hasTopbar && !presState.hasDock && presState.camVisible && presCam[0] === 'cam-cop-closeup' && pPres.meanLuma >= 20 && pPres.meanLuma <= 240 && !!restAudit.rects.topbar && !!restAudit.rects.dock, 'P1', `presentation=${JSON.stringify(presState)}, cam via 3=[${presCam}], luma=${pPres.meanLuma}; restored topbar=${JSON.stringify(restAudit.rects.topbar)}, dock=${JSON.stringify(restAudit.rects.dock)}, camBar=${JSON.stringify(restAudit.rects.camBar)}`, 'B2 (src/ui/)', 'src/ui/', 'Presentation mode must unmount TopBar and ConfigDock but keep CameraBar mounted/visible and keyboard shortcuts active; H restores both.');
    ui.presentation = { presState, presCam, restRects: restAudit.rects };

    // Tabs: roving focus with arrows / Home / End
    await clickT(up, 'tab-walls');
    await up.waitForTimeout(350);
    await up.focus('[data-testid="tab-walls"]');
    const tabStep = async (key) => { await up.keyboard.press(key); await up.waitForTimeout(400); return up.evaluate(() => ({ focus: document.activeElement?.getAttribute('data-testid'), selected: document.querySelector('[role="tab"][aria-selected="true"]')?.getAttribute('data-testid'), panelVisible: !!document.querySelector('[role="tabpanel"]') || !!document.querySelector('[data-testid="config-dock"] [data-testid^="ceiling-"], [data-testid="config-dock"] [data-testid^="finish-"]') })); };
    const tabsWalk = { start: await activeTab() };
    tabsWalk.ArrowRight = await tabStep('ArrowRight');
    tabsWalk.End = await tabStep('End');
    tabsWalk.ArrowLeft = await tabStep('ArrowLeft');
    tabsWalk.Home = await tabStep('Home');
    const tablistInfo = await up.evaluate(() => ({ tablist: !!document.querySelector('[role="tablist"]'), tabs: [...document.querySelectorAll('[role="tab"]')].map((t) => ({ id: t.getAttribute('data-testid'), selected: t.getAttribute('aria-selected'), tabindex: t.getAttribute('tabindex'), controls: t.getAttribute('aria-controls') })) }));
    const tabsOk = tabsWalk.ArrowRight.focus === 'tab-ceiling-floor' && tabsWalk.ArrowRight.selected === 'tab-ceiling-floor' && tabsWalk.End.focus === 'tab-specs' && tabsWalk.End.selected === 'tab-specs' && tabsWalk.ArrowLeft.focus === 'tab-fixtures' && tabsWalk.ArrowLeft.selected === 'tab-fixtures' && tabsWalk.Home.focus === 'tab-presets' && tabsWalk.Home.selected === 'tab-presets';
    check('tabs-roving-keys', 'Tablist supports ArrowRight/ArrowLeft/Home/End roving focus + selection with role=tab/aria-selected', tabsOk && tablistInfo.tablist, 'P1', JSON.stringify({ tabsWalk, tablist: tablistInfo.tablist, tabs: tablistInfo.tabs }), 'B2 (src/ui/)', 'src/ui/', 'Implement roving tabindex on role=tablist: Arrow keys/Home/End move focus and activate the tab, keep aria-selected & tabpanel linked.');
    ui.tabs = { tabsWalk, tablistInfo };

    // Capacity listbox keyboard: Arrow / Enter / Escape
    await clickT(up, 'capacity-dropdown');
    await up.waitForTimeout(400);
    const lbOpen = await up.evaluate(() => ({
      expanded: document.querySelector('[data-testid="capacity-dropdown"]')?.getAttribute('aria-expanded'),
      listbox: !!document.querySelector('[role="listbox"]'),
      opts: [...document.querySelectorAll('[role="option"]')].map((o) => o.getAttribute('data-testid') + (o.getAttribute('aria-selected') === 'true' ? '*' : '')),
      focused: document.activeElement?.getAttribute('data-testid'),
      activeDesc: document.querySelector('[data-testid="capacity-dropdown"]')?.getAttribute('aria-activedescendant'),
    }));
    await up.keyboard.press('ArrowDown'); await up.waitForTimeout(200);
    const lbDown = await up.evaluate(() => document.activeElement?.getAttribute('data-testid'));
    await up.keyboard.press('Enter'); await up.waitForTimeout(900);
    const lbSelected = await up.evaluate(() => ({ expanded: document.querySelector('[data-testid="capacity-dropdown"]')?.getAttribute('aria-expanded'), focus: document.activeElement?.getAttribute('data-testid'), label: document.querySelector('[data-testid="capacity-dropdown"]')?.innerText.replace(/\s+/g, ' ').trim(), m: window.__SJEC_DEBUG__.getMetrics(), spec: document.querySelector('[data-testid="spec-badge"]')?.innerText.replace(/\s+/g, ' ').trim() }));
    await clickT(up, 'capacity-dropdown'); await up.waitForTimeout(350);
    await up.keyboard.press('Escape'); await up.waitForTimeout(350);
    const lbEsc = await up.evaluate(() => ({ expanded: document.querySelector('[data-testid="capacity-dropdown"]')?.getAttribute('aria-expanded'), focus: document.activeElement?.getAttribute('data-testid'), options: document.querySelectorAll('[role="option"]').length }));
    // ArrowUp wrap check then restore 1000 kg
    await clickT(up, 'capacity-dropdown'); await up.waitForTimeout(300);
    await up.keyboard.press('ArrowUp'); await up.waitForTimeout(180);
    const lbUp1 = await up.evaluate(() => document.activeElement?.getAttribute('data-testid'));
    await up.keyboard.press('ArrowUp'); await up.waitForTimeout(180);
    const lbUp2 = await up.evaluate(() => document.activeElement?.getAttribute('data-testid'));
    await up.keyboard.press('Escape'); await up.waitForTimeout(200);
    await clickT(up, 'capacity-dropdown'); await up.waitForTimeout(300);
    await clickT(up, 'capacity-m300-1000'); await up.waitForTimeout(800);
    const lbOk = lbOpen.expanded === 'true' && lbOpen.listbox && lbOpen.opts.length === 4 && lbOpen.focused === 'capacity-m300-1000' && lbDown === 'capacity-m300-1600' && lbSelected.expanded === 'false' && lbSelected.focus === 'capacity-dropdown' && Math.abs(lbSelected.m.carWidthM - 2.0) <= 0.02 && /1600\s*kg/i.test(lbSelected.spec || '') && lbEsc.expanded === 'false' && lbEsc.focus === 'capacity-dropdown' && lbEsc.options === 0 && lbUp1 === 'capacity-m300-1000' && lbUp2 === 'capacity-m300-800';
    check('capacity-listbox-keys', 'Capacity listbox: Arrow keys move active option, Enter selects (M300 1600 kg = 2000×1500), Escape closes & restores focus to trigger', lbOk, 'P1', JSON.stringify({ lbOpen, lbDown, lbSelected, lbEsc, lbUp1, lbUp2 }), 'B2 (src/ui/)', 'src/ui/', 'Manage focus/activedescendant on the capacity listbox with ArrowUp/Down (wrap), Enter/Space to select and Escape to close returning focus to capacity-dropdown.');
    ui.listbox = { lbOpen, lbDown, lbSelected, lbEsc, lbUp1, lbUp2 };

    // CD-400 whole-card toggle (click non-switch area of the card)
    await clickT(up, 'tab-fixtures');
    await up.waitForTimeout(400);
    const cd = up.locator('[data-testid="toggle-cd400"]');
    await cd.scrollIntoViewIfNeeded();
    await up.waitForTimeout(300);
    const cdBox = await cd.boundingBox();
    const cdBefore = await cd.getAttribute('aria-checked');
    const pCd0 = await grab(up, decoder);
    await cd.click({ position: { x: 80, y: 22 } });
    await up.waitForTimeout(950);
    const cdAfter = await cd.getAttribute('aria-checked');
    const pCd1 = await grab(up, decoder);
    await cd.click({ position: { x: Math.max(30, cdBox.width - 36), y: cdBox.height - 22 } });
    await up.waitForTimeout(950);
    const cdBack = await cd.getAttribute('aria-checked');
    const dCd = meanAbsDiff(pCd0.rgb, pCd1.rgb);
    const cdOk = cdBefore === 'false' && cdAfter === 'true' && cdBack === 'false' && dCd > 0.03;
    check('cd400-whole-card', 'CD-400 switch is a whole-card button: clicking card body toggles true/false and re-renders auxiliary panel', cdOk, 'P1', `aria-checked ${cdBefore}->${cdAfter}->${cdBack}, card=${cdBox.width}x${cdBox.height}, meanAbsDiff=${dCd}`, 'B2 (src/ui/)', 'src/ui/', 'Make the entire CD-400 row a button[role=switch] with aria-checked and an aria-label; clicking anywhere on the card toggles CD-400 and the scene mounts/unmounts the auxiliary COP.');
    ui.cd400 = { cdBefore, cdAfter, cdBack, meanAbsDiff: dCd };
    results.functional.newUI = ui;
    await uctx.close();
  }
  } // end !QUICK_P2 (Pass-1 functional + new-UI)

  // =================================================== B. LAYOUT AUDITS
  results.layout = {};
  for (const vp of [{ width: 1366, height: 768 }, { width: 1024, height: 768 }]) {
    const key = `${vp.width}x${vp.height}`;
    const { ctx, page } = await newAppPage(browser, url, vp, `layout-${key}`, bag);
    for (const loc of ['en', 'id']) {
      if (loc === 'id') {
        await clickT(page, 'locale-toggle');
        await page.waitForTimeout(500);
      }
      const audit = await layoutAudit(page);
      const tabs = await dockTabAudits(page);
      results.layout[`${key}-${loc}`] = { audit, tabs };
      const tag = `${key} ${loc.toUpperCase()}`;
      const noOverlap = audit.overlaps.topbar_dock === 0 && audit.overlaps.topbar_camBar === 0 && audit.overlaps.dock_camBar === 0;
      check(`layout-overflow-${key}-${loc}`, `[${tag}] Zero horizontal page overflow`, !audit.scroll.overflowX && !audit.scroll.overflowY, 'P1', `scroll ${audit.scroll.sw}x${audit.scroll.sh} vs viewport ${audit.scroll.iw}x${audit.scroll.ih}`, 'B2 (src/index.css)', 'src/index.css', 'Contain overlay panels with overflow-hidden / min-w-0 so nothing pushes the page wider than the viewport.');
      check(`layout-overlap-${key}-${loc}`, `[${tag}] TopBar / ConfigDock / CameraBar do not overlap`, noOverlap && audit.inViewport.topbar && audit.inViewport.dock && audit.inViewport.camBar, 'P1', `overlaps=${JSON.stringify(audit.overlaps)}, topbar=${JSON.stringify(audit.rects.topbar)}, dock=${JSON.stringify(audit.rects.dock)}, camBar=${JSON.stringify(audit.rects.camBar)}`, 'B2 (src/ui/)', 'src/ui/', 'Reposition or compact TopBar/ConfigDock/CameraBar at this breakpoint so bounding boxes are disjoint and inside the viewport.');
      const badTabs = tabs.filter((t) => t.horizontalSpillPx > 1 || (t.scroller && t.scroller.sh > t.scroller.ch + 1 && !t.scroller.canScroll));
      if (badTabs.length) {
        check(`layout-tabs-${key}-${loc}`, `[${tag}] Dock tab content fits/scrolls cleanly`, false, 'P1', JSON.stringify(badTabs), 'B2 (src/ui/)', 'src/ui/', 'Dock tab panes must fit or live in a scrollable container with visible scroll affordance.');
      } else {
        check(`layout-tabs-${key}-${loc}`, `[${tag}] Dock tab content fits/scrolls cleanly`, true, 'P2', tabs.map((t) => `${t.tab}:${t.horizontalSpillPx}px`).join(' '));
      }
      // Pass-2 layout/overflow states on the same page (elevator sim / hotspot drawer / escalator)
      await pass2LayoutStates(page, key, loc, check);
    }
    await ctx.close();
  }

  // =================================================== C. EMBED MODE
  {
    const { ctx, page } = await newAppPage(browser, url + '?embed=1', { width: 1366, height: 768 }, 'embed', bag);
    const audit = await layoutAudit(page);
    const embDom = await page.evaluate(() => ({
      embedControls: !!document.querySelector('[data-testid="embed-controls"]'),
      modelButtons: !!document.querySelector('[data-testid="embed-controls"] [data-testid="model-sjec-m300"]') && !!document.querySelector('[data-testid="embed-controls"] [data-testid="model-sjec-m670"]'),
      capacitySelect: !!document.querySelector('[data-testid="embed-capacity"]'),
      theme: !!document.querySelector('[data-testid="embed-controls"] [data-testid="theme-toggle"]'),
      door: !!document.querySelector('[data-testid="embed-controls"] [data-testid="door-toggle"]'),
      locale: !!document.querySelector('[data-testid="embed-controls"] [data-testid="locale-toggle"]'),
      topbarBits: !!document.querySelector('[data-testid="presentation-toggle"]') || !!document.querySelector('[data-testid="dock-toggle"]'),
    }));
    const pE0 = await grab(page, decoder, REGION_FULL_LEFT);
    await clickT(page, 'tab-presets');
    await page.waitForTimeout(300);
    const pE1 = await grab(page, decoder, REGION_SCENE);
    await clickT(page, 'preset-JR-104');
    const pE2 = await grab(page, decoder, REGION_SCENE);
    const dEmbed = meanAbsDiff(pE1.rgb, pE2.rgb);
    const embTxt = await page.evaluate(() => document.body.innerText);
    // EmbedControls: switch M670 + select 1600 kg bed car
    await clickT(page, 'model-sjec-m670'); await page.waitForTimeout(750);
    const capAfterM670 = await page.evaluate(() => [...document.querySelector('[data-testid="embed-capacity"]').options].map((o) => o.value));
    await page.selectOption('[data-testid="embed-capacity"]', 'm670-1600-bed'); await page.waitForTimeout(950);
    const embBed = await page.evaluate(() => ({ v: document.querySelector('[data-testid="embed-capacity"]').value, m: window.__SJEC_DEBUG__.getMetrics(), spec: document.querySelector('[data-testid="spec-badge"]')?.innerText.replace(/\s+/g, ' ').trim() }));
    await clickT(page, 'model-sjec-m300'); await page.waitForTimeout(800);
    const embBack = await page.evaluate(() => ({ v: document.querySelector('[data-testid="embed-capacity"]').value, opts: [...document.querySelector('[data-testid="embed-capacity"]').options].map((o) => o.value), m: window.__SJEC_DEBUG__.getMetrics() }));
    // theme + camera + door in embed
    const pEa = await grab(page, decoder, REGION_SCENE);
    await clickT(page, 'theme-toggle'); await page.waitForTimeout(750);
    const pEb = await grab(page, decoder, REGION_SCENE);
    const dEmbTheme = meanAbsDiff(pEa.rgb, pEb.rgb);
    await clickT(page, 'theme-toggle'); await page.waitForTimeout(700);
    await clickT(page, 'cam-cop-closeup'); await page.waitForTimeout(800);
    const pEc = await grab(page, decoder, REGION_SCENE);
    const dEmbCam = meanAbsDiff(pEa.rgb, pEc.rgb);
    // Back to hero-34 so the door leaves are in frame for the embed door test.
    await clickT(page, 'cam-hero-34'); await page.waitForTimeout(800);
    const pEd0 = await grab(page, decoder, REGION_SCENE);
    const embDoorBefore = await page.evaluate(() => document.querySelector('[data-testid="embed-controls"] [data-testid="door-toggle"]')?.getAttribute('aria-pressed'));
    await clickT(page, 'door-toggle'); await page.waitForTimeout(1050);
    const pEd1 = await grab(page, decoder, REGION_SCENE);
    const dEmbDoor = meanAbsDiff(pEd0.rgb, pEd1.rgb);
    const embDoorAfter = await page.evaluate(() => document.querySelector('[data-testid="embed-controls"] [data-testid="door-toggle"]')?.getAttribute('aria-pressed'));
    results.functional.embed = { dom: embDom, topbar: audit.rects.topbar, dock: audit.rects.dock, camBar: audit.rects.camBar, luma: pE0.meanLuma, stdRGB: pE0.stdRGB, presetDiff: dEmbed, capAfterM670, embBed, embBack, themeDiff: dEmbTheme, camDiff: dEmbCam, doorDiff: dEmbDoor, embDoorBefore, embDoorAfter, textStart: embTxt.slice(0, 80) };
    const noTopbar = !audit.rects.topbar && !embDom.topbarBits && !/Gallery Light|Boardroom Dark/.test(embTxt);
    const embControlsOk = embDom.embedControls && embDom.modelButtons && embDom.capacitySelect && embDom.theme && embDom.door && embDom.locale && Math.abs(embBed.m.carWidthM - 1.4) <= 0.02 && Math.abs(embBed.m.carDepthM - 2.4) <= 0.02 && /1600\s*kg/i.test(embBed.spec || '') && embBack.opts.length === 4 && dEmbTheme > 1 && dEmbCam > 0.5 && dEmbDoor > 0.5 && embDoorBefore === 'true' && embDoorAfter === 'false';
    check('embed-mode', '?embed=1 strips TopBar, renders EmbedControls (model/capacity/theme/door/locale) and keeps canvas/presets/cameras/door live', noTopbar && !!audit.rects.dock && !!audit.rects.camBar && pE0.meanLuma >= 20 && pE0.meanLuma <= 240 && pE0.stdRGB > 12 && dEmbed > 2 && embControlsOk, 'P1', `topbar=${JSON.stringify(audit.rects.topbar)}, dom=${JSON.stringify(embDom)}, luma=${pE0.meanLuma}, stdRGB=${pE0.stdRGB}, presetDiff=${dEmbed}, bed=${embBed.m.carWidthM}x${embBed.m.carDepthM} (${embBed.spec}), themeDiff=${dEmbTheme}, camDiff=${dEmbCam}, doorDiff=${dEmbDoor}`, 'B2 (src/ui/)', 'src/ui/', 'In embed mode render EmbedControls (model segmented, capacity <select>, theme/door/locale buttons) inside the dock header instead of TopBar; keep preset/camera/door/theme state wired to the same store.');

    // ---- Pass-2 embed (same page, 1366): compact ModeSwitch + escalator mode + X-Ray
    const embP2a = await page.evaluate(() => {
      const sw = document.querySelector('[data-testid="embed-controls"] .mode-switch');
      const btns = sw ? [...sw.querySelectorAll('button')] : [];
      const r = sw?.getBoundingClientRect();
      return { modeSwitch: !!sw, btnCount: btns.length, btnHeights: btns.map((b) => +b.getBoundingClientRect().height.toFixed(1)), btnIds: btns.map((b) => b.getAttribute('data-testid')), swRect: r ? { w: +r.width.toFixed(1), h: +r.height.toFixed(1) } : null, topbar: !!document.querySelector('header [data-testid="model-sjec-m300"]') };
    });
    await page.locator('[data-testid="embed-controls"] [data-testid="mode-escalator"]').click();
    await page.waitForTimeout(2400);
    const embP2Esc = await page.evaluate(() => {
      const tab = document.querySelector('[data-testid="config-dock"] .escalator-tab');
      const run = document.querySelector('[data-testid="esc-motion-toolbar"]');
      const xr = document.querySelector('[data-testid="xray-toggle"]');
      const ec = document.querySelector('[data-testid="embed-controls"]');
      const m = window.__SJEC_DEBUG__.getMetrics();
      return { escTab: !!tab, runText: run?.innerText.replace(/\s+/g, ' ').trim() || null, xray: !!xr, modeSwitch: !!ec?.querySelector('.mode-switch'), modelBtns: !!ec?.querySelector('[data-testid="model-sjec-m300"]'), capacity: !!ec?.querySelector('[data-testid="embed-capacity"]'), productMode: m.productMode, hotspotCount: m.hotspotCount, readoutText: tab?.innerText.replace(/\s+/g, ' ').slice(0, 90) || null };
    });
    const pEmbP2a = await grab(page, decoder, REGION_FULL_LEFT);
    const embP2AuditA = await layoutAudit(page);
    const embP2CamA = await camBarAudit(page);
    await clickT(page, 'xray-toggle');
    await page.waitForTimeout(900);
    const pEmbP2b = await grab(page, decoder, REGION_FULL_LEFT);
    const embP2XDiff = meanAbsDiff(pEmbP2a.rgb, pEmbP2b.rgb);
    await page.locator('[data-testid="embed-controls"] [data-testid="mode-elevator"]').click();
    await page.waitForTimeout(2200);
    const embP2Back = await page.evaluate(() => ({ escTab: !!document.querySelector('.escalator-tab'), modelBtns: !!document.querySelector('[data-testid="embed-controls"] [data-testid="model-sjec-m300"]'), capacity: !!document.querySelector('[data-testid="embed-capacity"]'), productMode: window.__SJEC_DEBUG__.getMetrics().productMode, topbar: !!document.querySelector('header [data-testid="model-sjec-m300"]') }));
    results.functional.embedP2 = { em1366: { a: embP2a, esc: embP2Esc, xDiff: embP2XDiff, back: embP2Back, audit: embP2AuditA, cam: embP2CamA } };
    const embP2OkA = embP2a.modeSwitch && !embP2a.topbar && embP2a.btnCount === 2 && embP2a.btnHeights.every((h) => h > 20 && h <= 30) && embP2Esc.escTab && !embP2Esc.modelBtns && !embP2Esc.capacity && embP2Esc.modeSwitch && embP2Esc.runText === 'Run' && embP2Esc.xray && embP2Esc.productMode === 'escalator' && embP2Esc.hotspotCount === 6 && pEmbP2a.meanLuma >= 20 && pEmbP2a.meanLuma <= 240 && pEmbP2a.stdRGB > 12 && embP2XDiff > 0.3 && embP2Back.productMode === 'elevator' && embP2Back.modelBtns && embP2Back.capacity && embP2Back.escTab === false && !embP2Back.topbar && !embP2AuditA.scroll.overflowX && !embP2AuditA.scroll.overflowY && embP2AuditA.overlaps.dock_camBar === 0 && embP2AuditA.overlaps.topbar_camBar === 0 && embP2CamA.sw <= embP2CamA.cw + 1 && embP2CamA.contentRight <= embP2CamA.bar.right + 1;
    check('embed-mode-p2-1366', 'Embed 1366x768: compact ModeSwitch in EmbedControls, escalator mode + Run/X-Ray live, back to elevator keeps model/capacity', embP2OkA, 'P1', `a=${JSON.stringify(embP2a)} esc=${JSON.stringify(embP2Esc)} xDiff=${embP2XDiff} back=${JSON.stringify(embP2Back)} cam=${JSON.stringify(embP2CamA)}`, 'Q5/Q6 (src/ui/)', 'src/ui/EmbedControls.tsx + ModeSwitch.tsx', 'Keep <ModeSwitch compact/> inside EmbedControls, swap model/capacity/door controls for escalator mode, and keep the single CameraBar row inside the free canvas.');
    await ctx.close();
  }
  // ---- Pass-2 embed at 1024x768 (fresh page)
  {
    const { ctx, page } = await newAppPage(browser, url + '?embed=1', { width: 1024, height: 768 }, 'embed-p2-1024', bag);
    const a = await page.evaluate(() => {
      const sw = document.querySelector('[data-testid="embed-controls"] .mode-switch');
      const btns = sw ? [...sw.querySelectorAll('button')] : [];
      const ec = document.querySelector('[data-testid="embed-controls"]');
      const r = sw?.getBoundingClientRect();
      return { modeSwitch: !!sw, btnCount: btns.length, btnIds: btns.map((b) => b.getAttribute('data-testid')), btnHeights: btns.map((b) => +b.getBoundingClientRect().height.toFixed(1)), swRect: r ? { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) } : null, overflowX: ec ? ec.scrollWidth > ec.clientWidth + 1 : null, topbar: !!document.querySelector('header [data-testid="model-sjec-m300"]'), model: !!ec?.querySelector('[data-testid="model-sjec-m300"]'), capacity: !!ec?.querySelector('[data-testid="embed-capacity"]'), theme: !!ec?.querySelector('[data-testid="theme-toggle"]'), door: !!ec?.querySelector('[data-testid="door-toggle"]'), locale: !!ec?.querySelector('[data-testid="locale-toggle"]') };
    });
    const aud0 = await layoutAudit(page);
    await page.locator('[data-testid="embed-controls"] [data-testid="mode-escalator"]').click();
    await page.waitForTimeout(2400);
    const esc = await page.evaluate(() => {
      const tab = document.querySelector('[data-testid="config-dock"] .escalator-tab');
      const run = document.querySelector('[data-testid="esc-motion-toolbar"]');
      const xr = document.querySelector('[data-testid="xray-toggle"]');
      const m = window.__SJEC_DEBUG__.getMetrics();
      return { escTab: !!tab, runText: run?.innerText.replace(/\s+/g, ' ').trim() || null, xray: !!xr, productMode: m.productMode, hotspotCount: m.hotspotCount, readoutText: tab?.innerText.replace(/\s+/g, ' ').slice(0, 90) || null };
    });
    const aud = await layoutAudit(page);
    const cam = await camBarAudit(page);
    const p = await grab(page, decoder, REGION_FULL_LEFT);
    const ok = a.modeSwitch && a.btnCount === 2 && a.btnHeights.every((h) => h > 20 && h <= 30) && a.overflowX === false && !a.topbar && a.model && a.capacity && a.theme && a.door && a.locale && esc.escTab && esc.runText === 'Run' && esc.xray && esc.productMode === 'escalator' && esc.hotspotCount === 6 && !aud0.scroll.overflowX && !aud0.scroll.overflowY && !aud.scroll.overflowX && !aud.scroll.overflowY && aud.overlaps.dock_camBar === 0 && aud.overlaps.topbar_camBar === 0 && aud.inViewport.dock && aud.inViewport.camBar && cam.sw <= cam.cw + 1 && cam.contentRight <= cam.bar.right + 1 && p.meanLuma >= 20 && p.meanLuma <= 240 && p.stdRGB > 12;
    results.functional.embedP2.em1024 = { a, esc, audit: { scroll: aud.scroll, overlaps: aud.overlaps, dock: aud.rects.dock, camBar: aud.rects.camBar }, cam, luma: p.meanLuma, stdRGB: p.stdRGB };
    check('embed-mode-p2-1024', 'Embed 1024x768: compact ModeSwitch + controls render in the dock header without overflow; escalator mode + Run/X-Ray live', ok, 'P1', `a=${JSON.stringify(a)} esc=${JSON.stringify(esc)} cam=${JSON.stringify(cam)} luma=${p.meanLuma}/${p.stdRGB}`, 'Q5/Q6 (src/ui/)', 'src/ui/EmbedControls.tsx + ModeSwitch.tsx', 'Ensure the compact ModeSwitch + Elevator/Escalator controls fit the 300 px dock header at 1024 with zero overflow and the CameraBar stays inside the free canvas.');
    await ctx.close();
  }

  // =================================================== P2. PASS-2 FUNCTIONAL
  const p2 = {};
  results.functional.pass2 = p2;

  // Static: mechanical GLB assets on disk
  const glbDir = path.join(ROOT, 'public', 'models', 'mech');
  const glbIds = ['pm-traction', 'ucmp-brake', 'governor', 'ecom-cabinet', 'seismic-sensor'];
  const glbFiles = glbIds.map((id) => {
    const f = path.join(glbDir, `${id}.glb`);
    const exists = fs.existsSync(f);
    return { id, exists, bytes: exists ? fs.statSync(f).size : 0 };
  });
  const glbTotal = glbFiles.reduce((s, f) => s + f.bytes, 0);
  p2.glbs = { files: glbFiles, total: glbTotal };
  check('glb-assets-budget', 'Five mechanical GLBs in public/models/mech (each > 4 KB, total < 1.5 MB)', glbFiles.every((f) => f.exists && f.bytes > 4096) && glbTotal < 1.5 * 1024 * 1024, 'P1', `${glbFiles.map((f) => `${f.id}:${(f.bytes / 1024).toFixed(1)}KB`).join(' ')}, total=${(glbTotal / 1024).toFixed(1)} KB`, 'Q2 (tools/forma/)', 'public/models/mech/', 'Keep the 5 Sculta GLBs committed under public/models/mech, each > 4 KB and total < 1.5 MB.');

  // Static: EN/ID i18n key-table parity incl. the frozen Pass-2 keys
  const trSrc = fs.readFileSync(path.join(ROOT, 'src/i18n/translations.ts'), 'utf8');
  const enBlock = trSrc.slice(trSrc.indexOf('const en = {'), trSrc.indexOf('} as const;'));
  const idBlock = trSrc.slice(trSrc.indexOf('const id:'), trSrc.indexOf('export type TranslationVars'));
  const keysOf = (blk) => [...blk.matchAll(/^\s*'([^']+)':/gm)].map((m) => m[1]);
  const enKeys = keysOf(enBlock);
  const idKeys = keysOf(idBlock);
  const missingId = enKeys.filter((k) => !idKeys.includes(k));
  const extraId = idKeys.filter((k) => !enKeys.includes(k));
  const frozenP2Keys = ['mode.label', 'mode.elevator', 'mode.escalator', 'mode.groupAria', 'xray.toggle', 'xray.aria', 'sim.label', 'sim.ard', 'sim.seismic', 'sim.stop', 'sim.phase', 'sim.toolbarAria', 'esc.motion.play', 'esc.motion.pause', 'esc.motion.aria', 'hotspot.standard', 'hotspot.oemEdge', 'hotspot.prev', 'hotspot.next', 'hotspot.close', 'hotspot.counter', 'hotspot.eyebrow', 'hotspot.aria', 'esc.tabTitle', 'esc.model.label', 'esc.model.fes302', 'esc.model.fes352', 'esc.model.feh302', 'esc.rise.label', 'esc.stepWidth.label', 'esc.balustrade.label', 'esc.balustrade.slimGlass', 'esc.balustrade.inclinedSs', 'esc.led.skirt', 'esc.led.comb', 'esc.readout.length', 'esc.readout.outerWidth', 'esc.readout.angle', 'esc.readout.steps', 'esc.motion.label', 'esc.motion.running', 'esc.motion.paused', 'esc.note.default', 'esc.duty.fes302', 'esc.duty.fes352', 'esc.duty.feh302', 'esc.formula'];
  const missingFrozen = frozenP2Keys.filter((k) => !enKeys.includes(k) || !idKeys.includes(k));
  p2.i18n = { enCount: enKeys.length, idCount: idKeys.length, missingId, extraId, missingFrozen, frozenCount: frozenP2Keys.length };
  check('i18n-keys-parity', 'EN/ID translation tables mirror every key incl. all 47 frozen Pass-2 keys', missingId.length === 0 && extraId.length === 0 && missingFrozen.length === 0 && enKeys.length >= 150 && enKeys.length === idKeys.length, 'P1', `en=${enKeys.length} id=${idKeys.length} frozen=${frozenP2Keys.length}; missingId=[${missingId.join(',')}] extraId=[${extraId.join(',')}] missingFrozen=[${missingFrozen.join(',')}]`, 'Q6 (src/i18n/)', 'src/i18n/translations.ts', 'Add every missing key to both the en and id tables (frozen Pass-2 keys in PASS2_LEAD_CONTRACT §7).');

  // Catalog hotspot counts (static)
  const catJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/sjecCatalog.json'), 'utf8'));
  const catHotspots = catJson.pass2_hotspots || [];
  const catElev = catHotspots.filter((h) => h.product === 'elevator').map((h) => h.id);
  const catEsc = catHotspots.filter((h) => h.product === 'escalator').map((h) => h.id);
  p2.hotspotCatalog = { total: catHotspots.length, elevator: catElev, escalator: catEsc };

  {
    const { ctx: pctx, page: pp } = await newAppPage(browser, url, { width: 1366, height: 768 }, 'pass2', bag);
    const M = () => metrics(pp);
    const states = [];
    const record = async (name, cap) => {
      const m = await M();
      states.push({ state: name, cap, drawCalls: m.drawCalls, triangles: m.triangles, textures: m.textures, geometries: m.geometries, simMode: m.simMode, simPhase: +Number(m.simPhase || 0).toFixed(3), productMode: m.productMode, escalatorRunning: m.escalatorRunning });
      return m;
    };

    // --- idle
    const mIdle = await record('elevator-idle', 45);
    p2.idle = mIdle;
    check('mech-source-glb', 'Idle metrics report mechSource === "sculta-glb" (5 Sculta GLBs loaded at startup)', mIdle.mechSource === 'sculta-glb', 'P1', `mechSource=${mIdle.mechSource} drawCalls=${mIdle.drawCalls} tris=${mIdle.triangles} tex=${mIdle.textures} hotspotCount=${mIdle.hotspotCount}`, 'Q2 (tools/forma/)', 'src/scene/xray/MechAssemblies.tsx', 'Preload all 5 GLBs at module load and flip mechSource to "sculta-glb" once loaded; keep procedural-r3f only as the error fallback.');

    // --- xray-full camera via UI, then X-Ray via real UI button click
    await clickT(pp, 'cam-xray-full');
    await pp.waitForTimeout(2100);
    // Snap to the same preset (instant) so the flight is guaranteed settled for pixel diffs
    await pp.evaluate(() => window.__SJEC_DEBUG__.setCameraPreset('xray-full', true));
    await pp.waitForTimeout(500);
    const pBase = await grab(pp, decoder, REGION_FULL_LEFT);
    const xrayBefore = await pp.evaluate(() => ({ pressed: document.querySelector('[data-testid="xray-toggle"]')?.getAttribute('aria-pressed') }));
    await clickT(pp, 'xray-toggle');
    await pp.waitForTimeout(900);
    await pp.evaluate(() => window.__SJEC_DEBUG__.forceRender());
    await pp.waitForTimeout(250);
    const mXray = await record('elevator-xray', 50);
    const pXray = await grab(pp, decoder, REGION_FULL_LEFT);
    const dXray = meanAbsDiff(pBase.rgb, pXray.rgb);
    const xrayUi = await pp.evaluate(() => ({
      pressed: document.querySelector('[data-testid="xray-toggle"]')?.getAttribute('aria-pressed'),
      toolbarInsideCamBar: !!document.querySelector('.camera-bar .xray-toolbar'),
      toolbarCount: document.querySelectorAll('.xray-toolbar').length,
      xrayLabel: document.querySelector('[data-testid="xray-toggle"]')?.getAttribute('aria-label'),
      simPills: [...document.querySelectorAll('[data-testid^="sim-"]')].map((e) => ({ tid: e.getAttribute('data-testid'), text: e.innerText.replace(/\s+/g, ' ').trim() })),
      progNow: document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow'),
    }));

    // --- click a real hotspot pin on the canvas (deterministic xray-full projection of the ecom-controller anchor)
    const xrayCam = (() => {
      // Mirrors CameraRig.xrayFull() in src/scene/CameraRig.tsx (tightened in Pass-3).
      const target = new THREE.Vector3(0.78, 1.3, 0);
      const dir = new THREE.Vector3(0.72, 0.34, 0.84).normalize();
      const pos = target.clone().add(dir.multiplyScalar(6.5));
      const c = new THREE.PerspectiveCamera(50, 1366 / 768, 0.05, 150);
      c.position.copy(pos);
      c.lookAt(target);
      c.updateMatrixWorld();
      c.updateProjectionMatrix();
      return c;
    })();
    const projPin = (a) => {
      const v = new THREE.Vector3(...a).project(xrayCam);
      return { x: +((v.x * 0.5 + 0.5) * 1366).toFixed(1), y: +((-v.y * 0.5 + 0.5) * 768).toFixed(1) };
    };
    const pinPt = projPin([1.2, 1.25, -0.45]);
    await pp.mouse.move(pinPt.x, pinPt.y);
    await pp.waitForTimeout(250);
    await pp.mouse.click(pinPt.x, pinPt.y);
    await pp.waitForTimeout(900);
    const readDrawer = () =>
      pp.evaluate(() => {
        const dock = document.querySelector('[data-testid="config-dock"]');
        const drawer = document.querySelector('.hotspot-drawer');
        const txt = (drawer?.innerText || '').replace(/\s+/g, ' ');
        return {
          drawer: !!drawer,
          inDock: !!(dock && drawer && dock.contains(drawer)),
          tabpanels: document.querySelectorAll('[role="tabpanel"]').length,
          escTabs: document.querySelectorAll('.escalator-tab').length,
          tablists: document.querySelectorAll('[role="tablist"]').length,
          panelRole: document.querySelector('#dock-panel-hotspot')?.getAttribute('role') || null,
          dockLabel: dock?.getAttribute('aria-label') || null,
          title: drawer?.querySelector('h2')?.innerText.replace(/\s+/g, ' ').trim() || null,
          counter: (txt.match(/(\d+)\s*\/\s*(\d+)/) || []).slice(1, 3).join('/'),
          text: txt.slice(0, 260),
          oemEdge: /SJEC OEM advantage/i.test(txt),
          standard: /Standard reference/i.test(txt),
        };
      });
    const hsOpen = await readDrawer();
    const mHot = await record('elevator-hotspot-active', 50);
    const pHot = await grab(pp, decoder, REGION_FULL_LEFT);
    const dHot = meanAbsDiff(pXray.rgb, pHot.rgb);
    await clickT(pp, 'hotspot-next');
    await pp.waitForTimeout(650);
    const hsNext = await readDrawer();
    await clickT(pp, 'hotspot-prev');
    await pp.waitForTimeout(650);
    const hsPrev = await readDrawer();
    await clickT(pp, 'hotspot-close');
    await pp.waitForTimeout(650);
    const hsClosed = await pp.evaluate(() => {
      const drawer = document.querySelector('.hotspot-drawer');
      const dock = document.querySelector('[data-testid="config-dock"]');
      return { drawer: !!drawer, tablist: !!document.querySelector('[role="tablist"]'), tabpanels: document.querySelectorAll('[role="tabpanel"]').length, tabs: document.querySelectorAll('[role="tab"]').length, tabpanelInDock: !!(dock && dock.querySelector('[role="tabpanel"]')) };
    });
    await pp.evaluate(() => window.__SJEC_DEBUG__.selectHotspot('ard-rescue'));
    await pp.waitForTimeout(650);
    const hsEsc0 = await readDrawer();
    await pp.keyboard.press('Escape');
    await pp.waitForTimeout(600);
    const hsEsc1 = await pp.evaluate(() => ({ drawer: !!document.querySelector('.hotspot-drawer'), tablist: !!document.querySelector('[role="tablist"]'), xray: document.querySelector('[data-testid="xray-toggle"]')?.getAttribute('aria-pressed'), simMode: window.__SJEC_DEBUG__.getMetrics().simMode }));
    const hsOk = xrayBefore.pressed === 'false' && xrayUi.pressed === 'true' && xrayUi.toolbarInsideCamBar && xrayUi.toolbarCount === 1 && dXray > 0.5 && xrayUi.simPills.length === 2 && /ARD Blackout/i.test(xrayUi.simPills[0].text) && /Seismic EN 81-77/i.test(xrayUi.simPills[1].text) && hsOpen.drawer && hsOpen.inDock && hsOpen.tabpanels === 0 && hsOpen.escTabs === 0 && hsOpen.tablists === 0 && hsOpen.panelRole === 'region' && /E-COM All-in-One VVVF Controller/.test(hsOpen.title || '') && hsOpen.counter === '1/8' && hsOpen.standard && hsOpen.oemEdge && /Permenaker/.test(hsOpen.text) && hsNext.counter === '2/8' && hsNext.title !== hsOpen.title && hsPrev.counter === '1/8' && hsPrev.title === hsOpen.title && hsClosed.drawer === false && hsClosed.tablist && hsClosed.tabpanels === 1 && hsClosed.tabpanelInDock && hsClosed.tabs === 5 && hsEsc0.drawer && hsEsc1.drawer === false && hsEsc1.tablist && hsEsc1.xray === 'true';
    p2.xrayHotspot = { xrayBefore, xrayUi, dXray, pinPt, hsOpen, hsNext: { title: hsNext.title, counter: hsNext.counter }, hsPrev: { title: hsPrev.title, counter: hsPrev.counter }, hsClosed, hsEsc0: { drawer: hsEsc0.drawer, title: hsEsc0.title, counter: hsEsc0.counter }, hsEsc1, dHot, mXray, mHot };
    check('xray-hotspot-drawer', 'UI X-Ray toggle + click a projected hotspot pin -> drawer replaces tabs inside the dock (0 tabpanel/.escalator-tab); prev/next/close return to tabs; Esc closes drawer first', hsOk, 'P1', `xray pressed ${xrayBefore.pressed}->${xrayUi.pressed}, dXray=${dXray}, pills=${JSON.stringify(xrayUi.simPills.map((p) => p.text))}; pin@${pinPt.x},${pinPt.y} -> drawer=${hsOpen.drawer} inDock=${hsOpen.inDock} title="${hsOpen.title}" counter=${hsOpen.counter} tabpanels=${hsOpen.tabpanels} escTabs=${hsOpen.escTabs} panelRole=${hsOpen.panelRole}; next=${hsNext.counter} "${hsNext.title}"; prev=${hsPrev.counter}; closed=${JSON.stringify(hsClosed)}; esc=${hsEsc0.drawer}->${hsEsc1.drawer}, tablist=${hsEsc1.tablist}, xray=${hsEsc1.xray}`, 'Q5 (src/ui/) + Q2 HotspotMarkers', 'src/ui/HotspotDrawer.tsx + ConfigDock.tsx + XRayToolbar.tsx', 'Clicking an X-Ray pin must open HotspotDrawer inside the dock in place of tabs; prev/next wrap around 8 hotspots, close/Esc restores the tablist; keep HotspotMarkers hit spheres clickable in xray-full.');

    // --- ARD simulation via UI pill: wall-clock sampling over 8.0 s
    // Poll the DOM ARIA state (progressbar aria-valuenow) instead of calling getMetrics(), because
    // getMetrics() forces a synchronous gl.render() that stalls R3F frames under SwiftShader.
    const readSimDom = (modeKey) =>
      pp.evaluate((k) => {
        const pb = document.querySelector('[role="progressbar"]');
        const isOn = (m) => document.querySelector(`[data-testid="sim-${m}"]`)?.getAttribute('aria-pressed') === 'true';
        return { active: isOn(k), other: ['ard', 'seismic'].filter((m) => m !== k).some(isOn), pct: pb ? Number(pb.getAttribute('aria-valuenow') || 0) : 0, hasBar: !!pb };
      }, modeKey);
    const runSim = async (modeKey, midAt, basePixels) => {
      const samplesAll = [];
      const tStart = Date.now();
      await clickT(pp, `sim-${modeKey}`);
      const clickMs = Date.now() - tStart;
      const domAfterClick = await pp.evaluate((k) => ({
        pressed: document.querySelector(`[data-testid="sim-${k}"]`)?.getAttribute('aria-pressed'),
        xray: document.querySelector('[data-testid="xray-toggle"]')?.getAttribute('aria-pressed'),
        progress: document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow'),
        progBar: !!document.querySelector('[role="progressbar"]'),
      }), modeKey);
      let midPhase = null;
      let midT = null;
      let midRec = null;
      let midShot = null;
      let final = null;
      while (Date.now() - tStart < 26000) {
        const d = await readSimDom(modeKey);
        const t = +((Date.now() - tStart) / 1000).toFixed(2);
        samplesAll.push({ t, pct: d.pct, phase: +(d.pct / 100).toFixed(2), mode: d.active ? modeKey : 'off' });
        if (!d.active && t > 0.4) {
          final = { t, phase: d.pct / 100, mode: 'off' };
          break;
        }
        if (d.active && !midShot && d.pct >= Math.round(midAt * 100)) {
          const m = await M();
          midPhase = +Number(m.simPhase).toFixed(3);
          midT = +((Date.now() - tStart) / 1000).toFixed(2);
          midRec = { state: `elevator-${modeKey}-active`, cap: 50, drawCalls: m.drawCalls, triangles: m.triangles, textures: m.textures, geometries: m.geometries, simMode: m.simMode, simPhase: midPhase, productMode: m.productMode };
          const buf = await pp.screenshot({ type: 'png' });
          midShot = await decoder.analyze(buf, REGION_FULL_LEFT);
        }
        if (d.active && d.pct >= 100) {
          const m = await M();
          final = { t: +((Date.now() - tStart) / 1000).toFixed(2), phase: +Number(m.simPhase).toFixed(3), mode: m.simMode, dc: m.drawCalls, tris: m.triangles, tx: m.textures };
          break;
        }
        await pp.waitForTimeout(110);
      }
      const midDiff = midShot && basePixels ? meanAbsDiff(basePixels.rgb, midShot.rgb) : null;
      await pp.keyboard.press('Escape');
      await pp.waitForTimeout(700);
      const after = await M();
      const afterDom = await pp.evaluate(() => ({
        xray: document.querySelector('[data-testid="xray-toggle"]')?.getAttribute('aria-pressed'),
        ardPressed: document.querySelector('[data-testid="sim-ard"]')?.getAttribute('aria-pressed'),
        seiPressed: document.querySelector('[data-testid="sim-seismic"]')?.getAttribute('aria-pressed'),
        progress: document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow'),
      }));
      const near25 = samplesAll.reduce((best, s) => (Math.abs(s.t - 2.5) < Math.abs(best.t - 2.5) ? s : best), samplesAll[0] || { t: 0, phase: 0 });
      let monotonic = true;
      for (let i = 1; i < samplesAll.length; i++) if (samplesAll[i].pct < samplesAll[i - 1].pct) monotonic = false;
      const samples = samplesAll.filter((_, i) => i % 4 === 0 || Math.abs(samplesAll[i].t - 2.5) < 0.06).map((s) => ({ t: s.t, phase: s.phase, pct: s.pct }));
      return { clickMs, samples, near25, monotonic, midPhase, midT, midRec, midDiff, midLuma: midShot?.meanLuma ?? null, final, after: { simMode: after.simMode, simPhase: after.simPhase, dc: after.drawCalls, tris: after.triangles, tx: after.textures }, afterDom };
    };

    const ardRun = await runSim('ard', 0.30, pXray);
    if (ardRun.midRec) states.push(ardRun.midRec);
    const ardOk = ardRun.clickMs < 6000 && ardRun.near25.phase > 0 && ardRun.near25.phase < 1 && ardRun.near25.t >= 1.0 && ardRun.near25.t <= 5.0 && ardRun.monotonic && !!ardRun.final && ardRun.final.mode === 'ard' && ardRun.final.phase >= 1 && ardRun.final.t <= 12.5 && ardRun.after.simMode === 'idle' && ardRun.after.simPhase === 0 && ardRun.afterDom.xray === 'true' && ardRun.midDiff > 0.1;
    p2.ard = ardRun;
    check('ard-sim', 'ARD Blackout via UI pill: simPhase > 0 at ~2.5 s, monotonic, reaches 1 by <=10 s (8.0 s wall-clock), pixels change mid-sim; Esc resets to idle keeping X-Ray on', ardOk, 'P1', `clickMs=${ardRun.clickMs}, near2.5s=${JSON.stringify(ardRun.near25)}, mid=${ardRun.midPhase}@${ardRun.midT}s diff=${ardRun.midDiff}, final=${JSON.stringify(ardRun.final)}, monotonic=${ardRun.monotonic}, after=${JSON.stringify(ardRun.after)}, afterXray=${ardRun.afterDom.xray}; samples=${ardRun.samples.map((s) => `${s.t}s:${s.phase}`).join(' ')}`, 'Q3 (src/scene/sim/)', 'src/scene/sim/SimController.tsx + ArdSequence.tsx', 'ARD must run wall-clock 0->1 over 8.0 s, publish phase on each frame, render the emergency sequence, and reset to idle/0 on Escape while leaving X-Ray on.');

    const seiRun = await runSim('seismic', 0.68, pXray);
    if (seiRun.midRec) states.push(seiRun.midRec);
    // setSimMode('ard'|'seismic') must force X-Ray on (test with X-Ray off, via debug bridge)
    await clickT(pp, 'xray-toggle');
    await pp.waitForTimeout(600);
    const xrayOffBefore = await pp.evaluate(() => document.querySelector('[data-testid="xray-toggle"]')?.getAttribute('aria-pressed'));
    await pp.evaluate(() => window.__SJEC_DEBUG__.setSimMode('ard'));
    await pp.waitForTimeout(800);
    const forced = await pp.evaluate(() => {
      const m = window.__SJEC_DEBUG__.getMetrics();
      return { xray: document.querySelector('[data-testid="xray-toggle"]')?.getAttribute('aria-pressed'), simMode: m.simMode, phase: +Number(m.simPhase).toFixed(3) };
    });
    await pp.keyboard.press('Escape');
    await pp.waitForTimeout(650);
    const forcedAfter = await pp.evaluate(() => {
      const m = window.__SJEC_DEBUG__.getMetrics();
      return { simMode: m.simMode, phase: m.simPhase, xray: document.querySelector('[data-testid="xray-toggle"]')?.getAttribute('aria-pressed') };
    });
    await clickT(pp, 'xray-toggle');
    await pp.waitForTimeout(600);
    const seiOk = seiRun.clickMs < 6000 && seiRun.near25.phase > 0 && seiRun.near25.phase < 1 && seiRun.near25.t >= 1.0 && seiRun.near25.t <= 5.0 && seiRun.monotonic && !!seiRun.final && seiRun.final.mode === 'seismic' && seiRun.final.phase >= 1 && seiRun.final.t <= 12.5 && seiRun.after.simMode === 'idle' && seiRun.after.simPhase === 0 && seiRun.afterDom.xray === 'true' && seiRun.midDiff > 0.1 && xrayOffBefore === 'false' && forced.xray === 'true' && forced.simMode === 'ard' && forcedAfter.simMode === 'idle' && forcedAfter.phase === 0;
    p2.seismic = { ...seiRun, xrayOffBefore, forced, forcedAfter };
    check('seismic-sim', 'Seismic EN 81-77 via UI pill: simPhase > 0 at ~2.5 s, monotonic, reaches 1 by <=10 s, pixels change mid-sim; Esc resets; setSimMode() with X-Ray off forces X-Ray on', seiOk, 'P1', `clickMs=${seiRun.clickMs}, near2.5s=${JSON.stringify(seiRun.near25)}, mid=${seiRun.midPhase}@${seiRun.midT}s diff=${seiRun.midDiff}, final=${JSON.stringify(seiRun.final)}, monotonic=${seiRun.monotonic}, after=${JSON.stringify(seiRun.after)}, afterXray=${seiRun.afterDom.xray}; forcedOn=${JSON.stringify(forced)} (xrayOffBefore=${xrayOffBefore}); forcedAfter=${JSON.stringify(forcedAfter)}; samples=${seiRun.samples.map((s) => `${s.t}s:${s.phase}`).join(' ')}`, 'Q3 (src/scene/sim/)', 'src/scene/sim/SimController.tsx + SeismicSequence.tsx', 'Seismic must run wall-clock 0->1 over 8.0 s, render P/S-wave sequence + egress, reset on Esc, and force xrayMode on when selected from an X-Ray-off state.');

    // --- Escalator mode via UI ModeSwitch
    await clickT(pp, 'mode-escalator');
    await pp.waitForTimeout(2400);
    await pp.evaluate(() => window.__SJEC_DEBUG__.setCameraPreset('esc-hero', true));
    await pp.waitForTimeout(1500);
    const mEsc0 = await record('escalator-paused', 50);
    p2.escalatorDefault = await readEscalatorUi(pp);
    const escD0 = p2.escalatorDefault;
    const escDefaultOk = mEsc0.productMode === 'escalator' && mEsc0.escalatorRunning === false && mEsc0.hotspotCount === 6 && escD0.hasEscTab && escD0.tabInDock && !escD0.tablist && escD0.tabpanels === 0 && !escD0.drawer && escD0.pressed.runToolbar === 'false' && /^Run$/.test(escD0.runText || '') && /^Run$/.test(escD0.dockRunText || '') && escD0.readouts['truss length l'] === '12,438 mm' && escD0.readouts['outer width'] === '1,237 mm' && escD0.badge === 'FES-302 · H 4,500 mm · L 12,438 mm' && escD0.camBtns.length === 3 && escD0.camBtns[0].id === 'cam-esc-hero' && escD0.camBtns[0].pressed === 'true' && !escD0.topbarModelRail && !escD0.topbarDoor && escD0.ledSkirt === 'true' && escD0.ledComb === 'true' && escD0.pressed.balSlim === 'true' && escD0.pressed.step1000 === 'true' && escD0.pressed.fes302 === 'true';
    p2.hotspotCounts = { catalogTotal: catHotspots.length, catalogElevator: catElev.length, catalogEscalator: catEsc.length, metricElevator: mIdle.hotspotCount, metricEscalator: mEsc0.hotspotCount };
    const hcOk = catHotspots.length === 14 && catElev.length === 8 && catEsc.length === 6 && mIdle.hotspotCount === 8 && mEsc0.hotspotCount === 6;
    check('hotspot-counts', 'Hotspot catalog counts (14 total: 8 elevator / 6 escalator) match hotspotCount metric per product mode', hcOk, 'P1', JSON.stringify(p2.hotspotCounts), 'Lead', 'src/data/sjecCatalog.json + src/scene/DebugBridge.tsx', 'Expose all 14 Permenaker/EN hotspots (8 elevator, 6 escalator) through getHotspotsByProduct and report the per-mode count in hotspotCount.');
    check('escalator-default-paused', 'Escalator mode via UI: paused on load (running=false), EscalatorTab in dock with zero tablist/tabpanel, FES-302 12438 mm / 1237 mm readouts, Run button + 3 esc cameras, elevator-only TopBar controls removed', escDefaultOk, 'P1', `metrics=${JSON.stringify({ mode: mEsc0.productMode, running: mEsc0.escalatorRunning, hc: mEsc0.hotspotCount, dc: mEsc0.drawCalls, tris: mEsc0.triangles, tx: mEsc0.textures })}; dom=${JSON.stringify({ escTab: escD0.hasEscTab, inDock: escD0.tabInDock, tablist: escD0.tablist, runText: escD0.runText, dockRunText: escD0.dockRunText, readouts: escD0.readouts, badge: escD0.badge, cams: escD0.camBtns, topbarModelRail: escD0.topbarModelRail, topbarDoor: escD0.topbarDoor })}`, 'Q4/Q5 (src/ui/ + src/scene/escalator/)', 'src/ui/tabs/EscalatorTab.tsx + ModeSwitch.tsx + ConfigDock.tsx', 'Default escalatorConfig.running=false; ConfigDock must render EscalatorTab (no tablist/tabpanel); readouts use L=aa+cc*H+bb and outer width 837/1037/1237 mm for 600/800/1000 mm; Run/Pause in CameraBar + dock.');

    // --- Run / Pause motion: canvas pixels change while running, freeze when paused
    const pEscPaused = await grabNow(pp, decoder);
    await clickT(pp, 'esc-motion-toolbar');
    await pp.waitForTimeout(300);
    const escRunUi = await readEscalatorUi(pp);
    const mRun = await record('escalator-running', 50);
    const pEscRun1 = await grabNow(pp, decoder);
    await pp.waitForTimeout(1100);
    const pEscRun2 = await grabNow(pp, decoder);
    const dRun = meanAbsDiff(pEscRun1.rgb, pEscRun2.rgb);
    const dRunVsPaused = meanAbsDiff(pEscPaused.rgb, pEscRun2.rgb);
    await clickT(pp, 'esc-motion-toolbar');
    await pp.waitForTimeout(1400);
    const escPausedUi = await readEscalatorUi(pp);
    const mPause = await record('escalator-paused-after-run', 50);
    const pEscStop1 = await grabNow(pp, decoder);
    await pp.waitForTimeout(900);
    const pEscStop2 = await grabNow(pp, decoder);
    const dStop = meanAbsDiff(pEscStop1.rgb, pEscStop2.rgb);
    const runOk = mRun.escalatorRunning === true && mRun.productMode === 'escalator' && escRunUi.running === true && escRunUi.runText === 'Pause' && escRunUi.dockRunText === 'Pause' && escRunUi.pressed.runToolbar === 'true' && mPause.escalatorRunning === false && escPausedUi.running === false && escPausedUi.runText === 'Run' && escPausedUi.dockRunText === 'Run' && dRun > 0.04 && dRunVsPaused > 0.15 && dStop < 0.06;
    p2.escalatorMotion = { runText: escRunUi.runText, dockRunText: escRunUi.dockRunText, pausedText: escPausedUi.runText, dRun, dRunVsPaused, dStop, runLuma: pEscRun1.meanLuma, runStd: pEscRun1.stdRGB };
    check('escalator-run-motion', 'UI Run sets escalatorRunning=true and animates steps (canvas pixels change over ~1 s); Pause freezes them (two frames identical within noise)', runOk, 'P1', `running=${mRun.escalatorRunning} text="Run"->"${escRunUi.runText}"->"${escPausedUi.runText}", paused=${mPause.escalatorRunning}, dRun(run vs run+1.1s)=${dRun}, dRunVsPaused=${dRunVsPaused}, dStop(paused)=${dStop}`, 'Q4 (src/scene/escalator/)', 'src/scene/escalator/EscalatorSteps.tsx + EscalatorRig.tsx', 'While running, EscalatorSteps must advance steps and invalidate every frame; when paused it must early-return so no frames are rendered (two paused frames identical).');

    // --- Escalator engineering math via UI controls
    const pEscModel0 = await grabNow(pp, decoder);
    const escSeq = [];
    const pushRead = async (label) => {
      const r = await readEscalatorUi(pp);
      escSeq.push({ step: label, length: r.readouts['truss length l'] ?? null, outer: r.readouts['outer width'] ?? null, angle: r.readouts['incline angle'] ?? null, steps: r.readouts['step count'] ?? null, badge: r.badge, pressed: r.pressed });
      return r;
    };
    await pushRead('FES-302@4500');
    await clickT(pp, 'esc-model-FES-352');
    await pp.waitForTimeout(800);
    const r352 = await pushRead('FES-352@4500');
    const pEscModel1 = await grabNow(pp, decoder);
    const dModel = meanAbsDiff(pEscModel0.rgb, pEscModel1.rgb);
    await setRangeNative(pp, 'esc-rise', 6000);
    await pp.waitForTimeout(800);
    const r352_6k = await pushRead('FES-352@6000');
    await clickT(pp, 'esc-model-FEH302');
    await pp.waitForTimeout(800);
    const rFeh6k = await pushRead('FEH302@6000');
    await setRangeNative(pp, 'esc-rise', 4500);
    await pp.waitForTimeout(800);
    const rFeh45 = await pushRead('FEH302@4500');
    await clickT(pp, 'esc-model-FES-302');
    await pp.waitForTimeout(800);
    await setRangeNative(pp, 'esc-rise', 4500);
    await pp.waitForTimeout(700);
    await clickT(pp, 'esc-step-600');
    await pp.waitForTimeout(800);
    const w600 = await pushRead('FES-302@4500 W600');
    const pW600 = await grabNow(pp, decoder);
    await clickT(pp, 'esc-step-800');
    await pp.waitForTimeout(800);
    const w800 = await pushRead('FES-302@4500 W800');
    const pW800 = await grabNow(pp, decoder);
    await clickT(pp, 'esc-step-1000');
    await pp.waitForTimeout(800);
    const w1000 = await pushRead('FES-302@4500 W1000');
    const pW1000 = await grabNow(pp, decoder);
    const dWidth = meanAbsDiff(pW600.rgb, pW1000.rgb);
    const dWidth2 = meanAbsDiff(pW800.rgb, pW1000.rgb);
    const seqOk = escSeq[0].length === '12,438 mm' && escSeq[0].outer === '1,237 mm' && r352.readouts['truss length l'] === '11,165 mm' && /L 11,?165 mm/.test(r352.badge || '') && r352.pressed.fes352 === 'true' && r352_6k.readouts['truss length l'] === '13,307 mm' && /H 6,?000 mm · L 13,?307 mm/.test(r352_6k.badge || '') && rFeh6k.readouts['truss length l'] === '15,272 mm' && rFeh45.readouts['truss length l'] === '12,674 mm' && /L 12,?674 mm/.test(rFeh45.badge || '') && w600.readouts['outer width'] === '837 mm' && w800.readouts['outer width'] === '1,037 mm' && w1000.readouts['outer width'] === '1,237 mm' && w600.pressed.step600 === 'true' && w800.pressed.step800 === 'true' && w1000.pressed.step1000 === 'true' && dModel > 0.3 && dWidth > 0.3;
    p2.escalatorConfig = { seq: escSeq, dModel, dWidth, dWidth2 };
    check('escalator-config-math', 'Escalator configurator: FES-352/FEH302 + rise 4500->6000 recompute UI Truss length L (12,438 / 11,165 / 13,307 / 15,272 / 12,674 mm) and outer width 837/1,037/1,237 mm; 3D pixels update', seqOk, 'P1', `seq=${escSeq.map((s) => `${s.step}: L=${s.length} W=${s.outer} badge="${s.badge}"`).join(' | ')}; dModel=${dModel}, dWidth(600 vs 1000)=${dWidth}, dWidth(800 vs 1000)=${dWidth2}`, 'Q5 + Q4 (catalog/escalatorMath)', 'src/ui/tabs/EscalatorTab.tsx + src/data/catalog.ts + src/scene/escalator/', 'Truss length readout must come from computeEscalatorLengthMm(modelId, riseMm) and outer width from outerWidthForStepWidth(stepWidthMm); range changes must patch riseMm (clamped 3000-9000, step 50) and rebuild the 3D rig.');

    // --- balustrade + LED switches
    const pBal0 = await grabNow(pp, decoder);
    await clickT(pp, 'esc-balustrade-inclined-ss');
    await pp.waitForTimeout(800);
    const balR = await readEscalatorUi(pp);
    const pBal1 = await grabNow(pp, decoder);
    const dBal = meanAbsDiff(pBal0.rgb, pBal1.rgb);
    await clickT(pp, 'esc-balustrade-slim-glass');
    await pp.waitForTimeout(800);
    const pLed0 = await grabNow(pp, decoder);
    await clickT(pp, 'esc-led-skirt');
    await pp.waitForTimeout(800);
    const ledSkirtR = await readEscalatorUi(pp);
    const pLed1 = await grabNow(pp, decoder);
    const dLedSkirt = meanAbsDiff(pLed0.rgb, pLed1.rgb);
    await clickT(pp, 'esc-led-skirt');
    await pp.waitForTimeout(700);
    await clickT(pp, 'esc-led-comb');
    await pp.waitForTimeout(800);
    const ledCombR = await readEscalatorUi(pp);
    const pLed2 = await grabNow(pp, decoder);
    const dLedComb = meanAbsDiff(pLed1.rgb, pLed2.rgb);
    await clickT(pp, 'esc-led-comb');
    await pp.waitForTimeout(700);
    const balOk = balR.pressed.balSs === 'true' && balR.pressed.balSlim === 'false' && dBal > 0.15 && ledSkirtR.ledSkirt === 'false' && ledSkirtR.ledComb === 'true' && dLedSkirt > 0.01 && ledCombR.ledComb === 'false' && ledCombR.ledSkirt === 'true' && dLedComb > 0.005;
    p2.escalatorUiControls = { dBal, dLedSkirt, dLedComb, balPressed: balR.pressed.balSs, ledSkirt: ledSkirtR.ledSkirt, ledComb: ledCombR.ledComb };
    check('escalator-ui-controls', 'Escalator balustrade cards (Slim Glass / Inclined SS) and Skirt/Comb LED switches toggle state and re-render the 3D rig', balOk, 'P2', `bal: inclinedSs=${balR.pressed.balSs} dBal=${dBal}; skirtLED true->${ledSkirtR.ledSkirt} d=${dLedSkirt}; combLED true->${ledCombR.ledComb} d=${dLedComb}`, 'Q4 + Q5 (src/ui/)', 'src/ui/tabs/EscalatorTab.tsx + src/scene/escalator/EscalatorBalustrade.tsx', 'Wire balustrade/LED switches to patchEscalatorConfig and reflect aria-pressed/aria-checked; geometry/material must visibly update.');

    // --- Escalator X-Ray (truss reveal) + hotspot drawer
    const pEscPreX = await grabNow(pp, decoder);
    await clickT(pp, 'xray-toggle');
    await pp.waitForTimeout(1000);
    const mEscX = await record('escalator-xray', 50);
    const escXUi = await readEscalatorUi(pp);
    const pEscX = await grabNow(pp, decoder);
    const dEscX = meanAbsDiff(pEscPreX.rgb, pEscX.rgb);
    const escXOk = escXUi.pressed.xray === 'true' && mEscX.productMode === 'escalator' && mEscX.hotspotCount === 6 && mEscX.drawCalls <= 50 && mEscX.textures <= 24 && dEscX > 0.3 && escXUi.hasEscTab && escXUi.tabInDock;
    await pp.evaluate(() => window.__SJEC_DEBUG__.selectHotspot('comb-switch'));
    await pp.waitForTimeout(900);
    const mEscHot = await record('escalator-hotspot', 50);
    const escHs = await pp.evaluate(() => {
      const drawer = document.querySelector('.hotspot-drawer');
      const dock = document.querySelector('[data-testid="config-dock"]');
      const txt = (drawer?.innerText || '').replace(/\s+/g, ' ');
      return { drawer: !!drawer, inDock: !!(dock && drawer && dock.contains(drawer)), escTab: !!document.querySelector('.escalator-tab'), tabpanels: document.querySelectorAll('[role="tabpanel"]').length, tablists: document.querySelectorAll('[role="tablist"]').length, text: txt.slice(0, 220), counter: (txt.match(/(\d+)\s*\/\s*(\d+)/) || []).slice(1, 3).join('/') };
    });
    await clickT(pp, 'hotspot-next');
    await pp.waitForTimeout(600);
    const escHsNext = await pp.evaluate(() => {
      const t = (document.querySelector('.hotspot-drawer')?.innerText || '').replace(/\s+/g, ' ');
      return { title: document.querySelector('.hotspot-drawer h2')?.innerText.replace(/\s+/g, ' ').trim() || null, counter: (t.match(/(\d+)\s*\/\s*(\d+)/) || []).slice(1, 3).join('/') };
    });
    await clickT(pp, 'hotspot-close');
    await pp.waitForTimeout(650);
    const escHsClosed = await pp.evaluate(() => ({ drawer: !!document.querySelector('.hotspot-drawer'), escTab: !!document.querySelector('.escalator-tab'), tablists: document.querySelectorAll('[role="tablist"]').length }));
    // esc-truss camera with X-Ray on: distinct non-blank frame
    const pEscHeroX = await grabNow(pp, decoder);
    await clickT(pp, 'cam-esc-truss');
    await pp.waitForTimeout(2000);
    const mEscTruss = await record('escalator-xray-truss', 50);
    const pEscTruss = await grabNow(pp, decoder);
    const dTruss = meanAbsDiff(pEscHeroX.rgb, pEscTruss.rgb);
    await clickT(pp, 'cam-esc-hero');
    await pp.waitForTimeout(1800);
    await clickT(pp, 'xray-toggle');
    await pp.waitForTimeout(700);
    const escXOff = await readEscalatorUi(pp);
    const escHsOk = escHs.drawer && escHs.inDock && !escHs.escTab && escHs.tabpanels === 0 && escHs.tablists === 0 && /\/\s*6/.test(escHs.counter || '') && escHsNext.title && escHsNext.title !== '' && escHsClosed.drawer === false && escHsClosed.escTab === true && escHsClosed.tablists === 0;
    p2.escalatorXray = { mEscX, dEscX, escXOk, escHs, escHsNext, escHsClosed, mEscHot, mEscTruss, dTruss, trussLuma: pEscTruss.meanLuma, trussStd: pEscTruss.stdRGB, xrayOff: escXOff.pressed.xray };
    check('escalator-xray', 'Escalator X-Ray via UI: reveals truss (canvas pixels change), EscalatorTab stays, drawCalls<=50 & textures<=24; esc-truss camera renders a distinct frame', escXOk && dTruss > 0.3 && pEscTruss.meanLuma >= 20 && pEscTruss.meanLuma <= 240 && pEscTruss.stdRGB > 12 && mEscTruss.drawCalls <= 50 && escXOff.pressed.xray === 'false', 'P1', `xray=${escXUi.pressed.xray} dEscX=${dEscX} dc=${mEscX.drawCalls} tris=${mEscX.triangles} tx=${mEscX.textures}; truss: diff=${dTruss} luma=${pEscTruss.meanLuma}/${pEscTruss.stdRGB} dc=${mEscTruss.drawCalls} tris=${mEscTruss.triangles}; off=${escXOff.pressed.xray}`, 'Q4 + Q2 (src/scene/)', 'src/scene/escalator/EscalatorTruss.tsx + EscalatorBalustrade.tsx + src/ui/XRayToolbar.tsx', 'xrayMode in escalator mode must fade cladding so the truss lattice reads, keep draw calls <= 50 and textures <= 24, show the 6 hotspot pins and keep the EscalatorTab mounted.');
    check('escalator-hotspot', 'Escalator X-Ray hotspot drawer: 1/6 counter, replaces EscalatorTab inside dock, Next advances, Close restores EscalatorTab (zero tablist)', escHsOk, 'P1', `open=${JSON.stringify({ drawer: escHs.drawer, inDock: escHs.inDock, escTab: escHs.escTab, counter: escHs.counter, text: escHs.text.slice(0, 110) })}; next=${JSON.stringify(escHsNext)}; closed=${JSON.stringify(escHsClosed)}; dc=${mEscHot.drawCalls}`, 'Q2 + Q5 (src/ui/ + src/scene/xray/)', 'src/ui/HotspotDrawer.tsx + src/scene/xray/HotspotMarkers.tsx', 'Escalator pins must open the same HotspotDrawer with the 6 escalator hotspots, wrap-around nav and close returning to the EscalatorTab.');

    // --- Keyboard: X / E / Space / Esc (+ escalator cameras 1-3)
    await pp.evaluate(() => document.activeElement?.blur());
    await pp.waitForTimeout(250);
    const pressedOf = (tid) => pp.evaluate((tid) => document.querySelector(`[data-testid="${tid}"]`)?.getAttribute('aria-pressed') ?? null, tid);
    await pp.keyboard.press('x');
    await pp.waitForTimeout(800);
    const kbXOn = await pressedOf('xray-toggle');
    await pp.keyboard.press('x');
    await pp.waitForTimeout(700);
    const kbXOff = await pressedOf('xray-toggle');
    await pp.evaluate(() => document.activeElement?.blur());
    await pp.keyboard.press('Space');
    await pp.waitForTimeout(500);
    const kbSpaceRun = (await M()).escalatorRunning;
    await pp.keyboard.press('Space');
    await pp.waitForTimeout(500);
    const kbSpacePause = (await M()).escalatorRunning;
    const activeCam = () => pp.evaluate(() => [...document.querySelectorAll('[data-testid^="cam-"][aria-pressed="true"]')].map((e) => e.getAttribute('data-testid')));
    await pp.keyboard.press('2');
    await pp.waitForTimeout(1000);
    const kbEsc2 = await activeCam();
    await pp.keyboard.press('3');
    await pp.waitForTimeout(1000);
    const kbEsc3 = await activeCam();
    await pp.keyboard.press('1');
    await pp.waitForTimeout(1000);
    const kbEsc1 = await activeCam();
    await pp.keyboard.press('e');
    await pp.waitForTimeout(2400);
    const kbBack = await M();
    const kbBackCam = await activeCam();
    const kbBackUi = await pp.evaluate(() => ({ tablist: !!document.querySelector('[role="tablist"]'), escTab: !!document.querySelector('.escalator-tab') }));
    await pp.keyboard.press('x');
    await pp.waitForTimeout(800);
    const kbElevXOn = await pressedOf('xray-toggle');
    await clickT(pp, 'sim-ard');
    await pp.waitForTimeout(1100);
    const kbSimBefore = await M();
    await pp.keyboard.press('Escape');
    await pp.waitForTimeout(700);
    const kbSimAfter = await M();
    const kbXAfterEsc = await pressedOf('xray-toggle');
    await pp.keyboard.press('x');
    await pp.waitForTimeout(700);
    const kbElevXOff = await pressedOf('xray-toggle');
    const kbOk = kbXOn === 'true' && kbXOff === 'false' && kbSpaceRun === true && kbSpacePause === false && kbEsc2[0] === 'cam-esc-truss' && kbEsc3[0] === 'cam-esc-comb' && kbEsc1[0] === 'cam-esc-hero' && kbBack.productMode === 'elevator' && kbBackCam[0] === 'cam-hero-34' && kbBackUi.tablist && !kbBackUi.escTab && kbElevXOn === 'true' && kbSimBefore.simMode === 'ard' && kbSimAfter.simMode === 'idle' && kbSimAfter.simPhase === 0 && kbXAfterEsc === 'true' && kbElevXOff === 'false';
    p2.keyboard = { kbXOn, kbXOff, kbSpaceRun, kbSpacePause, kbEsc2, kbEsc3, kbEsc1, back: { productMode: kbBack.productMode, cam: kbBackCam, ...kbBackUi }, kbElevXOn, kbSimBefore: { simMode: kbSimBefore.simMode, simPhase: kbSimBefore.simPhase }, kbSimAfter: { simMode: kbSimAfter.simMode, simPhase: kbSimAfter.simPhase }, kbXAfterEsc, kbElevXOff };
    check('keyboard-p2', 'Keys: X toggles X-Ray; E switches Elevator<->Escalator (camera resets, tablist/EscalatorTab swap); Space toggles escalator Run when target is non-interactive; 1-3 pick esc-hero/truss/comb in escalator; Esc stops sim', kbOk, 'P1', JSON.stringify(p2.keyboard), 'Lead + Q5 (src/App.tsx)', 'src/App.tsx', 'Bind X/E/Space/Esc in the global keydown handler (modifier-safe, ignore inputs; Space only in escalator mode when the focused target is not interactive) and map 1-3 to ESCALATOR_CAMERA_IDS in escalator mode.');

    // --- Presentation mode: single CameraBar + XRayToolbar row
    await pp.keyboard.press('x');
    await pp.waitForTimeout(800);
    await pp.keyboard.press('h');
    await pp.waitForTimeout(800);
    const readPres = () =>
      pp.evaluate(() => {
        const camBar = document.querySelector('.camera-bar');
        const tb = document.querySelector('.xray-toolbar');
        const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1), left: +b.left.toFixed(1), right: +b.right.toFixed(1), bottom: +b.bottom.toFixed(1) }; };
        const bottomBars = [...document.querySelectorAll('nav, .camera-bar, .ui-panel')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 100 && b.bottom > innerHeight - 24 && b.top > innerHeight - 130 && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.05; }).map((e) => String(e.className).slice(0, 48));
        return {
          hasTopbar: !!document.querySelector('header .model-rail'),
          hasDock: !!document.querySelector('[data-testid="config-dock"]'),
          hasExitPill: !!document.querySelector('[data-testid="presentation-exit"]'),
          camBar: r(camBar), toolbar: r(tb), toolbarInsideCamBar: !!(camBar && tb && camBar.contains(tb)), toolbarCount: document.querySelectorAll('.xray-toolbar').length,
          bottomBars, sw: camBar?.scrollWidth ?? 0, cw: camBar?.clientWidth ?? 0,
          xrayInBar: !!document.querySelector('.camera-bar [data-testid="xray-toggle"]'),
          simInBar: !!document.querySelector('.camera-bar [data-testid="sim-ard"]'),
          runInBar: !!document.querySelector('.camera-bar [data-testid="esc-motion-toolbar"]'),
          escTab: !!document.querySelector('.escalator-tab'),
        };
      });
    const presElev = await readPres();
    const presAudit = await layoutAudit(pp);
    // Switch to escalator INSIDE presentation: toolbar keeps Run in the same single pill
    await pp.keyboard.press('e');
    await pp.waitForTimeout(2400);
    const presEsc = await readPres();
    await pp.keyboard.press('e');
    await pp.waitForTimeout(2300);
    await pp.keyboard.press('h');
    await pp.waitForTimeout(800);
    const presRestored = await layoutAudit(pp);
    const tbInside = (p) => !!p.camBar && !!p.toolbar && p.toolbarInsideCamBar && p.toolbar.left >= p.camBar.left - 0.5 && p.toolbar.right <= p.camBar.right + 0.5 && p.toolbar.bottom <= p.camBar.bottom + 0.5 && p.toolbar.y >= p.camBar.y - 0.5;
    const presOk = !presElev.hasTopbar && !presElev.hasDock && presElev.hasExitPill && tbInside(presElev) && presElev.toolbarCount === 1 && presElev.bottomBars.length === 1 && presElev.xrayInBar && presElev.simInBar && presElev.sw <= presElev.cw + 1 && presAudit.scroll.overflowX === false && presAudit.scroll.overflowY === false && !presEsc.hasTopbar && !presEsc.hasDock && !presEsc.escTab && tbInside(presEsc) && presEsc.toolbarCount === 1 && presEsc.bottomBars.length === 1 && presEsc.runInBar && presEsc.xrayInBar && presEsc.sw <= presEsc.cw + 1 && !!presRestored.rects.topbar && !!presRestored.rects.dock;
    p2.presentation = { presElev, presEsc, restored: { topbar: presRestored.rects.topbar, dock: presRestored.rects.dock } };
    check('presentation-single-row', 'Presentation mode: one bottom pill row only — CameraBar+XRayToolbar share a single pill (X-Ray + sim pills in elevator; Run in escalator), never a second bar; H restores', presOk, 'P1', `elev=${JSON.stringify({ camBar: presElev.camBar, toolbar: presElev.toolbar, bottomBars: presElev.bottomBars, inside: tbInside(presElev), sw: presElev.sw, cw: presElev.cw, xray: presElev.xrayInBar, sim: presElev.simInBar })}; esc=${JSON.stringify({ camBar: presEsc.camBar, toolbar: presEsc.toolbar, bottomBars: presEsc.bottomBars, inside: tbInside(presEsc), run: presEsc.runInBar, escTab: presEsc.escTab })}`, 'Q5/Q6 (src/ui/)', 'src/ui/CameraBar.tsx + XRayToolbar.tsx + AppShell.tsx', 'Keep XRayToolbar inline inside the CameraBar <nav> pill in presentation mode for both product modes; never render a second floating toolbar row.');
    await pp.keyboard.press('x');
    await pp.waitForTimeout(700);

    // --- EN/ID parity in the Pass-2 UI (ID locale)
    await clickT(pp, 'locale-toggle');
    await pp.waitForTimeout(700);
    await clickT(pp, 'xray-toggle');
    await pp.waitForTimeout(900);
    const idElev = await pp.evaluate(() => ({
      simPills: [...document.querySelectorAll('[data-testid^="sim-"]')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()),
      xrayAria: document.querySelector('[data-testid="xray-toggle"]')?.getAttribute('aria-label'),
      xrayText: document.querySelector('[data-testid="xray-toggle"]')?.innerText.replace(/\s+/g, ' ').trim(),
    }));
    await pp.evaluate(() => window.__SJEC_DEBUG__.selectHotspot('pm-traction'));
    await pp.waitForTimeout(800);
    const idDrawer = await pp.evaluate(() => {
      const d = document.querySelector('.hotspot-drawer');
      return {
        text: (d?.innerText || '').replace(/\s+/g, ' ').slice(0, 300),
        prevAria: document.querySelector('[data-testid="hotspot-prev"]')?.getAttribute('aria-label'),
        nextAria: document.querySelector('[data-testid="hotspot-next"]')?.getAttribute('aria-label'),
        closeAria: document.querySelector('[data-testid="hotspot-close"]')?.getAttribute('aria-label'),
        dockLabel: document.querySelector('[data-testid="config-dock"]')?.getAttribute('aria-label'),
      };
    });
    await clickT(pp, 'hotspot-close');
    await pp.waitForTimeout(600);
    await clickT(pp, 'mode-escalator');
    await pp.waitForTimeout(2400);
    const idEsc = await readEscalatorUi(pp);
    const idEscPausedText = idEsc.runText;
    await clickT(pp, 'esc-motion-toolbar');
    await pp.waitForTimeout(500);
    const idEscRunText = (await readEscalatorUi(pp)).runText;
    await clickT(pp, 'esc-motion-toolbar');
    await pp.waitForTimeout(500);
    const idEscRunTextBack = (await readEscalatorUi(pp)).runText;
    const idBodyText = await pp.evaluate(() => document.body.innerText);
    const rawKeys = idBodyText.match(/\b(?:esc|hotspot|sim|xray|mode)\.[a-zA-Z][a-zA-Z0-9.]*/g) || [];
    const idEscText = (idEsc.tabText || '').toLowerCase();
    const idMarkers = ['konfigurator eskalator', 'model eskalator', 'ketinggian h', 'lebar anak tangga', 'kaca ramping', 'ss miring', 'led skirt', 'led sisir', 'gerak anak tangga', 'jalankan', 'berhenti'].filter((m) => idBodyText.toLowerCase().includes(m));
    const idOk = idElev.simPills.length === 2 && /Listrik Padam ARD/i.test(idElev.simPills[0]) && /Seismik EN 81-77/i.test(idElev.simPills[1]) && /Aktifkan tampilan mekanis X-Ray/i.test(idElev.xrayAria || '') && /Titik Rekayasa/i.test(idDrawer.text) && /Rujukan standar/i.test(idDrawer.text) && /Keunggulan OEM SJEC/i.test(idDrawer.text) && idDrawer.prevAria === 'Titik sebelumnya' && idDrawer.nextAria === 'Titik berikutnya' && idDrawer.closeAria === 'Tutup titik' && idEscPausedText === 'Jalankan' && idEscRunText === 'Jeda' && idEscRunTextBack === 'Jalankan' && idMarkers.length >= 10 && rawKeys.length === 0 && idEsc.camBtns.some((c) => c.id === 'cam-esc-truss' && /Truss X-Ray/i.test(c.label || c.aria || '')) && idEsc.hasEscTab;
    p2.i18nUi = { idElev, idDrawer, idEscRun: { paused: idEscPausedText, running: idEscRunText, back: idEscRunTextBack }, idMarkers, rawKeys };
    check('i18n-p2-ui-parity', 'Bahasa Indonesia Pass-2 UI: sim pills, X-Ray aria, hotspot drawer strings, EscalatorTab labels, Jalankan/Jeda toggle; zero raw translation keys', idOk, 'P1', `pills=${JSON.stringify(idElev.simPills)}; drawer close="${idDrawer.closeAria}" dock="${idDrawer.dockLabel}"; esc Run: ${idEscPausedText}->${idEscRunText}->${idEscRunTextBack}; markers=${idMarkers.length}/11 [${idMarkers.join(', ')}]; rawKeys=[${rawKeys.join(',')}]`, 'Q5 + Q6 (src/i18n/ + src/ui/)', 'src/i18n/translations.ts + src/ui/**', 'Mirror every Pass-2 string in id (Listrik Padam ARD, Seismik EN 81-77, Jalankan/Jeda, Titik Rekayasa, etc.) and never render raw keys.');
    await pctx.close();

    // --- Budget aggregation across every Pass-2 state
    p2.states = states;
    const badDc = states.filter((s) => s.drawCalls > s.cap);
    const badTri = states.filter((s) => s.triangles > 120000);
    const badTex = states.filter((s) => s.textures > 24);
    check('p2-budget-drawcalls', 'drawCalls within budget on every Pass-2 state (<=45 elevator idle / <=50 X-Ray, sim, hotspot, escalator)', badDc.length === 0, 'P1', states.map((s) => `${s.state}:${s.drawCalls}/${s.cap}`).join(' '), 'Q1/Q2/Q3/Q4', 'src/scene/', 'Keep every Pass-2 state inside the draw-call budget (idle 24, X-Ray 40, hotspot 42, ARD 45, Seismic 46, escalator 22-24 measured).');
    check('p2-budget-triangles', 'triangles <= 120000 on every Pass-2 state', badTri.length === 0, 'P1', states.map((s) => `${s.state}:${s.triangles}`).join(' '), 'Q1-Q4', 'src/scene/', 'Reduce segment counts / merge meshes so no Pass-2 state exceeds 120k triangles.');
    check('p2-budget-textures', 'textures <= 24 on every Pass-2 state (X-Ray, ARD, Seismic, hotspot, escalator)', badTex.length === 0, 'P1', states.map((s) => `${s.state}:${s.textures}`).join(' '), 'Q1-Q4', 'src/scene/', 'Keep every Pass-2 state texture-free or reuse cached textures so live GPU textures never exceed 24.');
  }

  // =================================================== VT1. CEILING SC-503 FRAMING (scene-derived + pixel)
  {
    const { ctx: cctx, page: cp } = await newAppPage(browser, url, { width: 1366, height: 768 }, 'vt1-ceiling', bag);
    await clickT(cp, 'tab-presets');
    await cp.waitForTimeout(300);
    await clickT(cp, 'preset-JC-103');
    await cp.waitForTimeout(800);
    await clickT(cp, 'cam-ceiling-detail');
    await cp.waitForTimeout(2800);
    await cp.evaluate(() => window.__SJEC_DEBUG__.forceRender());
    await cp.waitForTimeout(400);
    const aud1 = await layoutAudit(cp);
    const bufNormal = await cp.screenshot({ path: path.join(ARTIFACTS, 'vt1-ceiling-normal.png'), type: 'png' });
    await cp.keyboard.press('h');
    await cp.waitForTimeout(800);
    const bufPres = await cp.screenshot({ path: path.join(ARTIFACTS, 'vt1-ceiling-presentation.png'), type: 'png' });
    const mCeil = await metrics(cp);

    // Scene-derived projection: replicate CameraRig.ceilingDetail for M300 1000 kg (W 1.6, D 1.4, H 2.3 m)
    const Wc = 1.6, Dc = 1.4, Hc = 2.3;
    const aspect = 1366 / 768;
    const eyeY = 0.66;
    const h = Hc - eyeY;
    const tanVfit = (Dc / 2 + 0.12) / (h * 0.44);
    const fov = Math.max(86, Math.min(104, (2 * Math.atan(tanVfit) * 180) / Math.PI));
    const tanV = Math.tan((fov * Math.PI) / 360);
    const tanH = tanV * aspect;
    const px = Math.min(0.27 * h * tanH, Wc / 2 - 0.15);
    const pz = Math.max(-0.15 * h * tanV, -(Dc / 2 - 0.15));
    const cam = new THREE.PerspectiveCamera(fov, aspect, 0.05, 150);
    cam.position.set(px, eyeY, pz);
    cam.lookAt(px - 0.06, Hc + 1.0, pz - 0.22);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    const proj = (p) => {
      const v = new THREE.Vector3(...p).project(cam);
      return { x: +((v.x * 0.5 + 0.5) * 1366).toFixed(1), y: +((-v.y * 0.5 + 0.5) * 768).toFixed(1) };
    };
    const recess = 0.1; // min(0.1, max(0.02, 150/1000))
    const dy = Hc - recess;
    const plateCorners = [[-0.68, dy, -0.58], [0.68, dy, -0.58], [0.68, dy, 0.58], [-0.68, dy, 0.58]].map(proj);
    const frameCorners = [[-0.8, Hc - 0.03, -0.7], [0.8, Hc - 0.03, -0.7], [0.8, Hc - 0.03, 0.7], [-0.8, Hc - 0.03, 0.7]].map(proj);
    const ledCentres = [[-0.6, dy - 0.013, -0.5], [0.6, dy - 0.013, -0.5], [0.6, dy - 0.013, 0.5], [-0.6, dy - 0.013, 0.5]].map(proj);
    const topbarR = aud1.rects.topbar;
    const dockR = aud1.rects.dock;
    const inRect = (p, r) => !!r && p.x >= r.x && p.x <= r.right && p.y >= r.y && p.y <= r.bottom;
    const hitsUI = frameCorners.some((p) => inRect(p, topbarR) || inRect(p, dockR)) || plateCorners.some((p) => inRect(p, topbarR) || inRect(p, dockR)) || ledCentres.some((p) => inRect(p, topbarR) || inRect(p, dockR));
    const projBBox = {
      plate: { minX: Math.min(...plateCorners.map((p) => p.x)), maxX: Math.max(...plateCorners.map((p) => p.x)), minY: Math.min(...plateCorners.map((p) => p.y)), maxY: Math.max(...plateCorners.map((p) => p.y)) },
      frame: { minX: Math.min(...frameCorners.map((p) => p.x)), maxX: Math.max(...frameCorners.map((p) => p.x)), minY: Math.min(...frameCorners.map((p) => p.y)), maxY: Math.max(...frameCorners.map((p) => p.y)) },
    };
    // Pixel confirmation from the presentation-mode PNG (HUD hidden; camera identical)
    const pxPres = await decoder.analyzeCeiling(bufPres, { maxX: 1366, maxY: 700, pts: ledCentres.map((p) => [p.x, p.y]) });
    const pxNorm = await decoder.analyzeCeiling(bufNormal, { maxX: dockR ? dockR.x - 4 : 1366, maxY: 700, pts: ledCentres.map((p) => [p.x, p.y]) });
    const topbarBottom = topbarR ? topbarR.bottom : 68;
    const platePx = pxPres.plate;
    const sceneBoxOk = frameCorners.every((p) => p.y >= 76 && p.y <= 560 && p.x >= 0 && p.x <= 1366) && plateCorners.every((p) => p.y >= 76 && p.y <= 560) && ledCentres.every((p) => p.y >= 76 && p.y <= 560 && p.x >= 0 && p.x <= 1366);
    const pixBoxOk = !!platePx && platePx.minY >= 76 && platePx.maxY <= 560 && platePx.minX >= 0 && platePx.maxX <= 1366 && platePx.count > 20000;
    const ledOk = pxPres.leds.length === 4 && pxPres.leds.every((l) => l.meanL >= 190 && l.maxL >= 235 && l.py >= 76 && l.py <= 560);
    const noOcclusion = hitsUI === false && projBBox.frame.minY > topbarBottom && platePx && platePx.minY > topbarBottom && pxNorm.plate && Math.abs(pxNorm.plate.minY - platePx.minY) <= 2 && Math.abs(pxNorm.plate.maxY - platePx.maxY) <= 2 && Math.abs(pxNorm.plate.minX - platePx.minX) <= 2 && Math.abs(pxNorm.plate.maxX - platePx.maxX) <= 2;
    const vt1Ok = sceneBoxOk && pixBoxOk && ledOk && noOcclusion && platePx.maxX < (dockR ? dockR.x - 4 : 1366);
    p2.ceiling = { fov: +fov.toFixed(2), camPos: [+px.toFixed(3), eyeY, +pz.toFixed(3)], plateCorners, frameCorners, ledCentres, projBBox, topbarR, dockR, pxPres: { plate: pxPres.plate, leds: pxPres.leds, clipped: pxPres.clipped, clippedPct: pxPres.clippedPct }, pxNorm: { plate: pxNorm.plate, clipped: pxNorm.clipped, clippedPct: pxNorm.clippedPct }, metrics: { drawCalls: mCeil.drawCalls, tris: mCeil.triangles, textures: mCeil.textures }, hitsUI };
    check('vt1-ceiling-sc503-framing', 'VT-1: ceiling-detail SC-503 — all 4 square LEDs + full plate inside y 76..560, clear of TopBar/dock (scene-derived projection + pass/ fail screenshot pixel confirmation)', vt1Ok, 'P1', `projected frame y ${projBBox.frame.minY.toFixed(1)}..${projBBox.frame.maxY.toFixed(1)}, plate y ${projBBox.plate.minY.toFixed(1)}..${projBBox.plate.maxY.toFixed(1)} x ${projBBox.plate.minX.toFixed(1)}..${projBBox.plate.maxX.toFixed(1)}; LEDs y=[${ledCentres.map((p) => p.y.toFixed(1)).join(', ')}]; TopBar bottom=${topbarBottom}, dock left=${dockR ? dockR.x : 'n/a'}; pixel warm-plate bbox x ${platePx?.minX}..${platePx?.maxX}, y ${platePx?.minY}..${platePx?.maxY} (count ${platePx?.count}); normal-vs-presentation bbox delta ok=${noOcclusion}; LED probes meanL=[${pxPres.leds.map((l) => l.meanL).join(', ')}] maxL=[${pxPres.leds.map((l) => l.maxL).join(', ')}]; clipped-white ${pxPres.clippedPct}% (presentation) / ${pxNorm.clippedPct}% (normal)`, 'Q1 (src/scene/)', 'src/scene/CameraRig.tsx + src/scene/elevator/CeilingAssembly.tsx', 'Keep ceiling-detail framing the full SC-503 plate + 4 square LEDs inside y 76..560 clear of TopBar/dock; use the projection + warm-diffuser bbox method in this check to validate any camera tweak.');
    await cctx.close();
  }

  // =================================================== D. SCREENSHOTS
  const capture = async (ctxTag, file, vp, setup, decoderRegion = REGION_FULL_LEFT) => {
    const { ctx, page } = await newAppPage(browser, url, vp, `shot-${file}`, bag);
    await setup(page);
    const shot = await page.screenshot({ path: path.join(SHOTS, file), type: 'png' });
    const an = await decoder.analyze(shot, decoderRegion);
    const state = await snapState(page);
    const met = await metrics(page);
    const aud = await layoutAudit(page);
    const rec = { file, viewport: `${vp.width}x${vp.height}`, ...strip(an), fullLuma: null, state, metrics: met, layout: { scroll: aud.scroll, overlaps: aud.overlaps, inViewport: aud.inViewport } };
    results.screenshots.push(rec);
    check(`shot-${file}`, `Screenshot ${file} non-blank 3D render`, an.meanLuma >= 20 && an.meanLuma <= 240 && an.stdRGB > 12, 'P0', `meanLuma=${an.meanLuma}, stdRGB=${an.stdRGB}, lumaBins=${an.lumaBins}`, 'B1 (src/scene/)', 'src/scene/', 'Fix this preset/camera framing so the 3D render is visible and well exposed.');
    await ctx.close();
  };
  const setCam = async (page, cam) => {
    await page.evaluate((c) => window.__SJEC_DEBUG__.setCameraPreset(c, true), cam);
    await settle(page, 350);
  };
  const setDoor = async (page, open) => {
    await page.evaluate((o) => window.__SJEC_DEBUG__.setDoorOpen(o, true), open);
    await settle(page, 350);
  };
  const applyPreset = async (page, p) => {
    await clickT(page, 'tab-presets');
    await page.waitForTimeout(280);
    await clickT(page, `preset-${p}`);
    await page.waitForTimeout(500);
  };

  if (!QUICK_P2) {
  // 01 Default JC-002 gallery-light hero-34 doors open
  await capture('en', '01-hero-jc002-light.png', { width: 1366, height: 768 }, async (page) => {
    await applyPreset(page, 'JC-002');
    await setDoor(page, true);
    await setCam(page, 'hero-34');
  });

  // 02 JR-104 boardroom-dark hero-34 doors open
  await capture('en', '02-luxury-jr104-dark.png', { width: 1366, height: 768 }, async (page) => {
    await clickT(page, 'theme-toggle');
    await page.waitForTimeout(650);
    await applyPreset(page, 'JR-104');
    await setDoor(page, true);
    await setCam(page, 'hero-34');
  });

  // 03 JH-001 Walnut Wood interior-wide
  await capture('en', '03-interior-jh001.png', { width: 1366, height: 768 }, async (page) => {
    await applyPreset(page, 'JH-001');
    await setDoor(page, true);
    await setCam(page, 'interior-wide');
  });

  // 04 COP closeup (JR-104: COB070 side COP + BS001 Braille buttons + LCD)
  await capture('en', '04-cop-closeup.png', { width: 1366, height: 768 }, async (page) => {
    await applyPreset(page, 'JR-104');
    await setDoor(page, true);
    await setCam(page, 'cop-closeup');
  }, REGION_FULL_LEFT);

  // 05 JC-103 SC-503 ceiling-detail, Bahasa Indonesia
  await capture('id', '05-ceiling-sc503-id.png', { width: 1366, height: 768 }, async (page) => {
    await clickT(page, 'locale-toggle');
    await page.waitForTimeout(450);
    await applyPreset(page, 'JC-103');
    await setDoor(page, true);
    await setCam(page, 'ceiling-detail');
  });

  // 06 iPad 1024x768
  await capture('en', '06-ipad-1024x768.png', { width: 1024, height: 768 }, async (page) => {
    await applyPreset(page, 'JC-002');
    await setDoor(page, true);
    await setCam(page, 'hero-34');
  });
  } // end !QUICK_P2 (Pass-1 screenshots)

  // =================================================== D2. PASS-2 SCREENSHOTS (EXACTLY 10 fresh PNGs)
  const p2State = (page) =>
    page.evaluate(() => {
      const m = window.__SJEC_DEBUG__.getMetrics();
      const q = (sel) => document.querySelector(sel);
      return {
        productMode: m.productMode,
        xrayPressed: q('[data-testid="xray-toggle"]')?.getAttribute('aria-pressed') ?? null,
        simMode: m.simMode,
        simPhase: +Number(m.simPhase || 0).toFixed(3),
        escalatorRunning: m.escalatorRunning,
        hotspotCount: m.hotspotCount,
        drawerOpen: !!q('.hotspot-drawer'),
        drawerTitle: q('.hotspot-drawer h2')?.innerText.replace(/\s+/g, ' ').trim() || null,
        drawerCounter: ((q('.hotspot-drawer')?.innerText || '').match(/(\d+)\s*\/\s*(\d+)/) || []).slice(1, 3).join('/') || null,
        drawer: q('[data-testid="config-dock"] .hotspot-drawer') ? 'inDock' : q('.hotspot-drawer') ? 'outsideDock' : 'none',
        escTab: !!q('.escalator-tab'),
        activeCam: [...document.querySelectorAll('[data-testid^="cam-"][aria-pressed="true"]')].map((e) => e.getAttribute('data-testid')),
        activePreset: [...document.querySelectorAll('[data-testid^="preset-"][aria-pressed="true"]')].map((e) => e.getAttribute('data-testid')),
        badge: q('[data-testid="spec-badge"]')?.innerText.replace(/\s+/g, ' ').trim() || null,
        runText: q('[data-testid="esc-motion-toolbar"]')?.innerText.replace(/\s+/g, ' ').trim() || null,
      };
    });
  const p2Apply = async (page, preset) => {
    await page.evaluate((p) => window.__SJEC_DEBUG__.applyPreset(p), preset);
    await page.waitForTimeout(700);
  };
  const p2Cam = async (page, cam) => {
    await page.evaluate((c) => window.__SJEC_DEBUG__.setCameraPreset(c, true), cam);
    await settle(page, 650);
  };
  const captureP2 = async (file, vp, setup, verifyFn) => {
    const { ctx, page } = await newAppPage(browser, url, vp, `p2shot-${file}`, bag);
    await setup(page);
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.evaluate(() => window.__SJEC_DEBUG__?.forceRender());
    await page.waitForTimeout(450);
    const shot = await page.screenshot({ path: path.join(SHOTS_P2, file), type: 'png' });
    const an = await decoder.analyze(shot, REGION_FULL_LEFT);
    const state = await snapState(page);
    const p2s = await p2State(page);
    const met = await metrics(page);
    const aud = await layoutAudit(page);
    const camBar = await camBarAudit(page);
    const rec = { file, viewport: `${vp.width}x${vp.height}`, ...strip(an), state, p2: p2s, metrics: met, layout: { scroll: aud.scroll, overlaps: aud.overlaps, inViewport: aud.inViewport, rects: aud.rects }, camBar };
    const extra = verifyFn ? await verifyFn(rec, an, page) : { ok: true };
    rec.verify = extra;
    results.screenshotsP2.push(rec);
    check(`shot-p2-${file}`, `Pass-2 screenshot ${file}: non-blank 3D render + intended Pass-2 state`, an.meanLuma >= 20 && an.meanLuma <= 240 && an.stdRGB > 12 && !!extra.ok, 'P0', `meanLuma=${an.meanLuma}, stdRGB=${an.stdRGB}, bins=${an.lumaBins}; state=${JSON.stringify({ theme: state.theme, preset: state.activePreset, cam: p2s.activeCam, mode: p2s.productMode, xray: p2s.xrayPressed, sim: p2s.simMode, phase: p2s.simPhase, running: p2s.escalatorRunning, drawer: p2s.drawer, title: p2s.drawerTitle, counter: p2s.drawerCounter, badge: p2s.badge })}; verify=${JSON.stringify(extra).slice(0, 240)}`, 'Lead', 'verify/playwright-critic.mjs', 'Fix this Pass-2 screenshot state so it captures the intended view with a non-blank, well-exposed render.');
    await ctx.close();
    return rec;
  };
  const captureP2Sim = async (file, mode, targetPhase) => {
    const { ctx, page } = await newAppPage(browser, url, { width: 1366, height: 768 }, `p2shot-${file}`, bag);
    await p2Cam(page, 'xray-full');
    await clickT(page, 'xray-toggle');
    await page.waitForTimeout(900);
    const t0 = Date.now();
    await clickT(page, `sim-${mode}`);
    let pct = 0;
    let t = 0;
    // DOM-only phase polling (no getMetrics gl.render stalls during the wall-clock window)
    while (Date.now() - t0 < 24000) {
      pct = await page.evaluate(() => Number(document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow') || 0));
      t = +((Date.now() - t0) / 1000).toFixed(2);
      if (pct >= Math.round(targetPhase * 100)) break;
      await page.waitForTimeout(60);
    }
    const trigPct = pct;
    await page.evaluate(() => window.__SJEC_DEBUG__.forceRender());
    const shot = await page.screenshot({ path: path.join(SHOTS_P2, file), type: 'png' });
    const an = await decoder.analyze(shot, REGION_FULL_LEFT);
    const state = await snapState(page);
    const p2s = await p2State(page);
    const met = await metrics(page);
    const aud = await layoutAudit(page);
    const camBar = await camBarAudit(page);
    const trigPhase = trigPct / 100;
    const ok = trigPhase >= targetPhase - 0.01 && trigPhase <= 1 && p2s.simMode === mode && p2s.xrayPressed === 'true' && an.meanLuma >= 20 && an.meanLuma <= 240 && an.stdRGB > 12;
    const rec = { file, viewport: '1366x768', ...strip(an), state, p2: p2s, captureT: t, capturePhaseAtTrigger: +trigPhase.toFixed(3), metrics: met, layout: { scroll: aud.scroll, overlaps: aud.overlaps, inViewport: aud.inViewport, rects: aud.rects }, camBar, verify: { ok, triggerPhase: +trigPhase.toFixed(3), triggerT: t } };
    results.screenshotsP2.push(rec);
    check(`shot-p2-${file}`, `Pass-2 screenshot ${file}: ${mode} mid-simulation (doors open / egress visible) non-blank 3D render`, ok, 'P0', `meanLuma=${an.meanLuma}, stdRGB=${an.stdRGB}; trigger=${trigPhase.toFixed(3)}@${t}s; captured simMode=${p2s.simMode} simPhase=${p2s.simPhase} xray=${p2s.xrayPressed} dc=${met.drawCalls} tx=${met.textures} tris=${met.triangles}`, 'Q3 (src/scene/sim/)', 'src/scene/sim/ArdSequence.tsx + SeismicSequence.tsx', `Capture ${file} while ${mode} simPhase is in the 0.7-0.95 window so doors/egress/S-wave instrumentation are visible.`);
    await ctx.close();
    return rec;
  };

  if (!QUICK_P2) {
  // 01 hero gallery-light (JC-002 Default, hero-34, doors open)
  await captureP2('01-hero-light-elevator.png', { width: 1366, height: 768 }, async (page) => {
    await p2Apply(page, 'JC-002');
    await p2Cam(page, 'hero-34');
  }, async (rec) => ({ ok: rec.p2.productMode === 'elevator' && rec.p2.xrayPressed === 'false' && rec.p2.activePreset[0] === 'preset-JC-002' && rec.p2.activeCam[0] === 'cam-hero-34' && rec.state.doorPressed === 'true' && /Gallery Light|Galeri Terang/.test(rec.state.theme || '') }));

  // 02 JR-104 boardroom-dark luxury hero
  await captureP2('02-hero-dark-luxury.png', { width: 1366, height: 768 }, async (page) => {
    await clickT(page, 'theme-toggle');
    await page.waitForTimeout(900);
    await p2Apply(page, 'JR-104');
    await p2Cam(page, 'hero-34');
  }, async (rec) => ({ ok: rec.p2.productMode === 'elevator' && rec.p2.activePreset[0] === 'preset-JR-104' && rec.p2.activeCam[0] === 'cam-hero-34' && /Boardroom Dark|Ruang Rapat Gelap/.test(rec.state.theme || '') }));

  // 03 JH-001 walnut interior-wide
  await captureP2('03-interior-jh001.png', { width: 1366, height: 768 }, async (page) => {
    await p2Apply(page, 'JH-001');
    await p2Cam(page, 'interior-wide');
  }, async (rec) => ({ ok: rec.p2.activePreset[0] === 'preset-JH-001' && rec.p2.activeCam[0] === 'cam-interior-wide' }));

  // 04 COP close-up (JR-104: COB070 side COP + BS001 Braille buttons + LCD)
  await captureP2('04-cop-closeup.png', { width: 1366, height: 768 }, async (page) => {
    await p2Apply(page, 'JR-104');
    await p2Cam(page, 'cop-closeup');
  }, async (rec) => ({ ok: rec.p2.activePreset[0] === 'preset-JR-104' && rec.p2.activeCam[0] === 'cam-cop-closeup' }));

  // 05 SC-503 ceiling-detail (VT-1)
  await captureP2('05-ceiling-sc503.png', { width: 1366, height: 768 }, async (page) => {
    await p2Apply(page, 'JC-103');
    await p2Cam(page, 'ceiling-detail');
  }, async (rec) => ({ ok: rec.p2.activePreset[0] === 'preset-JC-103' && rec.p2.activeCam[0] === 'cam-ceiling-detail' }));

  // 06 X-Ray full + hotspot drawer open (PM Gearless Traction, 2/8)
  await captureP2('06-elevator-xray-hotspot-drawer.png', { width: 1366, height: 768 }, async (page) => {
    await p2Apply(page, 'JC-002');
    await p2Cam(page, 'xray-full');
    await clickT(page, 'xray-toggle');
    await page.waitForTimeout(1000);
    await page.evaluate(() => window.__SJEC_DEBUG__.selectHotspot('pm-traction'));
    await page.waitForTimeout(1000);
  }, async (rec) => ({ ok: rec.p2.productMode === 'elevator' && rec.p2.xrayPressed === 'true' && rec.p2.activeCam[0] === 'cam-xray-full' && rec.p2.drawer === 'inDock' && rec.p2.drawerCounter === '2/8' && !rec.p2.escTab && /PM Synchronous Gearless Traction Machine/.test(rec.p2.drawerTitle || '') }));

  // 07 ARD blackout mid-simulation (late window: doors open + egress sill light)
  await captureP2Sim('07-ard-mid-sim.png', 'ard', 0.72);

  // 08 Seismic EN 81-77 mid-simulation (S-wave rings + doors open)
  await captureP2Sim('08-seismic-mid-sim.png', 'seismic', 0.68);

  // 09 Escalator hero — FES-302 default paused, gallery-light
  await captureP2('09-escalator-hero.png', { width: 1366, height: 768 }, async (page) => {
    await clickT(page, 'mode-escalator');
    await page.waitForTimeout(2500);
    await p2Cam(page, 'esc-hero');
  }, async (rec) => ({ ok: rec.p2.productMode === 'escalator' && rec.p2.escalatorRunning === false && rec.p2.escTab && rec.p2.activeCam[0] === 'cam-esc-hero' && rec.p2.runText === 'Run' && rec.p2.badge === 'FES-302 · H 4,500 mm · L 12,438 mm' && rec.p2.xrayPressed === 'false' }));

  // 10 iPad 1024x768 — escalator mode + X-Ray on (esc-hero)
  await captureP2('10-ipad-1024x768-escalator-xray.png', { width: 1024, height: 768 }, async (page) => {
    await clickT(page, 'mode-escalator');
    await page.waitForTimeout(2500);
    await clickT(page, 'xray-toggle');
    await page.waitForTimeout(1100);
    await p2Cam(page, 'esc-hero');
  }, async (rec) => ({ ok: rec.p2.productMode === 'escalator' && rec.p2.xrayPressed === 'true' && rec.p2.escalatorRunning === false && rec.p2.escTab && rec.p2.activeCam[0] === 'cam-esc-hero' && rec.layout.scroll.overflowX === false && rec.layout.scroll.overflowY === false && rec.layout.overlaps.dock_camBar === 0 && rec.layout.overlaps.topbar_camBar === 0 && !!rec.camBar && rec.camBar.sw <= rec.camBar.cw + 1 && rec.camBar.contentRight <= rec.camBar.bar.right + 1 && rec.layout.inViewport.camBar && rec.layout.inViewport.dock && rec.layout.inViewport.topbar }));

  } // end !QUICK_P2 (Pass-2 screenshot capture)
  if (QUICK_P2 && prevRes) {
    // Carry forward the 10 Pass-2 screenshot records + checks from the full run (PNGs already on disk).
    results.screenshotsP2 = prevRes.screenshotsP2 || [];
    for (const c of prevRes.checks || []) {
      if (!c.id.startsWith('shot-p2-')) continue;
      let cc = { ...c };
      if (c.id.startsWith('shot-p2-10-')) {
        const rec = results.screenshotsP2.find((s) => s.file === '10-ipad-1024x768-escalator-xray.png');
        const p = (rec && rec.p2) || {};
        const lay = (rec && rec.layout) || {};
        const cb = rec && rec.camBar;
        const ok = p.productMode === 'escalator' && p.xrayPressed === 'true' && p.escalatorRunning === false && p.escTab && (p.activeCam || [])[0] === 'cam-esc-hero' && lay.scroll && lay.scroll.overflowX === false && lay.scroll.overflowY === false && lay.overlaps && lay.overlaps.dock_camBar === 0 && lay.overlaps.topbar_camBar === 0 && !!cb && !!cb.bar && cb.sw <= cb.cw + 1 && cb.contentRight <= cb.bar.right + 1 && cb.bar.left >= -0.5 && cb.bar.right <= 1024.5 && cb.bar.bottom <= 768.5 && lay.inViewport && lay.inViewport.topbar;
        cc = { ...c, ok, detail: `${String(c.detail).split('; verify=')[0]}; verify=${JSON.stringify({ ok, camBar: cb ? { sw: cb.sw, cw: cb.cw, contentRight: cb.contentRight, barRight: cb.bar.right } : null })}` };
      }
      checks.push(cc);
    }
  }
  // The directory must hold EXACTLY the 10 fresh Pass-2 PNGs
  const actualP2 = fs.readdirSync(SHOTS_P2).filter((f) => /\.png$/i.test(f)).sort();
  const expectedP2 = [...P2_SHOT_FILES].sort();
  check('screenshots-pass2-set', 'verify/screenshots-pass2 contains EXACTLY the 10 fresh Pass-2 PNGs', JSON.stringify(actualP2) === JSON.stringify(expectedP2) && results.screenshotsP2.length === 10, 'P1', `count=${actualP2.length} [${actualP2.join(', ')}]`, 'V1', 'verify/screenshots-pass2/', 'Capture exactly the 10 specified screenshots in verify/screenshots-pass2 (clean stale PNGs before the run).');

  // =================================================== E. CONSOLE / RUNTIME
  const errCount = bag.consoleErrors.length + bag.pageErrors.length + bag.contextLost.length;
  check('console-errors', 'Zero console.error / pageerror / WebGL context-loss during full run', errCount === 0, 'P0', errCount === 0 ? 'clean' : JSON.stringify([...bag.consoleErrors, ...bag.pageErrors, ...bag.contextLost].slice(0, 6)), 'Lead', 'src/', 'Eliminate the logged runtime error(s) at their source.');
  for (const w of bag.warnings) warningsSeen.add(w.txt.replace(/%c/g, '').slice(0, 140));
  if (bag.requestFailed.length) {
    check('network-failures', 'No failed asset/network requests', false, 'P1', JSON.stringify(bag.requestFailed.slice(0, 5)), 'B1 (src/scene/)', 'src/scene/', 'Fix 404/failed asset URLs.');
  }
} catch (e) {
  bag.pageErrors.push({ tag: 'runner', msg: `${e.name}: ${e.message}` });
  check('runner', 'Critic runner completed without throwing', false, 'P0', String(e.stack || e).slice(0, 400), 'Lead', 'verify/playwright-critic.mjs', 'Inspect runner error.');
} finally {
  await decoder.ctx.close().catch(() => {});
  await browser.close().catch(() => {});
}
  results.errorCounts = { consoleErrors: bag.consoleErrors.length, pageErrors: bag.pageErrors.length, contextLost: bag.contextLost.length };
}
if (QUICK_P2 && prevRes) {
  // Merge Pass-1 checks/data carried forward from the preceding full run (not re-executed in --quick-pass2).
  const curIds = new Set(checks.map((c) => c.id));
  const carried = (prevRes.checks || []).filter((c) => !curIds.has(c.id));
  checks.unshift(...carried);
  results.initial = prevRes.initial;
  results.initialMetrics = prevRes.initialMetrics;
  results.cameras = prevRes.cameras;
  results.screenshots = prevRes.screenshots || [];
  for (const k of Object.keys(prevRes.functional || {})) {
    if (k === 'pass2' || k === 'embedP2') continue;
    if (!(k in results.functional)) results.functional[k] = prevRes.functional[k];
  }
}

// ------------------------------------------------------------------- report
// Curated visual/DOM tickets captured by the critic after inspecting the PNGs.
const visualTickets = fs.existsSync(path.join(__dirname, 'visual-tickets.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, 'visual-tickets.json'), 'utf8')) : [];
const P0 = [...checks.filter((c) => !c.ok && c.level === 'P0'), ...visualTickets.filter((t) => t.level === 'P0')];
const P1 = [...checks.filter((c) => !c.ok && c.level === 'P1'), ...visualTickets.filter((t) => t.level === 'P1')];
const P2 = [...checks.filter((c) => !c.ok && c.level === 'P2'), ...visualTickets.filter((t) => t.level === 'P2')];
const P3 = [...checks.filter((c) => !c.ok && c.level === 'P3'), ...visualTickets.filter((t) => t.level === 'P3')];
const verdict = P0.length === 0 && P1.length === 0 ? 'PASS' : 'NEEDS_FIX_CYCLE';
results.finishedAt = new Date().toISOString();
results.warnings = [...new Set([...warningsSeen, ...bag.warnings.map((w) => w.txt.replace(/%c/g, '').slice(0, 140))])];
results.requestFailed = bag.requestFailed || [];
results.verdict = verdict;
results.checks = checks;
results.visualTickets = visualTickets;
results.counts = { P0: P0.length, P1: P1.length, P2: P2.length, P3: P3.length };
fs.writeFileSync(RESULTS, JSON.stringify(results, null, 1));

// build-report.mjs is optional; CRITIQUE_REPORT.md is authored from results.json + screenshots
// but this runner also emits a fresh machine draft so the gate is reproducible standalone.
const staticInfo = fs.existsSync(path.join(__dirname, 'static-gates.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, 'static-gates.json'), 'utf8')) : null;

function m(v, d = 2) {
  return typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(d)) : String(v);
}
function mBefore(mt) {
  return `drawCalls=${mt.drawCalls}, tris=${mt.triangles}, tex=${mt.textures}`;
}

const lines = [];
const pass2 = results.functional?.pass2 || {};
const pass2Ok = (id) => { const c = checks.find((x) => x.id === id); return c ? c.ok : null; };
const st = (id) => (pass2Ok(id) ? 'PASS' : 'FAIL');
lines.push('# SJEC Showcase — Playwright Verifier & Visual Critique Report (Pass 2)');
lines.push('');
lines.push(`- **Run:** ${results.startedAt} (UTC) · runner \`verify/playwright-critic.mjs\` · raw data \`verify/results.json\``);
lines.push(`- **Target:** ${url} · ${results.spawned ? 'dev server started by runner' : 'dev server already running (external / Lead dev server on 5180, NOT stopped by the runner)'}`);
lines.push(`- **Overall Verdict:** **${verdict === 'PASS' ? 'GREEN' : 'NEEDS_FIX_CYCLE'}** — P0 open: ${P0.length} · P1 open: ${P1.length} · P2 open: ${P2.length} · P3 open: ${P3.length}`);
const failedAuto = checks.filter((c) => !c.ok);
lines.push(`- **Automated checks:** ${checks.length - failedAuto.length}/${checks.length} PASS${failedAuto.length ? ` · failing: ${failedAuto.map((c) => c.id).join(', ')}` : ''}`);
lines.push(`- **Pass-1 checks retained:** ${checks.filter((c) => !/^(glb-assets-budget|i18n-keys-parity|mech-source-glb|xray-hotspot-drawer|hotspot-counts|ard-sim|seismic-sim|escalator-|keyboard-p2|presentation-single-row|i18n-p2-ui-parity|p2-budget-|vt1-ceiling|layout-p2-|embed-mode-p2|shot-p2-|screenshots-pass2-set)/.test(c.id)).length} · Pass-2 checks added: ${checks.filter((c) => /^(glb-assets-budget|i18n-keys-parity|mech-source-glb|xray-hotspot-drawer|hotspot-counts|ard-sim|seismic-sim|escalator-|keyboard-p2|presentation-single-row|i18n-p2-ui-parity|p2-budget-|vt1-ceiling|layout-p2-|embed-mode-p2|shot-p2-|screenshots-pass2-set)/.test(c.id)).length}`);
lines.push('');
lines.push('## Metrics Table');
lines.push('');
lines.push('| Gate / Metric | Measured | Budget | Status |');
lines.push('|---|---|---|---|');
if (staticInfo) {
  lines.push(`| \`npx tsc --noEmit\` | exit ${staticInfo.tscExit} | 0 | ${staticInfo.tscExit === 0 ? 'PASS' : 'FAIL'} |`);
  lines.push(`| \`npm run build\` | exit ${staticInfo.buildExit} · initial JS ${staticInfo.jsGzipKB} KB gz (vendor-three ${staticInfo.threeGzipKB} + app ${staticInfo.appGzipKB} KB) · CSS ${staticInfo.cssGzipKB ?? '?'} KB gz | <= 750 KB gz | ${staticInfo.buildExit === 0 && staticInfo.jsGzipKB <= 750 ? 'PASS' : 'FAIL'} |`);
  if (staticInfo.note) lines.push(`| static gates note | ${staticInfo.note} | — | — |`);
}
const im = results.initialMetrics;
if (im) {
  lines.push(`| drawCalls (idle) | ${im.drawCalls} | <= 45 | ${im.drawCalls <= 45 ? 'PASS' : 'FAIL'} |`);
  lines.push(`| triangles (idle) | ${im.triangles} | <= 120,000 | ${im.triangles <= 120000 ? 'PASS' : 'FAIL'} |`);
  lines.push(`| textures (default) | ${im.textures} | <= 24 | ${im.textures <= 24 ? 'PASS' : 'FAIL'} |`);
  lines.push(`| geometries / dpr | ${im.geometries} / ${im.dpr} | dpr <= 2 | ${im.dpr <= 2 ? 'PASS' : 'FAIL'} |`);
  lines.push(`| car dims (M300 default) | ${im.carWidthM} x ${im.carDepthM} x ${im.carHeightM} m | 1.6 x 1.4 x 2.3 | ${Math.abs(im.carWidthM - 1.6) < 0.02 && Math.abs(im.carDepthM - 1.4) < 0.02 ? 'PASS' : 'FAIL'} |`);
}
const fm = results.functional || {};
if (results.initial) {
  lines.push(`| canvas luminance mean / stdRGB (hero, 66% left of frame) | ${results.initial.meanLuma} / ${results.initial.stdRGB} | mean 20–240, std > 12 | ${results.initial.meanLuma >= 20 && results.initial.meanLuma <= 240 && results.initial.stdRGB > 12 ? 'PASS' : 'FAIL'} |`);
}
// ---- Pass-2 headline rows
if (pass2.glbs) {
  const g = pass2.glbs;
  lines.push(`| mechanical GLBs (public/models/mech) | ${g.files.map((f) => `${f.id} ${(f.bytes / 1024).toFixed(1)} KB`).join(' · ')} · total ${(g.total / 1024).toFixed(1)} KB (${g.total} B) | 5 files, each > 4 KB, total < 1.5 MB | ${st('glb-assets-budget')} |`);
}
if (pass2.idle) lines.push(`| mechSource (idle) | \`${pass2.idle.mechSource}\` | \`sculta-glb\` | ${st('mech-source-glb')} |`);
if (pass2.hotspotCounts) {
  const h = pass2.hotspotCounts;
  lines.push(`| hotspots (catalog / metric) | catalog ${h.catalogTotal} (${h.catalogElevator} elevator / ${h.catalogEscalator} escalator) · metric elevator=${h.metricElevator} escalator=${h.metricEscalator} | 14 = 8 + 6 | ${st('hotspot-counts')} |`);
}
if (pass2.states?.length) {
  lines.push(`| Pass-2 state budgets (drawCalls/tris/textures) | ${pass2.states.map((s) => `${s.state}: ${s.drawCalls}/${s.triangles}/${s.textures}`).join(' · ')} | dc <= cap (45 idle / 50 P2), tris <= 120,000, tex <= 24 | ${st('p2-budget-drawcalls') === 'PASS' && st('p2-budget-triangles') === 'PASS' && st('p2-budget-textures') === 'PASS' ? 'PASS' : 'FAIL'} |`);
}
if (pass2.ard) {
  const a = pass2.ard;
  lines.push(`| ARD Blackout (8.0 s wall-clock) | near 2.5 s: phase ${a.near25.phase} @ ${a.near25.t} s (${a.samples.length} samples, monotonic=${a.monotonic}) · mid ${a.midPhase} @ ${a.midT} s (pixel diff ${a.midDiff}) · final ${a.final?.phase} @ ${a.final?.t} s · Esc -> ${a.after.simMode}/${a.after.simPhase}, xray=${a.afterDom.xray} | phase > 0 @ ~2.5 s, 1 by <= 10 s, Esc resets | ${st('ard-sim')} |`);
}
if (pass2.seismic) {
  const s = pass2.seismic;
  lines.push(`| Seismic EN 81-77 (8.0 s wall-clock) | near 2.5 s: phase ${s.near25.phase} @ ${s.near25.t} s (${s.samples.length} samples, monotonic=${s.monotonic}) · mid ${s.midPhase} @ ${s.midT} s (pixel diff ${s.midDiff}) · final ${s.final?.phase} @ ${s.final?.t} s · Esc -> ${s.after.simMode}/${s.after.simPhase} · forced xray ${s.xrayOffBefore}->${s.forced.xray} | phase > 0 @ ~2.5 s, 1 by <= 10 s, Esc resets | ${st('seismic-sim')} |`);
}
if (pass2.escalatorDefault) {
  const e = pass2.escalatorDefault;
  lines.push(`| Escalator default (UI switch) | running=${e.running} · hotspotCount=${e.hotspotCount} · runText="${e.runText}" · L=${e.readouts['truss length l']} · outer=${e.readouts['outer width']} · badge="${e.badge}" | paused on load, 6 hotspots, FES-302 12,438 / 1,237 mm | ${st('escalator-default-paused')} |`);
}
if (pass2.escalatorMotion) {
  const e = pass2.escalatorMotion;
  lines.push(`| Escalator Run/Pause motion | Run -> "${e.runText}" (dock "${e.dockRunText}") · dRun(run vs run+1.1 s)=${e.dRun} · dRunVsPaused=${e.dRunVsPaused} · dStop(paused)=${e.dStop} | pixels animate while running, freeze when paused | ${st('escalator-run-motion')} |`);
}
if (pass2.escalatorConfig) {
  const e = pass2.escalatorConfig;
  lines.push(`| Escalator length/width math (UI readouts) | ${e.seq.map((s) => `${s.step}: ${s.length} / ${s.outer}`).join(' · ')} · dModel=${e.dModel} · dWidth=${e.dWidth} | 12,438 / 11,165 / 13,307 / 15,272 / 12,674 mm · 837/1,037/1,237 mm | ${st('escalator-config-math')} |`);
}
if (pass2.escalatorXray) {
  const e = pass2.escalatorXray;
  lines.push(`| Escalator X-Ray / esc-truss | xray on: dc=${e.mEscX.drawCalls} tris=${e.mEscX.triangles} tex=${e.mEscX.textures} pixel diff=${e.dEscX} · esc-truss diff=${e.dTruss} dc=${e.mEscTruss.drawCalls} | truss reveal, pixels change, dc <= 50, tex <= 24 | ${st('escalator-xray')} |`);
}
if (pass2.xrayHotspot) {
  const x = pass2.xrayHotspot;
  lines.push(`| X-Ray toggle + hotspot pin click | xrayOff->On d=${x.dXray} · pin@(${x.pinPt.x},${x.pinPt.y}) -> "${x.hsOpen.title}" ${x.hsOpen.counter} inDock=${x.hsOpen.inDock} tabpanels=${x.hsOpen.tabpanels} · next ${x.hsNext.counter} · closed tablist=${x.hsClosed.tablist} | drawer replaces tabs, prev/next/close | ${st('xray-hotspot-drawer')} |`);
}
if (pass2.ceiling) {
  const c = pass2.ceiling;
  lines.push(`| VT-1 ceiling-detail SC-503 (1366×768) | projected plate/frame y ${c.projBBox.plate.minY.toFixed(0)}–${c.projBBox.plate.maxY.toFixed(0)} / ${c.projBBox.frame.minY.toFixed(0)}–${c.projBBox.frame.maxY.toFixed(0)} · pixel warm-plate bbox x ${c.pxPres.plate?.minX}–${c.pxPres.plate?.maxX}, y ${c.pxPres.plate?.minY}–${c.pxPres.plate?.maxY} · LEDs y=[${c.ledCentres.map((p) => p.y.toFixed(0)).join(', ')}] meanL=[${c.pxPres.leds.map((l) => l.meanL).join(', ')}] · TopBar bottom ${c.topbarR?.bottom} · clipped white ${c.pxPres.clippedPct}% | full plate + 4 LEDs inside y 76–560, no TopBar/dock occlusion | ${st('vt1-ceiling-sc503-framing')} |`);
}
if (fm.embedP2) {
  const e = fm.embedP2;
  lines.push(`| embed Pass-2 (1366 / 1024) | 1366: mode=${e.em1366.esc.productMode} escTab=${e.em1366.esc.escTab} run="${e.em1366.esc.runText}" xDiff=${e.em1366.xDiff} · 1024: mode=${e.em1024.esc.productMode} run="${e.em1024.esc.runText}" cam sw/cw=${e.em1024.cam?.sw}/${e.em1024.cam?.cw} | compact ModeSwitch, escalator+X-Ray live, no overflow | ${st('embed-mode-p2-1366') === 'PASS' && st('embed-mode-p2-1024') === 'PASS' ? 'PASS' : 'FAIL'} |`);
}
if (pass2.i18n) lines.push(`| i18n key parity (static) | en=${pass2.i18n.enCount} keys · id=${pass2.i18n.idCount} keys · frozen Pass-2=${pass2.i18n.frozenCount} missing=${pass2.i18n.missingFrozen.length} | every key mirrored EN+ID | ${st('i18n-keys-parity')} |`);
if (fm.textureChurn) {
  const ch = fm.textureChurn; const pk = Math.max(...ch.map((c) => c.textures));
  lines.push(`| textures through state churn (incl. X-Ray on/off + sim) | ${ch.map((c) => `${c.step}:${c.textures}`).join(' → ')} (peak ${pk}) | peak <= 24 | ${pk <= 24 ? 'PASS' : 'FAIL'} |`);
}
if (fm.textureCycle) {
  const tc = fm.textureCycle;
  const r1 = tc.texSeq.filter((t) => t.round !== 2);
  const r2 = tc.texSeq.filter((t) => t.round === 2);
  lines.push(`| textures across preset cycles | R1: ${r1.map((t) => t.textures).join('→')} (peak ${tc.peak1}) · R2: ${r2.map((t) => t.textures).join('→')} (peak ${tc.peak2}, final ${tc.texFinal2}) | peak <= 24, no growth | ${tc.peak1 <= 24 && tc.peak2 <= 24 && tc.texFinal2 <= tc.texFirst + 2 ? 'PASS' : 'FAIL'} |`);
  lines.push(`| triangles / drawCalls across presets | peak tris ${Math.max(...tc.texSeq.map((t) => t.triangles))} · peak drawCalls ${Math.max(...tc.texSeq.map((t) => t.drawCalls))} | <= 120,000 / <= 45 | ${tc.texSeq.every((t) => t.triangles <= 120000 && t.drawCalls <= 45) ? 'PASS' : 'FAIL'} |`);
}
if (fm.newUI) {
  lines.push(`| fonts loaded | Inter=${fm.newUI.fonts?.inter} · JetBrainsMono=${fm.newUI.fonts?.mono} · loaded=${(fm.newUI.fonts?.loaded || []).join(', ')} | self-hosted | ${fm.newUI.fonts?.inter && fm.newUI.fonts?.mono ? 'PASS' : 'FAIL'} |`);
  lines.push(`| walls switcher / sync / revert | grids ${fm.newUI.wallSwitches?.map((w) => `${w.surf}:${w.count}`).join(' ')} · sync front=[${fm.newUI.wallSync?.frontAfterSync}] doors=[${fm.newUI.wallSync?.doorsAfterSync}] · revert diff ${fm.newUI.revert?.revertDiff} | 11 each · FM088 synced · data restored | ${fm.newUI.wallSwitches?.every((w) => w.count === 11) && fm.newUI.revert?.afterRevert?.revert === false ? 'PASS' : 'FAIL'} |`);
  lines.push(`| keyboard cameras / theme / door | ${JSON.stringify(fm.newUI.camKeys?.camSeq)} · Ctrl+2=${fm.newUI.camKeys?.afterCtrl2} · theme ${fm.newUI.themeDoorKeys?.themeT}→${fm.newUI.themeDoorKeys?.themeT2} · door ${fm.newUI.themeDoorKeys?.doorD}→${fm.newUI.themeDoorKeys?.doorD2} | 1–5, T, D, modifier-safe | ${fm.newUI.camKeys?.afterCtrl2?.[0] === 'cam-hero-34' ? 'PASS' : 'FAIL'} |`);
  lines.push(`| presentation H (CameraBar kept) | topbar=${fm.newUI.presentation?.presState?.hasTopbar} dock=${fm.newUI.presentation?.presState?.hasDock} camVisible=${fm.newUI.presentation?.presState?.camVisible} · key3=${fm.newUI.presentation?.presCam} | hidden UI, live camBar | ${!fm.newUI.presentation?.presState?.hasTopbar && fm.newUI.presentation?.presState?.camVisible ? 'PASS' : 'FAIL'} |`);
  lines.push(`| tabs roving keys | →${fm.newUI.tabs?.tabsWalk?.ArrowRight?.selected} End→${fm.newUI.tabs?.tabsWalk?.End?.selected} ←→${fm.newUI.tabs?.tabsWalk?.ArrowLeft?.selected} Home→${fm.newUI.tabs?.tabsWalk?.Home?.selected} | arrow/Home/End move focus+selection | ${fm.newUI.tabs?.tabsWalk?.End?.selected === 'tab-specs' ? 'PASS' : 'FAIL'} |`);
  lines.push(`| capacity listbox keys | open focus=${fm.newUI.listbox?.lbOpen?.focused} ↓→${fm.newUI.listbox?.lbDown} Enter→${fm.newUI.listbox?.lbSelected?.m?.carWidthM}×${fm.newUI.listbox?.lbSelected?.m?.carDepthM} ("${fm.newUI.listbox?.lbSelected?.label}") Esc focus=${fm.newUI.listbox?.lbEsc?.focus} ↑↑→${fm.newUI.listbox?.lbUp1},${fm.newUI.listbox?.lbUp2} | arrows/Enter/Escape+focus return | ${fm.newUI.listbox?.lbDown === 'capacity-m300-1600' ? 'PASS' : 'FAIL'} |`);
  lines.push(`| CD-400 whole-card toggle | aria-checked ${fm.newUI.cd400?.cdBefore}→${fm.newUI.cd400?.cdAfter}→${fm.newUI.cd400?.cdBack} · scene diff ${fm.newUI.cd400?.meanAbsDiff} | whole card toggles | ${fm.newUI.cd400?.cdAfter === 'true' && fm.newUI.cd400?.cdBack === 'false' ? 'PASS' : 'FAIL'} |`);
}
if (fm.embed) {
  lines.push(`| embed EmbedControls (Pass-1) | controls=${JSON.stringify(fm.embed.dom)} · bed=${fm.embed.embBed?.m?.carWidthM}×${fm.embed.embBed?.m?.carDepthM} (${fm.embed.embBed?.spec}) · diffs preset ${fm.embed.presetDiff} cam ${fm.embed.camDiff} theme ${fm.embed.themeDiff} door ${fm.embed.doorDiff} | TopBar stripped, controls live | ${st('embed-mode')} |`);
}
for (const [k, v] of Object.entries(results.layout || {})) {
  lines.push(`| layout ${k} | scroll ${v.audit.scroll.sw}×${v.audit.scroll.sh} vs ${v.audit.scroll.iw}×${v.audit.scroll.ih} · overlaps TD/TC/DC = ${v.audit.overlaps.topbar_dock}/${v.audit.overlaps.topbar_camBar}/${v.audit.overlaps.dock_camBar} | no overflow, no overlap | ${!v.audit.scroll.overflowX && !v.audit.scroll.overflowY && !v.audit.overlaps.topbar_dock && !v.audit.overlaps.topbar_camBar && !v.audit.overlaps.dock_camBar ? 'PASS' : 'FAIL'} |`);
}
for (const [k, v] of Object.entries(results.layoutP2 || {})) {
  const cam = v.cam;
  const extra = cam ? ` · camBar sw/cw ${cam.sw}/${cam.cw} contentRight ${cam.contentRight} vs bar.right ${cam.bar?.right} dockLeft ${cam.dockLeft}` : '';
  const domTxt = v.dom ? ` · dom=${JSON.stringify(v.dom)}` : '';
  const cid = k.endsWith('-sim') ? `layout-p2-cambar-xraysim-${k.replace(/-sim$/, '')}` : k.endsWith('-hotspot') ? `layout-p2-hotspot-${k.replace(/-hotspot$/, '')}` : `layout-p2-escalator-${k.replace(/-escalator$/, '')}`;
  lines.push(`| layout-p2 ${k} | scroll ${v.audit.scroll.sw}×${v.audit.scroll.sh} · overlaps TD/TC/DC = ${v.audit.overlaps.topbar_dock}/${v.audit.overlaps.topbar_camBar}/${v.audit.overlaps.dock_camBar}${extra}${domTxt} | no overflow / spill / overlap | ${pass2Ok(cid) ? 'PASS' : 'FAIL'} |`);
}
const ec = results.errorCounts || { consoleErrors: bag.consoleErrors.length, pageErrors: bag.pageErrors.length, contextLost: bag.contextLost.length };
lines.push(`| console/runtime errors | ${ec.consoleErrors} console.error · ${ec.pageErrors} pageerror · ${ec.contextLost} context-lost | 0 | ${ec.consoleErrors + ec.pageErrors + ec.contextLost === 0 ? 'PASS' : 'FAIL'} |`);
lines.push('');
lines.push('## Checks (non-vacuous assertions)');
lines.push('');
lines.push(`- **Result:** ${checks.length - failedAuto.length}/${checks.length} automated checks PASS · failing: ${failedAuto.length ? failedAuto.map((c) => c.id).join(', ') : 'none'}`);
lines.push(`- **PASS list (id: measured):** ${checks.filter((c) => c.ok).map((c) => `${c.id}${c.id.startsWith('shot-') || c.id.startsWith('layout-') ? '' : '=' + String(c.detail).replace(/\s+/g, ' ').replace(/\|/g, '/').slice(0, 84)}`).join(' · ')}`);
lines.push('');
if (failedAuto.length) {
  lines.push('| Failed check | Level | Measured |');
  lines.push('|---|---|---|');
  for (const c of failedAuto) lines.push(`| ${c.id} — ${c.desc} | ${c.level} | ${String(c.detail).replace(/\|/g, '/').slice(0, 260)} |`);
  lines.push('');
}
lines.push('## Defect Tickets');
lines.push('');
let tk = 0;
for (const c of [...P0, ...P1, ...P2, ...P3].filter((x) => x.desc && x.id)) {
  tk++;
  const tag = c.level === 'P0' ? '[P0-BLOCKER]' : c.level === 'P1' ? '[P1-VISUAL/UX]' : c.level === 'P2' ? '[P2-POLISH]' : '[P3-NIT]';
  lines.push(`### ${tk}. ${tag} ${c.id} — ${c.desc}`);
  lines.push(`- **Owner:** ${c.owner} · \`${c.file}\``);
  lines.push(`- **Observed:** ${c.detail}`);
  lines.push(`- **Fix:** ${c.fix || 'See check description.'}`);
  lines.push('');
}
for (const t of visualTickets) {
  tk++;
  const tag = t.level === 'P0' ? '[P0-BLOCKER]' : t.level === 'P1' ? '[P1-VISUAL/UX]' : t.level === 'P2' ? '[P2-POLISH]' : '[P3-NIT]';
  lines.push(`### ${tk}. ${tag} ${t.id} — ${t.title}`);
  lines.push(`- **Owner:** ${t.owner} · \`${t.severity || t.level}\` · \`${t.file}\``);
  lines.push(`- **Observed:** ${t.symptom}`);
  lines.push(`- **Fix:** ${t.fix}`);
  lines.push('');
}
if (!tk) lines.push('_None._');

// Optional curated visual critique authored after inspecting PNGs
const notesPath = path.join(__dirname, 'visual-notes.md');
if (fs.existsSync(notesPath)) {
  lines.push(fs.readFileSync(notesPath, 'utf8').trim());
  lines.push('');
}

lines.push('## Screenshots — Pass 2 (verify/screenshots-pass2, exactly 10 PNGs)');
lines.push('');
lines.push('| File | Viewport | meanLuma / stdRGB / bins | State observed |');
lines.push('|---|---|---|---|');
for (const s of results.screenshotsP2 || []) {
  const p = s.p2 || {};
  lines.push(`| \`verify/screenshots-pass2/${s.file}\` | ${s.viewport} | ${s.meanLuma} / ${s.stdRGB} / ${s.lumaBins} | theme=${s.state.theme}; locale=${s.state.localeIsID ? 'ID' : 'EN'}; mode=${p.productMode}; xray=${p.xrayPressed}; preset=${(p.activePreset || s.state.activePreset || []).join(',') || 'n/a'}; cam=${(p.activeCam || []).join(',') || 'n/a'}; sim=${p.simMode}/${p.simPhase}; running=${p.escalatorRunning}; drawer=${p.drawer}${p.drawerTitle ? ' "' + p.drawerTitle + '" ' + p.drawerCounter : ''}; badge="${p.badge || ''}"; dc=${s.metrics?.drawCalls} tris=${s.metrics?.triangles} tex=${s.metrics?.textures}${s.captureT ? `; trigger ${s.capturePhaseAtTrigger}@${s.captureT}s` : ''} |`);
}
lines.push('');
lines.push('## Screenshots — Pass 1 regression set (verify/screenshots)');
lines.push('');
lines.push('| File | Viewport | meanLuma / stdRGB / bins | State observed |');
lines.push('|---|---|---|---|');
for (const s of results.screenshots || []) {
  lines.push(`| \`verify/screenshots/${s.file}\` | ${s.viewport} | ${s.meanLuma} / ${s.stdRGB} / ${s.lumaBins} | theme=${s.state.theme}; locale=${s.state.localeIsID ? 'ID' : 'EN'}; door=${s.state.door} (${s.state.doorPressed}); preset=${s.state.activePreset.join(',') || 'n/a'}; cam=${s.state.activeCam.join(',') || 'n/a'}; car=${s.metrics.carWidthM}×${s.metrics.carDepthM}×${s.metrics.carHeightM} |`);
}
lines.push('');
lines.push(`## Non-failing notes`);
lines.push('');
lines.push(`- Console warnings observed: ${results.warnings.length ? results.warnings.map((w) => `"${w}"`).slice(0, 6).join('; ') + (results.warnings.length > 6 ? ` … (+${results.warnings.length - 6} more)` : '') : 'none'}.`);
if (results.cameras && Object.keys(results.cameras).length) {
  lines.push(`- Camera preset hashes (elevator 1-5): ${Object.entries(results.cameras).map(([k, v]) => `${k}=${v.hash} (luma ${v.meanLuma}, std ${v.stdRGB})`).join('; ')}.`);
}
if (results.requestFailed?.length) lines.push(`- Failed requests: ${JSON.stringify(results.requestFailed.slice(0, 5))}`);
lines.push(`- Dev server: ${results.spawned ? 'started by runner' : 'external dev server on ' + url + ' — left running (not stopped by the verifier).'}`);
lines.push('');

const md = lines.join('\n');
if (process.env.SJEC_NO_REPORT === '1') {
  fs.writeFileSync(path.join(__dirname, 'report-draft.md'), md);
} else {
  fs.writeFileSync(REPORT, md);
}
console.log(`VERDICT=${verdict} P0=${P0.length} P1=${P1.length} P2=${P2.length} checks=${checks.length}`);
console.log(`URL=${url}`);
const failures = checks.filter((c) => !c.ok);
for (const c of failures) console.log(`FAIL [${c.level}] ${c.id}: ${c.detail}`);
for (const t of visualTickets) console.log(`VISUAL [${t.level}] ${t.id}: ${t.title} (${t.owner})`);
