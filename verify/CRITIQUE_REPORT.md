# SJEC Showcase — Playwright Verifier & Visual Critique Report (Cycle 2)

- **Run:** 2026-12-21T08:34:17.132Z (UTC) · runner `verify/playwright-critic.mjs` · raw data `verify/results.json`
- **Target:** http://127.0.0.1:5174/ · dev server started manually (127.0.0.1:5174, Vite dev, --strictPort) and stopped after the run
- **Overall Verdict:** **NEEDS_FIX_CYCLE** — P0 open: 0 · P1 open: 1 · P2 open: 1 · P3 open: 3

## Metrics Table

| Gate / Metric | Measured | Budget | Status |
|---|---|---|---|
| `npx tsc --noEmit` | exit 0 | 0 | PASS |
| `npm run build` | exit 0 · initial JS 377.19 KB gz (vendor-three 270.73 + app 106.02 KB) | <= 750 KB gz | PASS |
| drawCalls | 24 | <= 45 | PASS |
| triangles | 1248 | <= 120,000 | PASS |
| textures (default) | 19 | <= 24 | PASS |
| geometries / dpr | 30 / 1 | dpr <= 2 | PASS |
| car dims (M300 default) | 1.6 x 1.4 x 2.3 m | 1.6 x 1.4 x 2.3 | PASS |
| canvas luminance mean / stdRGB (hero, 66% left of frame) | 186.84 / 71.94 | mean 20–240, std > 12 | PASS |
| textures across preset cycles | R1: 19→18→14→16→19→15→18→19 (peak 19) · R2: 18→14→16→19→15→18→19 (peak 19, final 19) | peak <= 24, no growth | PASS |
| triangles / drawCalls across presets | peak tris 3872 · peak drawCalls 24 | <= 120,000 / <= 45 | PASS |
| textures through state churn | theme-dark:19 → locale-id:24 → theme-light:24 → custom-wall-FM088:26 → custom-wall-TI-GOLD:29 → resize-1024:29 → resize-1366:29 → revert-preset:28 (peak 29) | peak <= 24 | FAIL |
| fonts loaded | Inter=true · JetBrainsMono=true · loaded=Inter Variable:100 900, JetBrains Mono Variable:100 800 | self-hosted | PASS |
| walls switcher / sync / revert | grids side:11 rear:11 front:11 doors:11 · sync front=[finish-frontReturn-FM088] doors=[finish-doorFinish-FM088] · revert diff 0 | 11 each · FM088 synced · data restored | PASS |
| keyboard cameras / theme / door | {"1":["cam-hero-34"],"2":["cam-interior-wide"],"3":["cam-cop-closeup"],"4":["cam-ceiling-detail"],"5":["cam-door-lobby"]} · Ctrl+2=cam-hero-34 · theme Boardroom Dark→Gallery Light · door Doors Closed→Doors Open | 1–5, T, D, modifier-safe | PASS |
| presentation H (CameraBar kept) | topbar=false dock=false camVisible=true · key3=cam-cop-closeup | hidden UI, live camBar | PASS |
| tabs roving keys | →tab-ceiling-floor End→tab-specs ←→tab-fixtures Home→tab-presets | arrow/Home/End move focus+selection | PASS |
| capacity listbox keys | open focus=capacity-m300-1000 ↓→capacity-m300-1600 Enter→2×1.5 ("1600 kg 2000×1500 mm") Esc focus=capacity-dropdown ↑↑→capacity-m300-1000,capacity-m300-800 | arrows/Enter/Escape+focus return | PASS |
| CD-400 whole-card toggle | aria-checked false→true→false · scene diff 0.24 | whole card toggles | PASS |
| embed EmbedControls | controls={"embedControls":true,"modelButtons":true,"capacitySelect":true,"theme":true,"door":true,"locale":true,"topbarBits":false} · bed=1.4×2.4 (M670 · 1600 kg · 1400×2400 mm · JR-104) · diffs preset 6.48 cam 104.08 theme 127.74 door 5.6 | TopBar stripped, controls live | PASS |
| layout 1366x768-en | scroll 1366×768 vs 1366×768 · overlaps TD/TC/DC = 0/0/0 | no overflow, no overlap | PASS |
| layout 1366x768-id | scroll 1366×768 vs 1366×768 · overlaps TD/TC/DC = 0/0/0 | no overflow, no overlap | PASS |
| layout 1024x768-en | scroll 1024×768 vs 1024×768 · overlaps TD/TC/DC = 0/0/0 | no overflow, no overlap | PASS |
| layout 1024x768-id | scroll 1024×768 vs 1024×768 · overlaps TD/TC/DC = 0/0/0 | no overflow, no overlap | PASS |
| console/runtime errors | 0 console.error · 0 pageerror · 0 context-lost | 0 | PASS |

