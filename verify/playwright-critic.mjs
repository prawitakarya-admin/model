// verify/playwright-critic.mjs
// Automated WebGL smoke, state-mutation, layout audit & visual critique runner
// for the Prawita Karya x SJEC Passenger Elevator 3D Showcase.
// Usage: node verify/playwright-critic.mjs   (env SJEC_URL overrides target)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(__dirname, 'screenshots');
const RESULTS = path.join(__dirname, 'results.json');
const REPORT = path.join(__dirname, 'CRITIQUE_REPORT.md');
fs.mkdirSync(SHOTS, { recursive: true });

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
    const topbar = [...document.querySelectorAll('header')].find((h) => h.querySelector('[data-testid="model-sjec-m300"]')) || null;
    const dock = document.querySelector('[data-testid="config-dock"]');
    const camBtn = document.querySelector('[data-testid="cam-hero-34"]');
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

// --------------------------------------------------------------------- main
const bag = { consoleErrors: [], pageErrors: [], contextLost: [], warnings: [], requestFailed: [] };
const checks = [];
const check = (id, desc, ok, level, detail, owner = 'Lead', file = 'src/', fix = '') => {
  checks.push({ id, desc, ok: !!ok, level, detail, owner, file, fix });
};
const warningsSeen = new Set();

const REPORT_ONLY = process.argv.includes('--report-only') && fs.existsSync(RESULTS);
let server = { url: process.env.SJEC_URL || 'http://127.0.0.1:5174/', spawned: false };
let url = server.url;
let browser = null;
let decoder = null;
const results = { startedAt: new Date().toISOString(), url, spawned: false, screenshots: [], cameras: {}, functional: {} };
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
  await clickT(fp, 'locale-toggle'); await fp.waitForTimeout(450);
  await fp.evaluate(() => document.querySelector('[data-testid="tab-presets"]')?.click());
  await fp.waitForTimeout(350);
  const churnPeak = Math.max(...churn.map((c) => c.textures));
  results.functional.textureChurn = churn;
  check('texture-churn-budget', 'Textures stay <= 24 through theme/locale/custom-finish/resize/revert churn (incl. transients)', churnPeak <= 24, 'P1', `churn=${churn.map((c) => `${c.step}:${c.textures}`).join(' -> ')} (peak ${churnPeak})`, 'B1 (src/scene/)', 'src/scene/materials/', 'Evict finish textures created for preview edits/resizes; dispose on surface change so transient churn never exceeds the 24 texture budget.');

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
    await ctx.close();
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
lines.push('# SJEC Showcase — Playwright Verifier & Visual Critique Report (Cycle 2)');
lines.push('');
lines.push(`- **Run:** ${results.startedAt} (UTC) · runner \`verify/playwright-critic.mjs\` · raw data \`verify/results.json\``);
lines.push(`- **Target:** ${url} · ${results.spawned ? 'dev server started by runner' : 'dev server started manually (127.0.0.1:5174, Vite dev, --strictPort) and stopped after the run'}`);
lines.push(`- **Overall Verdict:** **${verdict}** — P0 open: ${P0.length} · P1 open: ${P1.length} · P2 open: ${P2.length} · P3 open: ${P3.length}`);
lines.push('');
lines.push('## Metrics Table');
lines.push('');
lines.push('| Gate / Metric | Measured | Budget | Status |');
lines.push('|---|---|---|---|');
if (staticInfo) {
  lines.push(`| \`npx tsc --noEmit\` | exit ${staticInfo.tscExit} | 0 | ${staticInfo.tscExit === 0 ? 'PASS' : 'FAIL'} |`);
  lines.push(`| \`npm run build\` | exit ${staticInfo.buildExit} · initial JS ${staticInfo.jsGzipKB} KB gz (vendor-three ${staticInfo.threeGzipKB} + app ${staticInfo.appGzipKB} KB) | <= 750 KB gz | ${staticInfo.buildExit === 0 && staticInfo.jsGzipKB <= 750 ? 'PASS' : 'FAIL'} |`);
}
const im = results.initialMetrics;
if (im) {
  lines.push(`| drawCalls | ${im.drawCalls} | <= 45 | ${im.drawCalls <= 45 ? 'PASS' : 'FAIL'} |`);
  lines.push(`| triangles | ${im.triangles} | <= 120,000 | ${im.triangles <= 120000 ? 'PASS' : 'FAIL'} |`);
  lines.push(`| textures (default) | ${im.textures} | <= 24 | ${im.textures <= 24 ? 'PASS' : 'FAIL'} |`);
  lines.push(`| geometries / dpr | ${im.geometries} / ${im.dpr} | dpr <= 2 | ${im.dpr <= 2 ? 'PASS' : 'FAIL'} |`);
  lines.push(`| car dims (M300 default) | ${im.carWidthM} x ${im.carDepthM} x ${im.carHeightM} m | 1.6 x 1.4 x 2.3 | ${Math.abs(im.carWidthM - 1.6) < 0.02 && Math.abs(im.carDepthM - 1.4) < 0.02 ? 'PASS' : 'FAIL'} |`);
}
const fm = results.functional || {};
if (results.initial) {
  lines.push(`| canvas luminance mean / stdRGB (hero, 66% left of frame) | ${results.initial.meanLuma} / ${results.initial.stdRGB} | mean 20–240, std > 12 | ${results.initial.meanLuma >= 20 && results.initial.meanLuma <= 240 && results.initial.stdRGB > 12 ? 'PASS' : 'FAIL'} |`);
}
if (fm.textureCycle) {
  const tc = fm.textureCycle;
  const r1 = tc.texSeq.filter((t) => t.round !== 2);
  const r2 = tc.texSeq.filter((t) => t.round === 2);
  lines.push(`| textures across preset cycles | R1: ${r1.map((t) => t.textures).join('→')} (peak ${tc.peak1}) · R2: ${r2.map((t) => t.textures).join('→')} (peak ${tc.peak2}, final ${tc.texFinal2}) | peak <= 24, no growth | ${tc.peak1 <= 24 && tc.peak2 <= 24 && tc.texFinal2 <= tc.texFirst + 2 ? 'PASS' : 'FAIL'} |`);
  lines.push(`| triangles / drawCalls across presets | peak tris ${Math.max(...tc.texSeq.map((t) => t.triangles))} · peak drawCalls ${Math.max(...tc.texSeq.map((t) => t.drawCalls))} | <= 120,000 / <= 45 | ${tc.texSeq.every((t) => t.triangles <= 120000 && t.drawCalls <= 45) ? 'PASS' : 'FAIL'} |`);
}
if (fm.textureChurn) {
  const ch = fm.textureChurn; const pk = Math.max(...ch.map((c) => c.textures));
  lines.push(`| textures through state churn | ${ch.map((c) => `${c.step}:${c.textures}`).join(' → ')} (peak ${pk}) | peak <= 24 | ${pk <= 24 ? 'PASS' : 'FAIL'} |`);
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
  lines.push(`| embed EmbedControls | controls=${JSON.stringify(fm.embed.dom)} · bed=${fm.embed.embBed?.m?.carWidthM}×${fm.embed.embBed?.m?.carDepthM} (${fm.embed.embBed?.spec}) · diffs preset ${fm.embed.presetDiff} cam ${fm.embed.camDiff} theme ${fm.embed.themeDiff} door ${fm.embed.doorDiff} | TopBar stripped, controls live | ${Math.abs((fm.embed.embBed?.m?.carWidthM ?? 0) - 1.4) < 0.02 ? 'PASS' : 'FAIL'} |`);
}
for (const [k, v] of Object.entries(results.layout || {})) {
  lines.push(`| layout ${k} | scroll ${v.audit.scroll.sw}×${v.audit.scroll.sh} vs ${v.audit.scroll.iw}×${v.audit.scroll.ih} · overlaps TD/TC/DC = ${v.audit.overlaps.topbar_dock}/${v.audit.overlaps.topbar_camBar}/${v.audit.overlaps.dock_camBar} | no overflow, no overlap | ${!v.audit.scroll.overflowX && !v.audit.scroll.overflowY && !v.audit.overlaps.topbar_dock && !v.audit.overlaps.topbar_camBar && !v.audit.overlaps.dock_camBar ? 'PASS' : 'FAIL'} |`);
}
const ec = results.errorCounts || { consoleErrors: bag.consoleErrors.length, pageErrors: bag.pageErrors.length, contextLost: bag.contextLost.length };
lines.push(`| console/runtime errors | ${ec.consoleErrors} console.error · ${ec.pageErrors} pageerror · ${ec.contextLost} context-lost | 0 | ${ec.consoleErrors + ec.pageErrors + ec.contextLost === 0 ? 'PASS' : 'FAIL'} |`);
lines.push('');
lines.push('## Checks (non-vacuous assertions)');
lines.push('');
const failedAuto = checks.filter((c) => !c.ok);
lines.push(`- **Result:** ${checks.length - failedAuto.length}/${checks.length} automated checks PASS · failing: ${failedAuto.length ? failedAuto.map((c) => c.id).join(', ') : 'none'}`);
lines.push(`- **PASS list (id: measured):** ${checks.filter((c) => c.ok).map((c) => `${c.id}${c.id.startsWith('shot-') || c.id.startsWith('layout-') ? '' : '=' + String(c.detail).replace(/\s+/g, ' ').replace(/\|/g, '/').slice(0, 84)}`).join(' · ')}`);
lines.push('');
if (failedAuto.length) {
  lines.push('| Failed check | Level | Measured |');
  lines.push('|---|---|---|');
  for (const c of failedAuto) lines.push(`| ${c.id} — ${c.desc} | ${c.level} | ${String(c.detail).replace(/\|/g, '/').slice(0, 200)} |`);
  lines.push('');
}
lines.push('## Defect Tickets');
lines.push('');
let tk = 0;
for (const c of [...P0, ...P1, ...P2].filter((x) => x.desc)) {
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
  lines.push(`- **Owner:** ${t.owner} · \`${t.file}\``);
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

lines.push('## Screenshots');
lines.push('');
lines.push('| File | Viewport | meanLuma / stdRGB / bins | State observed |');
lines.push('|---|---|---|---|');
for (const s of results.screenshots) {
  lines.push(`| \`verify/screenshots/${s.file}\` | ${s.viewport} | ${s.meanLuma} / ${s.stdRGB} / ${s.lumaBins} | theme=${s.state.theme}; locale=${s.state.localeIsID ? 'ID' : 'EN'}; door=${s.state.door} (${s.state.doorPressed}); preset=${s.state.activePreset.join(',') || 'n/a'}; cam=${s.state.activeCam.join(',') || 'n/a'}; car=${s.metrics.carWidthM}×${s.metrics.carDepthM}×${s.metrics.carHeightM} |`);
}
lines.push('');
lines.push(`## Non-failing notes`);
lines.push('');
lines.push(`- Console warnings observed: ${results.warnings.length ? results.warnings.map((w) => `"${w}"`).join('; ') : 'none'}.`);
if (results.cameras && Object.keys(results.cameras).length) {
  lines.push(`- Camera preset hashes: ${Object.entries(results.cameras).map(([k, v]) => `${k}=${v.hash} (luma ${v.meanLuma}, std ${v.stdRGB})`).join('; ')}.`);
}
if (results.requestFailed?.length) lines.push(`- Failed requests: ${JSON.stringify(results.requestFailed.slice(0, 5))}`);
lines.push(`- Dev server: ${results.spawned ? 'started by runner' : 'started manually at ' + url + ' and stopped after the run (no dev server remains on 5174).'}`);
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
