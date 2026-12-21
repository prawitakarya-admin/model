# VERIFIER_PLAYWRIGHT_GATE — Automated Build, WebGL Smoke & Visual Critique Runner

**Reading Whitelist:** Read ONLY `pass0-pass1-swarm/VERIFIER_PLAYWRIGHT_GATE.md` and `src/types/sjec.ts`. You have read-only access to `src/` and own strictly `verify/**`.

## Mission

Build and execute `verify/playwright-critic.mjs` to run an **automated quality + visual critique gate** against the live Vite dev server. Produce `verify/screenshots/*.png` and `verify/CRITIQUE_REPORT.md` so the Lead can run up to 3 tight iterative fix loops until every P0 and P1 check is GREEN.

## Step 1: Static & Bundle Gates (Run First)
1. `npx tsc --noEmit` — MUST exit `0`.
2. `npm run build` — MUST exit `0`. Record total gzipped JS size from Vite output (flag P1 if initial non-lazy JS > 750 KB gzipped).

## Step 2: Headless WebGL Playwright Runner (`verify/playwright-critic.mjs`)

Launch Chromium with mandatory 2026 software-WebGL flags (Chromium 150+ deprecated automatic SwiftShader fallback):

```js
import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
  ],
});
```

Start the Vite dev server automatically (or attach to `http://localhost:5173`), wait until `window.__SJEC_DEBUG__` is defined and the `<canvas>` renders at least 2 frames (`forceRender()` + `await page.waitForTimeout(450)`).

### Mandatory Non-Vacuous Assertions
1. **Zero Console/Runtime Errors:** Fail P0 on any `pageerror`, `console.error`, or WebGL context loss message.
2. **Non-Blank 3D Render Proof:** Sample pixels from the `<canvas>` (`toDataURL('image/png')` via `preserveDrawingBuffer: true` or offscreen 2D canvas readback inside `page.evaluate`) and verify:
   - Canvas bounding box covers >= 90% of viewport width & height.
   - Mean luminance is between `20` and `240` (not pitch black, not blown-out pure white).
   - RGB standard deviation across sampled grid pixels > `12` (proves real shaded 3D geometry & reflections rendered, not a flat single-color screen).
3. **Integrated-GPU Performance Budget (`window.__SJEC_DEBUG__.getMetrics()`):**
   - `drawCalls <= 45` (fail P1 if > 45).
   - `triangles <= 120000` (fail P1 if > 120,000).
   - `textures <= 24` (fail P1 if > 24).
   - Verify switching 5 presets in a row does NOT increase `textures` unboundedly (memory leak check).
4. **Real UI & State Mutation Checks (Click real `data-testid` controls):**
   - Click `[data-testid="preset-JR-104"]` -> capture pixel hash / screenshot and confirm canvas pixels ACTUALLY changed vs `JC-002` (proves live PBR material swap works!).
   - Click `[data-testid="model-sjec-m670"]` -> confirm `getMetrics()` updates car dimensions when switching to `1600 kg` hospital bed car (`1.40 x 2.40 m`).
   - Click `[data-testid="tab-fixtures"]` -> toggle `[data-testid="toggle-cd400"]` -> confirm no console error and scene re-renders.
   - Click `[data-testid="door-toggle"]` -> confirm door closes/opens cleanly.
   - Click `[data-testid="locale-toggle"]` -> confirm visible Indonesian text appears (e.g., `"Spesifikasi"` or `"Plafon & Lantai"`), then toggle back.
   - Press `h` key -> confirm TopBar & ConfigDock hide cleanly (Presentation Mode), press `h` again to restore.
   - Load `http://localhost:5173/?embed=1` -> confirm TopBar is stripped while 3D canvas & configurator still work.
5. **Layout & Overlap Audit (`1366x768` laptop & `1024x768` iPad):**
   - Assert `document.documentElement.scrollWidth <= window.innerWidth` (zero horizontal page overflow).
   - Assert `TopBar`, `ConfigDock`, and `CameraBar` bounding boxes do NOT overlap each other.

### Required Screenshots (`verify/screenshots/`)
Capture clean PNGs at `1366x768` (plus #6 at `1024x768`) using `window.__SJEC_DEBUG__.setCameraPreset(preset, true)` + `forceRender()` + `350ms` settle:
1. `01-hero-jc002-light.png` — Default `JC-002` in `gallery-light`, `hero-34`, doors open.
2. `02-luxury-jr104-dark.png` — `JR-104` Golden-Ti in `boardroom-dark`, `hero-34`, doors open.
3. `03-interior-jh001.png` — `JH-001` Walnut Wood, `interior-wide` camera.
4. `04-cop-closeup.png` — `cop-closeup` camera showing readable `COB050`/`COB070` LCD + Braille buttons.
5. `05-ceiling-sc503-id.png` — `JC-103` (`SC-503` ceiling), `ceiling-detail` camera, Bahasa Indonesia UI active.
6. `06-ipad-1024x768.png` — `1024x768` viewport verifying clean iPad layout with zero UI overlap.

## Step 3: Emit `verify/CRITIQUE_REPORT.md`

Write a concise, brutal engineering report with:
- **Overall Verdict:** `PASS` (zero P0/P1) or `NEEDS_FIX_CYCLE`
- **Metrics Table:** `tsc`, `vite build`, bundle KB, `drawCalls`, `triangles`, `textures`, luminance/variance, layout overflow check.
- **Defect Tickets (if any):** Tagged `[P0-BLOCKER]` or `[P1-VISUAL/UX]` with exact `Owner: B1 (src/scene/)` or `Owner: B2 (src/ui/)`, exact file path, observed symptom, and concrete fix instruction.
- Keep report under 120 lines so the Lead burns minimal tokens triaging the next fix cycle.
