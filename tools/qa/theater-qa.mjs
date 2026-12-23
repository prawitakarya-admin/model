// Task 4 — adversarial Playwright verification for `/` and `/showroom`.
// Usage (repo root, with `npx vite preview --port 4173` running): node tools/qa/theater-qa.mjs [baseUrl]
// Env: CHROMIUM_PATH (optional). Writes docs/previews/theater-01..10.png and docs/previews/qa-report.json.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const base = process.argv[2] ?? 'http://127.0.0.1:4173';
const outDir = 'docs/previews';
mkdirSync(outDir, { recursive: true });
const report = { gates: {}, metrics: {}, errors: [], startedAt: new Date().toISOString() };
const fail = (k, v) => { report.gates[k] = { pass: false, ...v }; };
const pass = (k, v) => { report.gates[k] = { pass: true, ...v }; };

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
});
async function open(url, w = 1440, h = 900) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(`console.error: ${m.text()}`); });
  await page.addInitScript(() => {
    window.__ctxLost = 0;
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (...a) {
      const ctx = orig.apply(this, a);
      if (ctx && /webgl/i.test(String(a[0])) && !this.__lossHooked) { this.__lossHooked = true; this.addEventListener('webglcontextlost', () => window.__ctxLost++); }
      return ctx;
    };
  });
  await page.goto(`${base}${url}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  page.errs = errs;
  return page;
}
const debug = (page) => page.waitForFunction(() => window.__SJEC_DEBUG__, null, { timeout: 120000 });
const shot = (page, n, opts = {}) => page.screenshot({ path: `${outDir}/theater-${String(n).padStart(2, '0')}.png`, timeout: 180000, ...opts });
const settle = async (page, ms = 2500) => { await page.evaluate(() => window.__SJEC_DEBUG__?.advance?.(1.5)); await page.waitForTimeout(ms); };
const collect = (page, where) => { for (const e of page.errs) report.errors.push(`${where}: ${e}`); };

// ── landing ──
{
  const p = await open('/');
  await p.waitForSelector('.lp-hero h1');
  await p.waitForTimeout(1500);
  const canvases = await p.evaluate(() => document.querySelectorAll('canvas').length);
  (canvases === 0 ? pass : fail)('landingZeroWebGL', { canvases });
  await shot(p, 1);
  // 02: worlds grid + custom process, clipped from the full page
  const box = await p.evaluate(() => { const a = document.querySelector('#worlds').getBoundingClientRect(), b = document.querySelector('#craft').getBoundingClientRect(); return { y: a.top + scrollY, h: b.bottom - a.top }; });
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(800); await p.evaluate(() => window.scrollTo(0, 0));
  await shot(p, 2, { fullPage: true, clip: { x: 0, y: box.y, width: 1440, height: box.h } });
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(1200);
  await shot(p, 3);
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  report.metrics.landingHorizontalOverflowPx = ov;
  collect(p, '/'); await p.close();
  const m = await open('/', 390, 844);
  await m.waitForSelector('.lp-hero h1'); await m.waitForTimeout(1500);
  await shot(m, 4);
  const ovm = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  (ovm <= 0 ? pass : fail)('mobileNoHorizontalScroll', { overflowPx: ovm });
  collect(m, '/ mobile'); await m.close();
}

// ── deep-link bypass ──
{
  const p = await open('/?world=hospital');
  await debug(p);
  const r = await p.evaluate(() => ({ path: location.pathname, world: new URLSearchParams(location.search).get('world'), landing: !!document.querySelector('.lp') }));
  const k = await open('/?kiosk=1');
  await debug(k);
  await k.waitForTimeout(3000);
  const rk = await k.evaluate(() => ({ path: location.pathname, hud: !!document.querySelector('.hud') }));
  const ok = r.path === '/showroom' && r.world === 'hospital' && !r.landing && rk.path === '/showroom' && !rk.hud;
  (ok ? pass : fail)('deepLinkBypass', { hospital: r, kiosk: rk });
  collect(p, 'deeplink'); collect(k, 'kiosk'); await p.close(); await k.close();
}

// ── showroom: office lobby, budgets, 8-azimuth orbit gate, WASD wall ram ──
{
  const p = await open('/showroom?world=office');
  await debug(p);
  await p.waitForFunction(() => window.__SJEC_DEBUG__.actorCount() >= 5, null, { timeout: 120000 }).catch(() => {});
  await settle(p, 5000);
  const m = await p.evaluate(() => window.__SJEC_DEBUG__.getMetrics());
  report.metrics.office = m;
  await shot(p, 5);
  const az = [];
  for (let i = 0; i < 8; i++) {
    await p.evaluate((a) => window.__SJEC_DEBUG__.setOrbitAzimuth(a), (i * Math.PI) / 4);
    await p.waitForTimeout(1500);
    az.push(await p.evaluate(() => window.__SJEC_DEBUG__.getCameraState()));
  }
  const azOk = az.every((s) => s.insideRoomBounds && !s.wallOccluded);
  (azOk ? pass : fail)('orbit8AzimuthOffice', { states: az });
  await p.evaluate(() => window.__SJEC_DEBUG__.setOrbitAzimuth(Math.PI * 1.25));
  await p.waitForTimeout(1500);
  await shot(p, 7);
  // walk straight into the west wall, then strafe into the corner for 3 s
  await p.evaluate(() => { window.__SJEC_DEBUG__.setCameraMode('walk'); });
  await p.waitForTimeout(800);
  await p.evaluate(() => window.__SJEC_DEBUG__.setWalk(-6.2, 5.0, Math.PI / 2));
  await p.keyboard.down('KeyW'); await p.keyboard.down('KeyA');
  await p.waitForTimeout(3000);
  await p.keyboard.up('KeyW'); await p.keyboard.up('KeyA');
  const ram = await p.evaluate(() => window.__SJEC_DEBUG__.getCameraState());
  (ram.insideRoomBounds ? pass : fail)('wasdWallRam', { state: ram });
  // walk into the open car and face the COP
  await p.evaluate(() => window.__SJEC_DEBUG__.faceCop());
  await settle(p, 2000);
  const inCar = await p.evaluate(() => window.__SJEC_DEBUG__.getCameraState());
  report.metrics.walkIntoCar = inCar;
  await shot(p, 6);
  report.metrics.officeAfterWalk = await p.evaluate(() => window.__SJEC_DEBUG__.getMetrics());
  report.metrics.ctxLostOffice = await p.evaluate(() => window.__ctxLost);
  collect(p, 'office'); await p.close();
}

// ── hospital stretcher + MRA X-ray ──
{
  const p = await open('/showroom?world=hospital');
  await debug(p);
  await p.waitForFunction(() => window.__SJEC_DEBUG__.actorCount() >= 5, null, { timeout: 120000 }).catch(() => {});
  await p.evaluate(() => { const d = window.__SJEC_DEBUG__; d.set({ machine: 'MRA', xray: true }); d.setFocus('xray'); });
  await settle(p, 6000);
  report.metrics.hospitalXray = await p.evaluate(() => window.__SJEC_DEBUG__.getMetrics());
  await shot(p, 8);
  collect(p, 'hospital'); await p.close();
}

// ── mall escalator comb + newel, 8-azimuth gate for the escalator world ──
{
  const p = await open('/showroom?world=mall');
  await debug(p);
  await settle(p, 4000);
  const az = [];
  for (let i = 0; i < 8; i++) {
    await p.evaluate((a) => window.__SJEC_DEBUG__.setOrbitAzimuth(a), (i * Math.PI) / 4);
    await p.waitForTimeout(1500);
    az.push(await p.evaluate(() => window.__SJEC_DEBUG__.getCameraState()));
  }
  ((az.every((s) => s.insideRoomBounds && !s.wallOccluded)) ? pass : fail)('orbit8AzimuthEscalator', { states: az });
  await p.evaluate(() => window.__SJEC_DEBUG__.setFocus('comb'));
  await settle(p, 4000);
  report.metrics.mall = await p.evaluate(() => window.__SJEC_DEBUG__.getMetrics());
  await shot(p, 9);
  collect(p, 'mall'); await p.close();
}

// ── Indonesian mode + custom-process modal ──
{
  const p = await open('/showroom?world=hotel&lang=id');
  await debug(p);
  await settle(p, 3000);
  await p.click('text=Cara rekayasa khusus');
  await p.waitForTimeout(1200);
  await shot(p, 10);
  collect(p, 'id-modal'); await p.close();
}

// ── per-world budgets ──
for (const w of ['hotel', 'transit', 'cargo']) {
  const p = await open(`/showroom?world=${w}`);
  await debug(p);
  await p.waitForFunction(() => window.__SJEC_DEBUG__.actorCount() >= 5, null, { timeout: 120000 }).catch(() => {});
  await settle(p, 3000);
  report.metrics[w] = await p.evaluate(() => window.__SJEC_DEBUG__.getMetrics());
  collect(p, w); await p.close();
}

const budgets = Object.entries(report.metrics).filter(([, m]) => m && typeof m.drawCalls === 'number');
const overBudget = budgets.filter(([, m]) => m.drawCalls > 65 || m.textures > 24).map(([k, m]) => ({ k, drawCalls: m.drawCalls, textures: m.textures }));
(overBudget.length ? fail : pass)('budgets', { max: { drawCalls: Math.max(...budgets.map(([, m]) => m.drawCalls)), textures: Math.max(...budgets.map(([, m]) => m.textures)) }, overBudget });
(report.errors.length ? fail : pass)('zeroConsoleAndPageErrors', { count: report.errors.length });
report.finishedAt = new Date().toISOString();
report.allGreen = Object.values(report.gates).every((g) => g.pass);
writeFileSync(`${outDir}/qa-report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(Object.fromEntries(Object.entries(report.gates).map(([k, v]) => [k, v.pass])), null, 0), 'errors:', report.errors.slice(0, 5));
await browser.close();
process.exit(report.allGreen ? 0 : 1);