## Checks (non-vacuous assertions)

- **Result:** 49/50 automated checks PASS · failing: texture-churn-budget
- **PASS list (id: measured):** canvas-coverage=100.0% x 100.0% (1366x768) · non-blank-luma=meanLuma=186.84 (stdRGB=71.94, bins=28) · non-blank-variance=stdRGB=71.94, stdLuma=72.65 · budget-drawcalls=drawCalls=24 · budget-triangles=triangles=1248 · budget-textures=textures=19 · budget-dpr=dpr=1 · preset-swap-pixels=meanAbsDiff=6.48, luma 174.59->171.64, triangles 1248->3872, textures 19->18 · texture-cycle-budget=R1=JC-002:19 -> JC-103:18 -> JR-001:14 -> JC-003B:16 -> JC-102:19 -> JH-001:15 -> JR · budget-triangles-cycle=peak triangles=3872, peak drawCalls=24 · model-dims-bed=car=1.4x2.4x2.4 m, spec="M670 · 1600 kg · 1400×2400 mm · JC-002", options=4 · model-switch-back=after M670/1600 kg -> M300: car=2x1.5x2.4 m, spec="M300 · 1600 kg · 2000×1500 mm · J · fixture-cd400=aria-checked false->true, meanAbsDiff=0.25, metrics drawCalls=26 tris=1262 tex=28 · door-toggle=label "Doors Open" -> "Doors Closed" -> "Doors Open", diff close=7.83, reopen-vs-ope · locale-toggle=ID markers=[SPESIFIKASI, PLAFON & LANTAI, PINTU TERBUKA, PRESET, DINDING], back to E · presentation-h=hidden: topbar=false, dock=false, camBar={"rect":{"x":18,"y":714,"w":92.890625,"h":3 · camera-presets=uniqueHashes=5/5, blankOrFlat=[], luma=[hero-34:178.51, interior-wide:140.02, cop-cl · theme-toggle=label="Boardroom Dark", meanAbsDiff=130.77, luma 164.32 -> 34.84 · fonts-loaded={"inter":true,"mono":true,"loaded":["Inter Variable:100 900","JetBrains Mono Variabl · walls-surface-switcher=[{"surf":"side","count":11,"pressed":["finish-sideWall-TI-DARK"],"surfPressed":["wal · walls-custom-finish=meanAbsDiff=3.02, revert="Revert to JC-002", mismatch="Front HS-002 → FM088 · Doors  · walls-sync-front-doors=front=[finish-frontReturn-FM088], doors=[finish-doorFinish-FM088] · walls-revert-preset=afterRevert={"revert":false,"activeTab":"tab-walls","spec":"M300 · 1000 kg · 1600×14 · keyboard-cameras={"camSeq":{"1":["cam-hero-34"],"2":["cam-interior-wide"],"3":["cam-cop-closeup"],"4" · keyboard-theme-door=theme: "Boardroom Dark" -> "Gallery Light"; door: "Doors Closed" -> "Doors Open" · presentation-cam-keys=presentation={"hasTopbar":false,"hasDock":false,"camVisible":true}, cam via 3=[cam-c · tabs-roving-keys={"tabsWalk":{"start":"tab-walls","ArrowRight":{"focus":"tab-ceiling-floor","selected · capacity-listbox-keys={"lbOpen":{"expanded":"true","listbox":true,"opts":["capacity-m300-630","capacity-m3 · cd400-whole-card=aria-checked false->true->false, card=314x97.875, meanAbsDiff=0.24 · layout-overflow-1366x768-en · layout-overlap-1366x768-en · layout-tabs-1366x768-en · layout-overflow-1366x768-id · layout-overlap-1366x768-id · layout-tabs-1366x768-id · layout-overflow-1024x768-en · layout-overlap-1024x768-en · layout-tabs-1024x768-en · layout-overflow-1024x768-id · layout-overlap-1024x768-id · layout-tabs-1024x768-id · embed-mode=topbar=null, dom={"embedControls":true,"modelButtons":true,"capacitySelect":true,"th · shot-01-hero-jc002-light.png · shot-02-luxury-jr104-dark.png · shot-03-interior-jh001.png · shot-04-cop-closeup.png · shot-05-ceiling-sc503-id.png · shot-06-ipad-1024x768.png · console-errors=clean

| Failed check | Level | Measured |
|---|---|---|
| texture-churn-budget — Textures stay <= 24 through theme/locale/custom-finish/resize/revert churn (incl. transients) | P1 | churn=theme-dark:19 -> locale-id:24 -> theme-light:24 -> custom-wall-FM088:26 -> custom-wall-TI-GOLD:29 -> resize-1024:29 -> resize-1366:29 -> revert-preset:28 (peak 29) |

## Defect Tickets

### 1. [P1-VISUAL/UX] texture-churn-budget — Textures stay <= 24 through theme/locale/custom-finish/resize/revert churn (incl. transients)
- **Owner:** B1 (src/scene/) · `src/scene/materials/`
- **Observed:** churn=theme-dark:19 -> locale-id:24 -> theme-light:24 -> custom-wall-FM088:26 -> custom-wall-TI-GOLD:29 -> resize-1024:29 -> resize-1366:29 -> revert-preset:28 (peak 29)
- **Fix:** Evict finish textures created for preview edits/resizes; dispose on surface change so transient churn never exceeds the 24 texture budget.

### 2. [P2-POLISH] VT-1-ceiling-top-clipped — ceiling-detail still tucks the SC-503 top edge behind TopBar; 2 of 4 LEDs hidden and visible ones read round, not square
- **Owner:** B1 (src/scene/) · `src/scene/ (ceiling-detail camera preset + SC-503 ceiling assembly)`
- **Observed:** In verify/screenshots/05-ceiling-sc503-id.png the SC-503 backlit ribbed panel is now well exposed and readable (huge improvement over Cycle 1's clipped white rectangle), with the perimeter LED ring glowing and Indonesian UI active. However the panel's entire top edge still runs above y=64 behind the floating TopBar, the upper two of the four corner LED units are occluded, and the two visible corner units look circular (rings) although the SC-503 option label reads 'Perimeter Ring + 4 Square LEDs'. A small blown-out specular blob also glares on the dark lower-centre surface (~x 688, y 690).
- **Fix:** Pitch the ceiling-detail camera down ~10-12 deg / back up ~8% and raise its look-at target so the full ceiling rectangle (all 4 corners) sits between y=76 and y=560 below the TopBar. Reconcile the SC-503 LED mesh with its '4 Square LEDs' label (square recessed units) and tame the ES-002 dark-surface specular hotspot (raise roughness or lower key intensity).

### 3. [P3-NIT] VT-2-braille-dots-tiny — Braille dot clusters beside COP buttons are only ~2-3 px at 1366x768 (present but barely legible)
- **Owner:** B1 (src/scene/) · `src/scene/ (COP button plate / Braille dot geometry)`
- **Observed:** 4x crop of 04-cop-closeup.png confirms BS001 renders rounded-square caps and BC001 circular-ring caps (styles differ correctly) and both carry Braille dot clusters beside G/1/2/3. At native 1366x768 each cluster is a 2-3 px white speck, effectively invisible without zoom; the gate asks for readable LCD + Braille buttons.
- **Fix:** Increase Braille dot radius/spacing ~1.6x, darken/recess the dots against the brushed plate or add a subtle emboss ring so clusters read as tactile 6-dot cells at 100% zoom in the cop-closeup framing.

### 4. [P3-NIT] VT-3-preset-list-hard-clip — Auto-scrolled preset list hard-clips a card mid-row against the dock header in shots 02-04
- **Owner:** B2 (src/ui/) · `src/ui/ (ConfigDock presets scroll container) + src/index.css`
- **Observed:** In 02-luxury-jr104-dark.png the top visible preset card (JC-103) is sliced across its top border just under the PRESETS tab strip; in 03/04 the section heading has scrolled away and the first card is partially clipped at the top edge. It reads as an accidental crop rather than a scroll affordance.
- **Fix:** Add scroll-padding-top (matching section gap) plus a short top/bottom gradient fade mask on the dock scroller, or snap the active card to center when auto-scrolling on preset apply, so no card is cut mid-border under the header.

### 5. [P3-NIT] VT-4-wall-pattern-regularity — TI-GOLD/ES-002 etched micro-pattern still reads as a regular wallpaper lattice at close range
- **Owner:** B1 (src/scene/) · `src/scene/ (finish micro-pattern textures for TI-GOLD/ES-002)`
- **Observed:** The loud diamond wallpaper from Cycle 1 is fixed (now a fine low-contrast etched micro-pattern, subtle in 01/02 and passable in 05), but at the COP-closeup distance (04) the golden cross/lattice tile repetition is still noticeable as a printed pattern rather than brushed/etched titanium.
- **Fix:** Optional polish: break the translational repetition (multi-scale noise / staggered motif or UV jitter) and slightly reduce pattern contrast in TI-GOLD/EI-GOLD-ET so close-ups read as etched metal.

## Visual Critique (curated from Cycle 2 PNG inspection)

**Art-direction verdict: a real generational jump — now nearly premium; one engineering ticket left.** Every Cycle 1 visual defect is fixed in the new frames:
- **01 hero (gallery-light):** full elevator inside the frame with margins (shaft cap, plinth, floor all visible; no longer cropped/crowded against the dock); exterior right side and fascia now read as brushed titanium with edge highlights instead of a black slab; cabin floor is soft off-white marble (no clipped pure-white, no stair-stepped shadow, no corner wedge). UI in self-hosted Inter looks sharper, and the wider CameraBar shows icon + label for every view.
- **02 JR-104 boardroom-dark:** genuinely moody dark studio with brushed-metal side reflections, warm rim on the cap, cream floor with warm tone, golden perforated wall pattern subtle and readable; dock/topbar remain legible in dark. No blown light or z-fighting.
- **03 JH-001 interior-wide:** rich walnut grain + chrome/wood handrail well lit; FL-103 cream floor with espresso frame now visibly readable at the bottom (finish identity restored); steel side wall streak banding reduced to fine brushed grain.
- **04 COP close-up:** the whole COB070 panel now fits between TopBar and bottom edge: crisp SJEC header, 10" TFT LCD with readable floor "12", load 1000 kg / 13 P, speed 1.75 m/s, date/time and progress bar, "1000 kg · 13 Persons", rounded-square BS001 caps (G, 1-lit, 2, 3) and round icon buttons, intercom grille, and Braille clusters beside each button (visible at 4x zoom; small at 100% — P3). Side handrails read well; buttons correctly differ from BC001 round caps.
- **05 SC-503 ceiling (ID):** fixture now readable — warm backlit ribbed ceiling with perimeter LED ring and corner LED rings, dark obsidian etched walls, full Indonesian chrome/dock copy (`Konfigurator Kabin`, `PRESET/DINDING/PLAFON & LANTAI/PANEL & PINTU/SPESIFIKASI`, `Pintu Terbuka`, `Galeri Terang`). Residual: top edge still slides under TopBar, 2 of 4 LEDs hidden and rings look round vs "4 Square LEDs" (P2); small specular blob bottom-centre (part of VT-1).
- **06 iPad 1024×768:** clean responsive composition — car centered in free canvas with margins, compact icon-only door/theme buttons still carry aria-labels, dock 298 px, zero overflow/overlap.

**UI / behaviour evidence (all green unless noted):** 37→50 checks. Cycle-1 fixes verified: textures across two 7-preset cycles stay ≤19 (R1 19→18→14→16→19→15→18→19, R2 peak 19, final 19); M670 1600 kg bed → back to M300 maps to same-tonnage 2000×1500 mm (no downgrade). New UI: 11-swatch per-surface Walls grid (side/rear/front/doors), custom FM088 changes pixels (3.02) + "Revert to JC-002" + mismatch line + spec "Custom", Sync Front & Doors copies FM088 to front+doors, revert restores TI-DARK/HS-002 with 0 pixel drift; keys 1-5/T/D work and Ctrl+2 is inert; H hides TopBar+dock while CameraBar stays live and key 3 still switches camera inside presentation; tablist Arrow/Home/End roving focus+selection; capacity listbox ArrowDown→1600 kg, Enter→2000×1500, Escape closes + refocuses trigger, ArrowUp wraps; CD-400 whole-card button toggles via non-switch body area (diff 0.24); fonts Inter Variable + JetBrains Mono Variable loaded locally. Embed mode strips TopBar, adds EmbedControls (model buttons + capacity <select> + theme/door/locale) and drives the scene. Console: zero errors.

**Remaining P1 (engineering, not visual):** `texture-churn-budget` — after two preset cycles + theme/locale toggles (24 textures while locale=ID), custom rear finishes push textures 24→26→29; resize holds 29; revert-preset leaves 28, and switching locale back to EN / theme toggling does not release them. Peak 29 > 24 budget. Probe confirmed a fresh page without locale-active custom finishes stays ≤24, so the leak compounds preset/finish/locale churn; dispose custom-finish materials + locale-added textures on change/revert and cap the cache at 24.

## Screenshots

| File | Viewport | meanLuma / stdRGB / bins | State observed |
|---|---|---|---|
| `verify/screenshots/01-hero-jc002-light.png` | 1366x768 | 186.84 / 71.94 / 28 | theme=Gallery Light; locale=EN; door=Doors Open (true); preset=preset-JC-002; cam=cam-hero-34; car=1.6×1.4×2.3 |
| `verify/screenshots/02-luxury-jr104-dark.png` | 1366x768 | 31.39 / 33.23 / 27 | theme=Boardroom Dark; locale=EN; door=Doors Open (true); preset=preset-JR-104; cam=cam-hero-34; car=1.6×1.4×2.3 |
| `verify/screenshots/03-interior-jh001.png` | 1366x768 | 120.96 / 55.34 / 28 | theme=Gallery Light; locale=EN; door=Doors Open (true); preset=preset-JH-001; cam=cam-interior-wide; car=1.6×1.4×2.3 |
| `verify/screenshots/04-cop-closeup.png` | 1366x768 | 132.94 / 65.58 / 30 | theme=Gallery Light; locale=EN; door=Doors Open (true); preset=preset-JR-104; cam=cam-cop-closeup; car=1.6×1.4×2.3 |
| `verify/screenshots/05-ceiling-sc503-id.png` | 1366x768 | 120.1 / 87.46 / 32 | theme=Galeri Terang; locale=ID; door=Pintu Terbuka (true); preset=preset-JC-103; cam=cam-ceiling-detail; car=1.6×1.4×2.3 |
| `verify/screenshots/06-ipad-1024x768.png` | 1024x768 | 170.86 / 76.72 / 28 | theme=Gallery Light; locale=EN; door=Doors Open (true); preset=preset-JC-002; cam=cam-hero-34; car=1.6×1.4×2.3 |

## Non-failing notes

- Console warnings observed: "THREE.Clock: This module has been deprecated. Please use THREE.Timer instead."; "[.WebGL-0x4cf403df2400]GL Driver Message (OpenGL, Performance, GL_CLOSE_PATH_NV, High): GPU stall due to ReadPixels"; "[.WebGL-0x4cf403df2400]GL Driver Message (OpenGL, Performance, GL_CLOSE_PATH_NV, High): GPU stall due to ReadPixels (this message will no lo".
- Camera preset hashes: hero-34=6c8e696f (luma 178.51, std 73.21); interior-wide=165034cd (luma 140.02, std 62.06); cop-closeup=21365e5f (luma 140.92, std 64.11); ceiling-detail=c9e1400f (luma 131.87, std 76.91); door-lobby=6fc5976e (luma 198.76, std 47.76).
- Dev server: started manually at http://127.0.0.1:5174/ and stopped after the run (no dev server remains on 5174).
