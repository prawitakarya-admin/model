# log.md — progress (feat/spatial-pitch-theater)

## Task 0 — route spine ✅
- Cloned, audited (Pass 2.6 scene: 286 draw calls, diagonal shadow striping, crowd loader pointed at old `person_*.glb` names so no people rendered).
- `src/main.tsx` → `/` Landing (eager, zero three) | `/showroom` lazy `src/showroom/Showroom.tsx`.
- `public/_redirects` = `/* /index.html 200`.
- Build: `/` JS = index 1.8 KB gz + vendor-react 67.9 KB gz; three is lazy only.

## Task 1 — showroom rewrite ✅
- New `src/showroom/scene/`: merged-geometry Builder, procedural 1024 textures, 6 worlds (lobby.ts, atrium.ts), AO vertex strips, PMREM bake, soft PCF 2048 shadows.
- Elevator: one kinematic sim (IDLE_OPEN→DOOR_CLOSING→ACCEL→CRUISE→DECEL→LEVELING→DOOR_OPENING), N-curve, sheave ω=2v/r, rope scroll, counterweight, regen pulse, standby dimming, digits on COP/FOB340/DZD-1 from one atlas.
- Escalator: arc-length spline (R1 1.5 m, R2 2.7 m), horizontal treads, comb dive, handrail 0.5 m/s; moving walk FEW in transit.
- Crowd: manifest-driven, Meshopt local decoder, 1 draw per character, props merged, yield + hide rules.
- Camera: orbit (multi-ray guard, hit−0.30), walk (WASD/arrows/drag/tap, 1.68 m, 2.4 m/s, r 0.35), tour; `window.__SJEC_DEBUG__`.
- Stories verified headless: ride (car floor 1→8, COP ↑2 lit), ARD (1.35 m → floor 1, doors open), seismic (stops floor 2 at 3.5 m, opens, shakes). Budgets 46–64 draws, 20–23 textures, 0 errors.

## Task 2 — world stills ✅
- `tools/capture-world-stills.mjs` drives the real `/showroom?capture=1` (HUD hidden, crowd loaded) at 1280×800 @2x = 2560×1600, then sharp → 1600×1000 webp.
- hero 64 KB · office 64 · hospital 37 · hotel 67 · mall 99 · transit 70 · cargo 41 · og-card.jpg 58 KB (1200×630, title strip). All visually checked. 0 console errors.
- Added a persistent "Architectural Reference Concept" label to every showroom view (also in stills and kiosk).

## Task 3 — landing + HUD audit ✅
Audited at 1440×900 and 390×844 in headless Chromium; fixed:
1. Hero headline filled the whole first screen and pushed the proof ribbon below the fold → 2-col 1fr/1fr, smaller clamp, hero + ribbon now fit 1440×900.
2. Sticky header was 92% translucent; ribbon numerals showed through → solid alabaster.
3. Footer kiosk link printed the raw `(?kiosk=1)` query → plain label.
4. Mobile header wrapped to two rows (95 px) → lockup collapses to the PK mark ≤480 px, one row.
5. Showroom on 390×844 showed only one door (fixed 40° FOV) → FOV widens with portrait aspect (up to 72°).
6. Mobile scene label covered the Walk/Orbit row; hint covered the Panel button → moved/narrowed.
No horizontal overflow at 390 px. `/` initial JS ≈ 76 KB gz (index + vendor-react), zero canvases.
