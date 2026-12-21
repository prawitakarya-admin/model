# CRITIQUE.md — Prawita Karya × SJEC Passenger Elevator 3D Showcase (Pass 0 + Pass 1)

**Snapshot date:** 2026-12-21 (session paused / wrapped for handoff)
**Repo:** `C:\Users\Hype G12\internship\model`
**Scope:** Pass 0 + Pass 1 — Passenger Elevators only (`M300` MRL & `M670` Mini-MR), 100% procedural Canvas PBR materials, zero external `.glb`/texture/image downloads, English default + Bahasa Indonesia toggle, 100% client-facing `prawitakarya.app` UX.

---

## 0. Current Status at a Glance

| Gate | Status | Evidence |
|---|---|---|
| `npx tsc --noEmit` | **PASS** (exit 0) | Re-run at 2026-12-21 16:12 local |
| `npm run build` | **PASS** (880 ms, JS 377.2 KB gz total) | vendor-three 270.73 KB gz + app 106.63 KB gz + CSS 12.73 KB gz |
| `npm run dev` | **PASS** (HTTP 200, title `Prawita Karya x SJEC | Passenger Elevator 3D Showcase`, Vite ready in 596 ms on 127.0.0.1:5177) | Boot smoke test at 16:14 local |
| Cycle 1 Playwright gate | NEEDS_FIX_CYCLE — 0 P0 / 4 P1 / 4 P2, 35/37 checks | `verify/CRITIQUE_REPORT.md` (superseded by Cycle 2) |
| Cycle 1 Design Audit | **C+** overall (22 tickets: 4 P1 / 13 P2 / 5 P3) | `verify/DESIGN_AUDIT_CYCLE1.md` |
| Cycle 2 Playwright gate | NEEDS_FIX_CYCLE — 0 P0 / 1 P1 / 1 P2 / 3 P3, **49/50 checks PASS** | `verify/CRITIQUE_REPORT.md` (current report on disk) |
| Cycle 2 fixes | **Landed; B1 self-verified most; Cycle 3 formal re-run still pending** | B2 VT-3 landed & 189-check regression passed. B1 final report: texture-churn ✅ measured churn `19→19→19→19→17→19→19→19→19→19` (peak 19), preset cycle peak 19; Braille ✅ (1.6× dots + emboss rings); TI-GOLD ✅ (jittered multi-scale micro-etch); VT-1 ceiling ◐ (square recessed LEDs ✅, hotspot tamed ✅, polar-clamp/damping bugs fixed, final pitch nudge applied but not re-screenshotted — last shot top edge at TopBar, 3/4 LEDs). Server 5175 stopped; DebugBridge clean; scratch kept in `src/scene/__verify2__/`. |
| Design Audit Cycle 2 re-grade | **Pending** | Must review fresh Cycle 3 screenshots; Cycle 1 UI tickets were implemented by B2 but not re-graded |

> **Bottom line:** The app is functional, visually strong ("a real generational jump — now nearly premium" — Cycle 2 verifier), builds cleanly and boots cleanly. It is **not yet certified Grade A / zero bugs**: at Cycle 2 one P1 (`texture-churn-budget`), one P2 (`VT-1` ceiling framing/LEDs/hotspot) and three P3s were open. Builder 1's final report says texture-churn (measured peak 19), Braille and TI-GOLD are fixed; VT-1 ceiling is partially fixed (square LEDs + hotspot tamed, final camera pitch nudge applied but not re-screenshotted — last shot still showed top edge at TopBar / 3 of 4 LEDs). Builder 2's VT-3 is fixed + regression-verified. A formal Cycle 3 Playwright run (to confirm 50/50 and fresh screenshots) + Design Audit Cycle 2 re-grade are the first actions for the next session.

---

## 1. Swarm Topology & Models Actually Used

| Role | Model (provider) | Owned paths | Outcome |
|---|---|---|---|
| **Lead / Coordinator** | DeepSeek V4.1 Flash 1214 (`opencode-go/deepseek-v4.1-flash#high`, this session) | `package.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/types/sjec.ts`, `src/data/**`, `src/store/useAppStore.ts`, `HANDOFF_PASS1.md`, `critique.md` | Phase 0 scaffold, frozen contracts, store fixes, keyboard shortcuts, integration, orchestration |
| **Builder 1 (3D Engine)** | Qwen 4 Max (`alibaba-token-plan/qwen4-max`) | `src/scene/**` | 13 files: procedural cabin/doors/ceilings/COP, Canvas PBR, cameras, lighting, debug bridge; 2 fix passes |
| **Builder 2 (Executive UI)** | DeepSeek V4.1 Flash 1214 High (`opencode-go/deepseek-v4.1-flash#high`) | `src/ui/**`, `src/i18n/**`, `src/index.css` | 18 files: TopBar, ConfigDock, 5 tabs, EmbedControls, previews, i18n, theme tokens; 2 fix passes |
| **Verifier & Visual Critic** | DeepSeek V4.1 Flash 1214 High | `verify/**` | `verify/playwright-critic.mjs` (77 KB, 50 checks), 6 screenshots/cycle, `CRITIQUE_REPORT.md` |
| **Strict Design & UX Auditor** | DeepSeek V4.1 Flash 1214 High (loaded `impeccable` skill while available) | `verify/DESIGN_AUDIT_CYCLE1.md` | Independent grade + 22-ticket audit over source + Cycle 1 screenshots |

