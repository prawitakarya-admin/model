// Pass 2.5 tiny smoke gate: boot, Office Tower, Engineer Mode, X-Ray + Escalator, 0 errors.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 4173;
const URL = `http://127.0.0.1:${PORT}/`;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT)], {
  cwd: process.cwd(), stdio: 'ignore',
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let browser;
try {
  // wait for preview server
  let up = false;
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(URL); if (r.ok) { up = true; break; } } catch {}
    await sleep(250);
  }
  if (!up) throw new Error('preview server failed to start');
  const exeCandidates = [
    process.env.CHROME_PATH,
    path.join(process.env.HOME || '', '.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell'),
    path.join(process.env.HOME || '', '.cache/ms-playwright/chromium-1259/chrome-linux64/chrome'),
  ].filter(Boolean);
  const executablePath = exeCandidates.find((p) => fs.existsSync(p));
  browser = await chromium.launch({ headless: true, executablePath, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  const warnings = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); if (m.type() === 'warning') warnings.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 30000 });
  await sleep(1500);
  const overlayVisible = await page.getByText(/What kind of building are we equipping/i).count();
  // click Office Tower card if overlay visible
  const office = page.getByRole('button', { name: /Office Tower/i }).first();
  if (await office.count()) { await office.click({ timeout: 3000 }).catch(() => {}); await sleep(1200); }
  const officeMetrics = await page.evaluate(() => window.__SJEC_DEBUG__?.getMetrics?.() ?? null);
  // Engineer mode via debug bridge to be deterministic across label variants
  await page.evaluate(() => {
    const d = window.__SJEC_DEBUG__;
    if (!d) return;
    d.selectUseCase?.('office') ?? d.setUseCase?.('office');
  }).catch(() => {});
  await sleep(300);
  await page.evaluate(() => {
    const d = window.__SJEC_DEBUG__;
    d?.setExperienceMode?.('engineer');
    d?.setXrayMode?.(true);
    d?.setProductMode?.('escalator');
  });
  await sleep(1200);
  const metrics = await page.evaluate(() => {
    const d = window.__SJEC_DEBUG__;
    return d?.getMetrics?.() ?? null;
  });
  // WebGL context loss check
  const contextLost = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    if (!c) return 'no-canvas';
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    return gl ? gl.isContextLost() : 'no-gl';
  });
  // collect glb bytes
  let glbBytes = 0; const glbFiles = [];
  const dir = path.join(process.cwd(), 'public/models/hero');
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (f.endsWith('.glb')) { const s = fs.statSync(path.join(dir, f)).size; glbBytes += s; glbFiles.push([f, s]); }
  const realErrors = errors.filter((e) => !/favicon|Failed to load resource: the server responded with a status of 404/i.test(e));
  const report = {
    url: URL, overlayVisible: overlayVisible > 0, officeMetrics,
    metrics, contextLost,
    consoleErrors: realErrors, consoleErrorCount: realErrors.length,
    warningCount: warnings.length,
    glbBytes, glbKB: Math.round(glbBytes / 1024), glbFiles,
    pass: realErrors.length === 0 && contextLost === false,
  };
  console.log(JSON.stringify(report, null, 2));
  fs.writeFileSync('verify/smoke-pass25.json', JSON.stringify(report, null, 2));
  process.exitCode = report.pass ? 0 : 1;
} catch (err) {
  console.error('SMOKE_FAILED', err);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  try { server.kill('SIGTERM'); } catch {}
}
