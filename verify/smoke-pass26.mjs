import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 4174;
const URL = `http://127.0.0.1:${PORT}/`;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT)], {
  cwd: process.cwd(), stdio: 'ignore',
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let browser;
try {
  let up = false;
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(URL); if (r.ok) { up = true; break; } } catch {}
    await sleep(200);
  }
  if (!up) throw new Error('preview server failed to start');
  const exeCandidates = [
    process.env.CHROME_PATH,
    path.join(process.env.HOME || '', '.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell'),
    path.join(process.env.HOME || '', '.cache/ms-playwright/chromium-1259/chrome-linux64/chrome'),
  ].filter(Boolean);
  const executablePath = exeCandidates.find((p) => fs.existsSync(p));
  browser = await chromium.launch({ headless: true, executablePath, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  const warnings = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); if (m.type() === 'warning') warnings.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  // Measure a steady-state frame (flushes any pending shadow-map refresh first).
  const readCleanMetrics = async () => {
    await page.evaluate(() => window.__SJEC_DEBUG__?.forceRender?.());
    await sleep(150);
    return page.evaluate(() => window.__SJEC_DEBUG__?.getMetrics?.() ?? null);
  };
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 30000 });
  await sleep(1400);
  const overlayVisible = await page.locator('.uc-overlay').count();
  const cardCount = await page.locator('.uc-card').count();
  const fir = await readCleanMetrics();
  await page.locator('[data-usecase="mall"]').click();
  await sleep(900);
  const escState = {
    ...(await page.evaluate(() => ({
      cat: document.querySelector('.studio-shell')?.getAttribute('data-category'),
      product: document.querySelector('.studio-shell')?.getAttribute('data-product'),
      wizardText: document.querySelector('.wizard-panel')?.textContent ?? '',
    }))),
    metrics: await readCleanMetrics(),
  };
  // Engineer mode + moving walks
  await page.getByRole('button', { name: 'Engineer' }).click();
  await sleep(250);
  await page.getByRole('button', { name: 'Moving Walks' }).click();
  await sleep(900);
  const convState = {
    ...(await page.evaluate(() => ({
      cat: document.querySelector('.studio-shell')?.getAttribute('data-category'),
      dockText: document.querySelector('.dock-panel')?.textContent ?? '',
    }))),
    metrics: await readCleanMetrics(),
  };
  // Elevator guided flow
  await page.getByRole('button', { name: 'Guided' }).click();
  await page.getByRole('button', { name: 'Elevators' }).click();
  await page.waitForTimeout(900);
  const elevState = {
    ...(await page.evaluate(() => ({
      cat: document.querySelector('.studio-shell')?.getAttribute('data-category'),
      wizardText: document.querySelector('.wizard-panel')?.textContent ?? '',
    }))),
    metrics: await readCleanMetrics(),
  };
  await page.screenshot({ path: 'verify/screenshots-pass26.png' }).catch(() => {});
  const contextLost = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    if (!c) return 'no-canvas';
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    return gl ? gl.isContextLost() : 'no-gl';
  });
  const report = {
    url: URL, overlayVisible: overlayVisible > 0, cardCount, firstMetrics: fir,
    escCategory: escState.cat, escProduct: escState.product,
    escWizardHasSystemType: /System Type/.test(escState.wizardText),
    escWizardHasElevatorMachineType: /Machine Type/.test(escState.wizardText),
    escMetrics: escState.metrics,
    convCategory: convState.cat, convMetrics: convState.metrics,
    elevCategory: elevState.cat,
    elevWizardHasMachineType: /Machine Type/.test(elevState.wizardText),
    elevMetrics: elevState.metrics,
    contextLost, consoleErrors: errors, consoleErrorCount: errors.length,
    warningCount: warnings.length,
    pass: errors.length === 0 && contextLost === false && cardCount === 6 && escState.cat === 'escalator' && /System Type/.test(escState.wizardText) && elevState.cat === 'elevator' && /Machine Type/.test(elevState.wizardText),
  };
  fs.writeFileSync('verify/smoke-pass26.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.pass ? 0 : 1;
} catch (err) {
  console.error('SMOKE_FAILED', err);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  try { server.kill('SIGTERM'); } catch {}
}