**Tools/skills loaded:** `threejs-scene-setup`, `threejs-materials`, `threejs-lighting`, `threejs-aaa-graphics-builder` (B1); `threejs-game-ui-designer`, `theme-factory` (B2); `threejs-qa-release` (Verifier); `impeccable` (Design Auditor). Playwright `1.66.1` + Chromium headless shell downloaded locally. `opencode.json` permissions set to allow `*` on `*` (bypass permissions).

**Coordination rules that worked:** strict zero-overlap file ownership; builders read only their spec + lead contract + frozen types/catalog/store; Lead fixed cross-boundary defects; verifier never touched app source; all fixes routed to the owning builder.

**Bottleneck observed:** Builder 1 was a single agent for the entire `src/scene/**` surface (materials, textures, COP, ceiling, doors, lighting, camera, debug bridge), so each visual critique cycle serialized behind one model. Next session plan in §8 splits this into a larger Qwen 4 Max swarm with file-level ownership lanes.

---

## 2. Deliverables & File Map

**Scaffold / Lead**
- `package.json` — React 19.3, Vite 8.4, TS 5.9, Tailwind v4 + `@tailwindcss/vite`, three 0.187, `@react-three/fiber` 9.8.2, `@react-three/drei` 10.7.9, zustand 5.1, lucide-react 1.94, `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono`, playwright 1.66.1.
- `vite.config.ts` — React + Tailwind plugins; `vendor-three` manual chunk; host 127.0.0.1, port 5173.
- `tsconfig.json` — strict, bundler resolution, `resolveJsonModule`, noUnusedLocals/Parameters false (swarm-friendly).
- `index.html` — meta description, theme-color, title `Prawita Karya × SJEC | Passenger Elevator 3D Showcase`.
- `src/main.tsx`, `src/App.tsx` — mounts `<AppShell><StudioCanvas /></AppShell>`; global keys: `H` presentation, `1–5` cameras, `T` theme, `D` door (modifier-safe, ignored in form fields).
- `src/types/sjec.ts` — frozen contract types (`Locale`, `StudioTheme`, `ModelId`, `CabinConfig`, `SceneMetrics`, `SjecDebugBridge`, `CameraPresetId`, finish codes, global `Window.__SJEC_DEBUG__`).
- `src/data/sjecCatalog.json` — canonical catalog (meta/OEM facts, M300/M670 capacities, 7 cabin presets, finishes, Pass-2 escalator formulas kept reserved).
- `src/data/catalog.ts` — typed catalog exports + helpers: `sjecCatalog`, `catalogMeta`, `passengerModels`, `cabinPresets`, `walls/ceilings/floors/handrails/cops/displays/buttons/doors`, `CAMERA_PRESETS`, `getModelById`, `getCapacitySpec`, `findCapacitySpec`, `getDefaultPreset`, `getPresetById`, `getDefaultConfig`, `presetToConfig`, `getWallFinish`, `getCeilingFinish`, `getFloorFinish`, `getHandrailFinish`, `getCopFinish`, `getDisplayFinish`, `getButtonFinish`, `getDoorFinish`.
- `src/store/useAppStore.ts` — zustand store: default `en`, `gallery-light`, `doorOpen: true`, `cameraPreset: 'hero-34'`, config JC-002 + M300 + **m300-1000** + 1.75 m/s; `embedMode` from `?embed=1`; `patchConfig` clears `presetId` unless passed; `setModel` preserves equivalent tonnage (M670 1600 bed → M300 1600 = 2000×1500 mm) or picks nearest capacity, resets speed to 1.75 if unsupported; `setCapacity` switches owning model if needed; `setCameraPreset` increments `cameraNonce`.

**Builder 1 — `src/scene/**`**
- `StudioCanvas.tsx` — frozen `StudioCanvas` export; demand-frameloop R3F Canvas (dpr 1–1.5, ACES 1.08, `preserveDrawingBuffer`), React ErrorBoundary, WebGL-unsupported + context-loss fallback UI.
- `StudioStage.tsx` — theme-reactive Environment/Lightformer IBL re-baked per theme, fog, gallery disc, baked contact-shadow pool (replaced drei ContactShadows to avoid RT leaks), rim/fill/warm rim lights.
- `CameraRig.tsx` — bounded OrbitControls + eased 1.15 s preset flights, per-preset fov, instant mode; hero framing biased left/pulled back; ceiling-detail pitched/targeted for full fixture.
- `DebugBridge.tsx` — `window.__SJEC_DEBUG__` implementation (no TEMP globals remaining): `getMetrics()` (synchronous render, reads `gl.info`, capacity dims), `setCameraPreset(preset, instant)`, `setDoorOpen(open, instant)`, `applyPreset(id)`, `setLocale`, `setStudioTheme`, `forceRender()`.
- `materials/pbrLibrary.ts` — procedural Canvas PBR generators (hairline/mirror/etched-geo/etched-wave/walnut/fluted/painted/PVC/marble inlays/runners/center strips), refcounted shared-texture LRU with stale sweep + cache cap; low-contrast micro-etch, obsidian mirror ES-002, 1024 hairline with anisotropy 8; marble roughness 0.55 / specularIntensity 0.5 / env 0.5.
- `materials/copCanvasTex.ts` — 512×1536 aspect-compensated COB050 front / COB070 side faces, 3 display modes (segment-led / dot-matrix / lcd-10), BC001 round vs BS001 square buttons + Braille, CD-400, locale-aware; Braille dot size/spacing increased in Cycle 2 pass.
- `elevator/CabinAssembly.tsx` — mm-accurate cassettes/reveals/kickplates/shell/plinth, 5 handrails, COP/CD-400 placement logic, brushed-graphite exterior shell.
- `elevator/CeilingAssembly.tsx` — 6 ceiling styles; SC-503 now unlit diffuser Basic with louver/perforation/falloff map + split emissive LED cove + point-light layers; Cycle 2 pass converts corner units to square recessed LEDs.
- `elevator/DoorAssembly.tsx` — animated center/side doors with clip-plane pocketing.
- `geometry.ts`, `hooks.ts`, `placement.ts`, `commands.ts` — shared geometry, disposable resource helpers, layout placement, scene commands.

**Builder 2 — `src/ui/**`, `src/i18n/**`, `src/index.css`**
- `AppShell.tsx` — frozen `AppShell({ children })`; full-bleed 3D layer under pointer-events-none HUD; theme/embed/presentation/dock state; keeps CameraBar mounted in presentation; presentation exit pill ("Tap or press H to exit"), finite pulse; shell landmark/aria.
- `TopBar.tsx` — brand lockup (`<h1>`), model buttons (M300/M670), capacity listbox (full keyboard: Arrow/Home/End/Enter/Escape + focus return), door state toggle (accessible name matches visible state, quiet outline), theme toggle, locale 2-button group (EN/ID, aria-pressed).
- `ConfigDock.tsx` — 5-tab tablist (Presets, Walls, Ceiling & Floor, Panels & Doors, Specs) with roving arrows/Home/End + focus movement, tabpanel `tabIndex=0`, dock header revert-to-preset, scroller with `scroll-padding` + gradient fade masks.
- `CameraBar.tsx` — 5 camera presets, icon+label at 1366, responsive compaction; active state from shared store (no redundant dot).
- `EmbedControls.tsx` — compact model/capacity/theme/door/locale controls for `?embed=1` (TopBar stripped).
- `LocaleSwitch.tsx`, `useUiStore.ts`, `DockPrimitives.tsx`, `finishVisuals.ts`, `previews.tsx` — honest hardware previews (BC001 round vs BS001 square, 2-panel/1-panel doors, handrail profiles, ceiling motifs, no orphan floor cell).
- `tabs/PresetsTab.tsx` — 7 preset cards, active snap-to-centre on apply, custom resets top.
- `tabs/WallsTab.tsx` — 4-way surface switcher (Side/Rear/Front return/Doors) + single 11-swatch grid, header Sync (Front & Doors) + mismatch readout.
- `tabs/CeilingFloorTab.tsx`, `tabs/FixturesTab.tsx` — ceiling/floor grids; display/button/handrail/COP/door controls; CD-400 whole-card switch ≥44 px.
- `tabs/SpecsTab.tsx` — envelope/schedule/tech cards/PT Prawita Karya footprint (1,000+ units, 22 provinces, 12 standby cities, KCIC Halim Station), localized copy.
- `src/i18n/translations.ts` — full EN/ID dictionary, `useT`, `translate`, `pickLabel`, `localized`; ID wording fixes, series/drive/controller localization maps, dead keys removed.
- `src/index.css` — Tailwind v4 `@theme`, self-hosted Inter Variable + JetBrains Mono Variable imports, gallery-light / boardroom-dark tokens, contrast retune (`--faint`/`--muted`, panel alpha ~0.94), type floor raised (micro-labels ≥10.5–11 px, body 12 px, card titles 13 px, dock h2 15 px), blur reduced 12–14 px + reduced-transparency fallback, coarse-pointer ≥44 px targets, dock fade masks, motion/reduced-motion.

**Verification artifacts**
- `verify/playwright-critic.mjs` — 50-check runner (auto-resolves/starts a dev server if needed; `SJEC_URL` overrides; `--report-only` supported; headless Chromium with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --enable-webgl --ignore-gpu-blocklist`).
- `verify/CRITIQUE_REPORT.md` — current report on disk is **Cycle 2** (102 lines, 49/50 PASS, tickets + curated visual critique + screenshot table).
- `verify/results.json`, `verify/static-gates.json`, `verify/visual-notes.md`, `verify/visual-tickets.json`, `verify/screenshots/01…06*.png` (Cycle 2).
- `verify/DESIGN_AUDIT_CYCLE1.md` — independent strict design/UX audit (77 lines).
- `src/scene/__verify2__/` — Builder 1's in-progress Cycle 2 fix probes (`run.mjs`, `cam.mjs`, `shots/01-hero.png`, `04-cop-closeup.png`, `05-ceiling-sc503-id.png`, `cam-ceiling.png`). Kept intentionally per user request ("don't delete much").

---

## 3. Verification & Critique Timeline

### Cycle 1 — Playwright Verifier (`verify/CRITIQUE_REPORT.md`, now superseded by Cycle 2)
- **Verdict:** NEEDS_FIX_CYCLE — P0 0 · P1 4 · P2 4. Automated 35/37.
- **Metrics:** drawCalls 23, triangles 1248, textures 18 (default), geometries 29, dpr 1; JS 373.28 KB gz; layouts 1366×768 & 1024×768 EN+ID all PASS; console errors 0; 5/5 camera hashes distinct; theme diff 130; embed mode PASS.
- **Failures/tickets:** `texture-leak` (18→29 cycling presets, P1), `VT-1` COP close-up cropped (P1), `VT-2` SC-503 ceiling blown-out white rectangle (P1), `VT-3` floor clipped white + stair-stepped shadow wedge (P1), `VT-4` black exterior slab (P2), `VT-5` wallpaper/mosaic/banding wall finishes (P2), `VT-6` off-centre hero framing (P2), `model-switch-back` silent 630 kg downgrade (P2, Lead).
- **Lead fix:** `setModel` now preserves tonnage / nearest capacity (verified Cycle 2: M670 1600 bed → M300 1600 = 2000×1500).
- **Builder 1 fix pass:** texture cache refcount/LRU + stale sweep, COP close-up pulled back 35% (d=1.08, target 0.46·H, fov 57), SC-503 unlit diffuser + louver/perforation/falloff + layered LED cove, floor plinth tuck + marble roughness 0.55/spec 0.5/env 0.5, brushed-graphite exterior + rim/fill lights, micro-etch/obsidian/hairline-1024 aniso 8, hero target left + pull back. Reported texture cycle peak 19.

### Cycle 1 — Strict Design & UX Audit (`verify/DESIGN_AUDIT_CYCLE1.md`)
- **Overall grade: C+** (Nielsen 24/40). Dimension grades: Visual hierarchy B-, Typography **D+**, Color/theme B+, Executive B2B credibility B-, Configurator UX B-, Copy/i18n B-, Accessibility **D+**, Responsive 1366/1024 B, Motion/perf perception B-, Embed/presentation **C**.
- **22 tickets:** P0 0 · P1 4 (`A01` type floor 8.5–10.5 px, `A02` door toggle label-in-name contradiction, `A03` Walls tab 44 stacked cards, `A04` embed strips model/capacity) · P2 13 (`A05` fonts declared not loaded, `A06` theme/locale label-in-name, `A07` tab arrows don't move focus, `A08` listbox no keyboard model, `A09` contrast failures ~2.7–3.6:1, `A10` 38×22 CD-400 switch, `A11` 26–34 px touch targets, `A12` dishonest previews, `A13` raw slugs/duplicated codes, `A14` ID copy/parity, `A15` no synced feedback/revert, `A16` camera highlight desync, `A17` presentation dead-end) · P3 5 (`A18` exit pill, `A19` redundant indicators, `A20` placeholder brand lockup, `A21` backdrop blur cost, `A22` copy polish).
- **Builder 2 fix pass:** implemented A01–A15, A17–A22 in owned paths (189 Playwright checks across 1366×768, 1024×768, 1440×900, EN/ID, both themes, embed, presentation, coarse pointer, reduced transparency, keyboard flows, overflow). Deferred A17 optional 1–5/T/D hotkeys to Lead (Lead added them in `App.tsx`). A16 debug bridge already routes `setCameraPreset` through `useAppStore.getState()` and CameraBar reads shared store; Cycle 2 verifier did not re-flag desync.

### Cycle 2 — Playwright Verifier (`verify/CRITIQUE_REPORT.md`, current)
- **Verdict:** NEEDS_FIX_CYCLE — P0 0 · P1 1 · P2 1 · P3 3. Automated **49/50 PASS**.
- **Metrics:** `tsc` exit 0; build exit 0, initial JS 377.19 KB gz; drawCalls 24; triangles 1248; textures 19 default; geometries 30; dpr 1; car dims 1.6×1.4×2.3 m; canvas luminance mean 186.84 / stdRGB 71.94; preset cycles peak 19 both rounds; peak triangles 3872; fonts loaded (Inter Variable 100–900, JetBrains Mono Variable 100–800); layouts 1366×768 & 1024×768 EN+ID zero overflow/overlap; console/page errors 0.
- **All Cycle 1 tickets verified fixed** in fresh screenshots: hero full elevator with margins, brushed-titanium exterior, soft marble floor no clipping/shadow steps/wedge; dark theme moody with warm rim; JH-001 walnut + readable FL-103 floor; COP full panel visible with crisp LCD + BS001 square caps + Braille (small at 100%); SC-503 ceiling readable, warm backlit ribbed + perimeter ring (top edge/ring issues remain).
- **New UI verified:** Walls surface switcher (11 swatches each, Sync FM088 to front+doors, revert restores with 0 diff); keyboard cameras 1–5/T/D + Ctrl-safe; H hides TopBar+dock while CameraBar stays live and key 3 works in presentation; tab roving keys; capacity listbox Arrow/Enter/Escape + focus return; CD-400 whole-card toggle; EmbedControls model+capacity+theme+door+locale live; M670→M300 keeps 1600 kg (2000×1500); EN/ID; fonts.
- **Open tickets at Cycle 2:**
  1. **P1 `texture-churn-budget` (B1):** `theme-dark:19 → locale-id:24 → theme-light:24 → custom-wall-FM088:26 → custom-wall-TI-GOLD:29 → resize-1024:29 → resize-1366:29 → revert-preset:28` (peak 29 > 24). Fresh page stays ≤24; locale-active custom finishes compound. Fix: dispose custom-finish materials + locale textures on change/revert, cap cache at ≤24 including transients.
  2. **P2 `VT-1-ceiling-top-clipped` (B1):** SC-503 top edge behind TopBar (y<64), upper 2 of 4 corner LEDs occluded, visible units read circular vs "4 Square LEDs" label, blown-out specular blob on dark lower-centre (~x688,y690). Fix: pitch ceiling-detail camera down ~10–12° / back up ~8%, raise look-at so full ceiling rectangle (all 4 corners) sits y=76–560; square recessed LED units; tame ES-002 hotspot.
  3. **P3 `VT-2-braille-dots-tiny` (B1):** Braille clusters ~2–3 px at 1366×768; increase dot radius/spacing ~1.6× / recess/emboss ring so 6-dot cells read at 100%.
  4. **P3 `VT-3-preset-list-hard-clip` (B2):** preset card sliced mid-border under PRESETS tab strip / heading scrolled away in shots 02–04. **Fixed by B2** (scroll-padding + top/bottom fade masks + center-snap on preset apply; 18 VT-3 checks + 189-check regression PASS; `tsc`/build PASS).
  5. **P3 `VT-4-wall-pattern-regularity` (B1):** TI-GOLD/ES-002 etched micro-pattern still reads as regular lattice at COP-closeup distance; break translational repetition (multi-scale noise/staggered motif/UV jitter), slightly reduce contrast.

### Cycle 2 fixes / Cycle 3 (landed; formal re-run pending when paused)
- **Builder 2:** VT-3 complete and regression-verified (port 5176 stopped).
- **Builder 1 (final report):**
  - `texture-churn-budget` — **complete**: live-aware cache eviction + per-frame sweep; measured churn `19→19→19→19→17→19→19→19→19→19` (peak 19), preset cycle peak 19.
  - `VT-2` Braille — **complete**: 1.6× dots + emboss rings, verified.
  - `VT-4` TI-GOLD — **complete**: jittered multi-scale micro-etch, verified.
  - `VT-1` ceiling — **partial**: square recessed LEDs ✅, hotspot tamed ✅, polar-clamp/damping bugs fixed; final pitch nudge applied but **not re-screenshotted** (last shot: top edge at TopBar, 3/4 LEDs visible).
  - `DebugBridge.tsx` clean (no TEMP globals); dev server on 5175 stopped; `tsc` + build pass. Scratch artifacts kept in `src/scene/__verify2__/` per user request.
- **Lead:** `tsc` PASS and `npm run build` PASS at 16:12 local; `npm run dev` boot smoke PASS at 16:14 local; `App.tsx` keyboard shortcuts; store tonnage fix; font packages installed; `critique.md` + `HANDOFF_PASS1.md` written.
- **Not yet run:** formal Cycle 3 `verify/playwright-critic.mjs` (expect 50/50, fresh screenshots) and Design Audit Cycle 2 re-grade.

---

## 4. Complete Ticket Ledger (all audits → disposition)

### 4.1 Playwright verifier tickets

| Cycle | ID | Sev | Owner | Status | Notes |
|---|---|---|---|---|---|
| 1 | `texture-leak` | P1 | B1 | **Fixed (Cycle 2 verified ≤19 across 2 preset cycles)** | New churn ticket opened in Cycle 2 |
| 1 | `VT-1-cop-closeup-cropped` | P1 | B1 | **Fixed (Cycle 2 verified)** | Whole COB070 panel between bars; LCD + buttons + Braille visible; Braille size P3 remains |
| 1 | `VT-2-ceiling-detail-blown-out` | P1 | B1 | **Fixed (Cycle 2 verified exposure 221–227, readable)** | Top clip/ring shape/hotspot remain as Cycle 2 VT-1 |
| 1 | `VT-3-floor-overexposed-shadow-steps` | P1 | B1 | **Fixed (Cycle 2 verified)** | Soft off-white marble, no stair-step, no wedge |
| 1 | `VT-4-hero-exterior-black-slab` | P2 | B1 | **Fixed (Cycle 2 verified)** | Brushed-titanium shell + rim/fill, warm rim in dark |
| 1 | `VT-5-wall-finish-wallpaper-banding` | P2 | B1 | **Fixed (Cycle 2 verified)** | Fine micro-etch/obsidian/hairline 1024 aniso 8; close-up lattice P3 remains |
| 1 | `VT-6-hero-framing-off-centre` | P2 | B1 | **Fixed (Cycle 2 verified)** | Centered in free canvas with margins at 1366 + 1024 |
| 1 | `model-switch-back` | P2 | Lead | **Fixed (Cycle 2 verified)** | M670 1600 bed → M300 1600 = 2000×1500 |
| 2 | `texture-churn-budget` | P1 | B1 | **Fix landed + B1 measured peak 19; formal Cycle 3 verification pending** | Live-aware cache eviction + per-frame sweep; churn `19→19→19→19→17→19→19→19→19→19` |
| 2 | `VT-1-ceiling-top-clipped` | P2 | B1 | **Partial — square LEDs + hotspot fixed; final camera pitch nudge not re-screenshotted** | Last scratch shot: top edge at TopBar, 3/4 LEDs; needs Cycle 3 screenshot check |
| 2 | `VT-2-braille-dots-tiny` | P3 | B1 | **Fixed + B1 verified** | 1.6× dots + emboss rings |
| 2 | `VT-3-preset-list-hard-clip` | P3 | B2 | **Fixed + regression verified** | `src/index.css`, `ConfigDock.tsx`, `PresetsTab.tsx` |
| 2 | `VT-4-wall-pattern-regularity` | P3 | B1 | **Fixed + B1 verified** | Jittered multi-scale micro-etch |

### 4.2 Design audit tickets (`DESIGN_AUDIT_CYCLE1.md`)

| ID | Sev | Owner | Status | Notes |
|---|---|---|---|---|
| A01 | P1 | B2 | Fixed (pending Cycle 2 re-grade) | Type floor raised; 189 checks |
| A02 | P1 | B2 | Fixed (pending re-grade) | Door state label/aria aligned; quiet outline style |
| A03 | P1 | B2 | Fixed (pending re-grade) | Walls 4-way surface switcher + 11-swatch grid |
| A04 | P1 | Lead/B2 | Fixed (pending re-grade) | `EmbedControls.tsx` adds model/capacity/theme/door/locale in embed; verifier PASS |
| A05 | P2 | B2 | Fixed (verified Cycle 2 fonts loaded) | `@fontsource-variable/inter` + `jetbrains-mono` imported in CSS |
| A06 | P2 | B2 | Fixed (pending re-grade) | Theme/locale accessible names + aria-pressed; 2-button locale group |
| A07 | P2 | B2 | Fixed (verified Cycle 2 roving keys) | Tab arrows/Home/End focus + activate; panel tabIndex |
| A08 | P2 | B2 | Fixed (verified Cycle 2 listbox keys) | Arrow/Home/End/Enter/Escape + focus return |
| A09 | P2 | B2 | Fixed (pending re-grade) | `--faint`/`--muted`/panel alpha/opacity cleanup |
| A10 | P2 | B2 | Fixed (verified Cycle 2 whole-card) | CD-400 card toggle 314×97.9 hit area |
| A11 | P2 | B2 | Fixed (pending re-grade) | `@media (pointer: coarse)` ≥44 px targets |
| A12 | P2 | B2 | Fixed (pending re-grade) | `previews.tsx` shape-accurate previews |
| A13 | P2 | B2 | Fixed (pending re-grade) | Code de-duplication + human display labels |
| A14 | P2 | B2 | Fixed (pending re-grade) | ID copy + series/drive/controller localization maps |
| A15 | P2 | B2 | Fixed (verified Cycle 2 sync/revert) | Sync Front & Doors + mismatch line + Revert to preset |
| A16 | P2 | Lead/B1 | Fixed/resolved (Cycle 2 no desync flagged) | DebugBridge routes through store; CameraBar reads shared store |
| A17 | P2 | Lead/B2 | Fixed (verified Cycle 2) | CameraBar mounted in presentation; Lead added 1–5/T/D/H keys |
| A18 | P3 | B2 | Fixed (pending re-grade) | Exit pill copy "Tap or press H to exit"; finite pulse |
| A19 | P3 | B2 | Fixed (pending re-grade) | Removed camera notification dot + extra display bar |
| A20 | P3 | B2 | Fixed (pending re-grade) | Brand line `<h1>`, shell landmark, refined typographic lockup |
| A21 | P3 | B2 | Fixed (pending re-grade) | Blur reduced 12–14 px + reduced-transparency fallback |
| A22 | P3 | B2 | Fixed (pending re-grade) | Copy polish (KCIC Halim Station, etc.) |

---

## 5. Design Critique — What Works, What Still Holds It Back

**Strong / keep:**
- Two-theme token architecture: one semantic set, inverted active pills, crimson `#C8102E` reserved for ticks/badge; Boardroom Dark is a real showroom mood (luma 164→35), not a tint.
- Dock structure: tablist/tab/tabpanel wiring, numbered 01–05 eyebrows, 4 px scrollbar rail, preset cards with colour strip/check/crimson rail, `role="status"` custom-config notice, revert action.
- Specs tab substance: envelope, finish schedule, tech cards, PT Prawita Karya footprint (1,000+ units, 22 provinces, 12 standby cities, KCIC Halim Station), tabular mono numerals — credible B2B material.
- TopBar geometry: symmetric flex keeps model/capacity optically centred; 1024 keeps all five camera labels; zero overflow/overlap at 1366×768 & 1024×768 in EN+ID.
- Motion discipline: 120–260 ms transitions, one easing family, reduced-motion honored, active states never colour-only.
- 3D: procedural PBR reads convincingly across all 7 presets; hero, interior walnut, COP close-up and SC-503 ceiling shots are dramatically improved from Cycle 1; draw calls ≤24 and triangles ≤3,872 are far under budget; zero console/page errors.

**Residual critique (from Cycle 2 report + B1 final status):**
- Ceiling-detail (`VT-1`, P2): square recessed LEDs and hotspot are fixed per B1, but B1's last screenshot still showed the top edge at TopBar and 3 of 4 LEDs visible; the final camera pitch nudge has not been re-screenshotted. Re-run the verifier / inspect the fresh `05-ceiling-sc503-id.png` and adjust `CameraRig.tsx` framing if any clip remains.
- Texture budget P1: B1 measured churn peak 19 with the fix; confirm with the official Cycle 3 verifier probe (the exact churn sequence in `verify/playwright-critic.mjs`). Also watch transient env RT textures under theme+locale+resize churn.
- COP Braille (P3) and TI-GOLD lattice (P3): B1 reports fixed + verified; confirm in fresh Cycle 3 screenshots.
- Design audit C+ items were implemented by B2 but **not yet re-graded**; a fresh Design Audit Cycle 2 on new screenshots should verify: type floor legibility/no overflow, contrast ≥4.5:1 over light/mid/dark 3D, ID copy quality, embed discoverability, honest previews, touch target sizes, presentation affordances.
- Deferred / out of Pass 1 scope: Pass 2 escalator rig, Shaft X-Ray, Permenaker hotspots, ARD/seismic sequences; Pass 3 PLN TCO calculator, PDF export, PWA. Permanently cut: staff login/maintenance/ops routes.
- Housekeeping: `dist/`, `node_modules/`, `src/scene/__verify2__/` scratch, and `verify/` artifacts are untracked; nothing has been committed to git. Keep them for the next session unless explicitly cleaning up.

---

## 6. Latest Measured Metrics (Cycle 2, before Cycle 3 re-run)

| Metric | Value | Budget | Status |
|---|---|---|---|
| `tsc --noEmit` | exit 0 | 0 | PASS |
| `npm run build` | exit 0; initial JS 377.19 KB gz (vendor-three 270.73 + app 106.02) | ≤750 KB gz | PASS |
| drawCalls | 24 | ≤45 | PASS |
| triangles | 1248 (peak 3872) | ≤120,000 | PASS |
| textures default | 19 | ≤24 | PASS |
| textures preset cycles | peak 19 both rounds | ≤24, no growth | PASS |
| textures state churn | Cycle 2 official: peak 29 (`theme-dark 19 → locale-id 24 → custom FM088 26 → TI-GOLD 29 → resize 29 → revert 28`). B1 self-measured after fix: peak 19 | ≤24 | Cycle 2 FAIL; B1 fix landed, **formal Cycle 3 verification pending** |
| geometries / dpr | 30 / 1 | dpr ≤2 | PASS |
| car dims M300 default | 1.6 × 1.4 × 2.3 m | spec | PASS |
| hero canvas luminance | mean 186.84 / stdRGB 71.94 | mean 20–240, std > 12 | PASS |
| fonts | Inter Variable 100–900, JetBrains Mono Variable 100–800 loaded | self-hosted | PASS |
| layouts 1366×768 EN/ID | scroll = viewport; overlaps TD/TC/DC = 0/0/0 | no overflow/overlap | PASS |
| layouts 1024×768 EN/ID | scroll = viewport; overlaps TD/TC/DC = 0/0/0 | no overflow/overlap | PASS |
| console/runtime errors | 0 console.error, 0 pageerror, 0 context-lost | 0 | PASS |
| automated checks | 49/50 | all | 1 P1 fail pending verification |

Warnings (non-failing): `THREE.Clock` deprecation from drei internals (r187 suggests THREE.Timer); SwiftShader `ReadPixels` perf notices caused by the critic's own `page.screenshot()`.

---

## 7. How to Run / Verify (next session)

```powershell
# from repo root
npm install            # if node_modules missing
npm run dev            # Vite on http://127.0.0.1:5173 (strictPort false; use --port 5174 if 5173 busy)
npm run build          # tsc --noEmit + vite build
npx tsc --noEmit       # type gate

# Playwright critic (auto-resolves or starts a dev server; env SJEC_URL overrides; --report-only supported)
node verify/playwright-critic.mjs
# or against an already-running server:
$env:SJEC_URL='http://127.0.0.1:5174/'; node verify/playwright-critic.mjs --report-only
```

- Playwright Chromium headless shell is installed under `C:\Users\Hype G12\AppData\Local\ms-playwright\`; launch flags are in `verify/playwright-critic.mjs` (`--enable-unsafe-swiftshader`, ANGLE SwiftShader).
- `window.__SJEC_DEBUG__` API: `getMetrics()`, `setCameraPreset(preset, instant?)`, `setDoorOpen(open, instant?)`, `applyPreset(id)`, `setLocale(locale)`, `setStudioTheme(theme)`, `forceRender()`.
- Keyboard: `H` presentation, `1–5` camera presets (hero-34, interior-wide, cop-closeup, ceiling-detail, door-lobby), `T` theme toggle, `D` door toggle (ignored while typing / with modifiers). `?embed=1` strips TopBar and shows `EmbedControls`.

---

## 8. Recommended Next Session — One Large Qwen 4 Max Swarm

The single Builder 1 agent was the throughput bottleneck. Next session should fan out **6–8 parallel Qwen 4 Max lanes** with strict file ownership and explicit interfaces, keeping the verifier + design auditor as independent gates each cycle.

Suggested lanes (all Qwen 4 Max unless noted):
1. **Lead / Integrator** — owns `src/App.tsx`, `src/types/sjec.ts`, `src/data/**`, `src/store/useAppStore.ts`, `HANDOFF_PASS1.md`, `critique.md`; runs Lead gate (`tsc` + `build` + dev boot); triages verifier report.
2. **Scene Materials Lane** — `src/scene/materials/**` only: finish `texture-churn-budget` (hard cap ≤24 through locale/custom finish/resize/revert churn, dispose evicted materials/textures), TI-GOLD/ES-002 lattice de-repetition, Braille dot readability in `copCanvasTex.ts`, PBR fidelity. Interface: material factory functions consumed by assemblies; no edits to assemblies.
3. **Scene Ceiling & COP Lane** — `src/scene/elevator/CeilingAssembly.tsx`, `CabinAssembly.tsx`: SC-503 square recessed LEDs, ceiling framing geometry cooperation, ES-002 hotspot mitigation; coordinates with CameraRig owner on framing target.
4. **Scene Camera & Lighting Lane** — `src/scene/CameraRig.tsx`, `StudioStage.tsx`, `StudioCanvas.tsx`: ceiling-detail full-rectangle framing (all 4 corners between y≈76–560), hero/interior/cop/door framing, shadow/light budgets, theme IBL.
5. **Scene Doors/Shell/Debug Lane** — `src/scene/elevator/DoorAssembly.tsx`, `DebugBridge.tsx`, `commands.ts`, `geometry.ts`, `hooks.ts`, `placement.ts`: door animation, exterior shell, debug bridge contract, metrics accuracy.
6. **UI Polish Lane** — `src/ui/**`, `src/index.css`: verify/adjust design audit Cycle 2 issues on fresh screenshots (typography, contrast, embed discoverability, touch sizing, previews, scroller fades); no scene/store edits.
7. **i18n/Copy Lane** — `src/i18n/translations.ts` (+ optional catalog-localized maps only via Lead): final EN/ID parity and terminology pass.
8. **Verifier + Design Auditor (DeepSeek 1214 High or Qwen 4 Max)** — `verify/**`: run `verify/playwright-critic.mjs` fresh (expect 50/50), write `CRITIQUE_REPORT.md` Cycle 3; independent strict design audit on new screenshots (regrade every dimension, target A, zero open P0/P1/P2/P3), emit `DESIGN_AUDIT_CYCLE2.md`.

Cycle protocol: fan out lanes → Lead gate → verifier gate → design audit → dispatch only owning lanes with exact ticket lists → repeat until verifier is 50/50 (or all gates green) and design audit is **A / zero bugs**. Stop when green or after 3 cycles.

---

## 9. Artifact Index

- `verify/CRITIQUE_REPORT.md` — Cycle 2 Playwright report (current on disk; overwrite on Cycle 3 run).
- `verify/DESIGN_AUDIT_CYCLE1.md` — Cycle 1 strict design audit.
- `verify/playwright-critic.mjs` — Playwright runner (50 checks, screenshots, report writer).
- `verify/results.json`, `verify/static-gates.json`, `verify/visual-notes.md`, `verify/visual-tickets.json`.
- `verify/screenshots/` — 6 Cycle 2 PNGs (`01-hero-jc002-light`, `02-luxury-jr104-dark`, `03-interior-jh001`, `04-cop-closeup`, `05-ceiling-sc503-id`, `06-ipad-1024x768`).
- `src/scene/__verify2__/` — Builder 1 Cycle 2 fix probes/screenshots (`run.mjs`, `cam.mjs`, `shots/…`).
- `pass0-pass1-swarm/` — original brief/contracts/specs/catalog (untouched).
- `HANDOFF_PASS1.md` — compact handoff (<2 KB).
- `critique.md` — this document.
