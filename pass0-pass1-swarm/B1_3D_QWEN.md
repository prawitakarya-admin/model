# B1_3D_QWEN — Procedural 3D Architectural Cabin & Canvas PBR Engine

**Reading Whitelist:** Read ONLY `pass0-pass1-swarm/B1_3D_QWEN.md`, `pass0-pass1-swarm/01_LEAD_CONTRACT.md`, `src/types/sjec.ts`, `src/data/catalog.ts`, `src/store/useAppStore.ts`, and your owned files under `src/scene/**`. Start editing immediately. Zero repo scans, zero peer spec reads, zero edits outside `src/scene/**`.

## Architectural Goal (Anti-Low-Poly on Integrated GPU)

Build a photorealistic, corporate architectural-grade **SJEC Passenger Elevator (`M300` / `M670`)** in React Three Fiber that locks **60 FPS on Intel Iris Xe (Axioo Hype G12)** and mid-range iPads with **zero external textures or `.glb` files**. It must look like a Leica/architectural showroom visualization, NEVER a flat low-poly game box.

## Owned Files to Create

1. `src/scene/StudioCanvas.tsx` — `<Canvas>` wrapper, lighting, studio stage, ErrorBoundary, WebGL context-loss fallback, `window.__SJEC_DEBUG__` registration.
2. `src/scene/CameraRig.tsx` — Bounded `OrbitControls` / smooth damped preset camera transitions (`hero-34`, `interior-wide`, `cop-closeup`, `ceiling-detail`, `door-lobby`) that call `invalidate()` only while moving.
3. `src/scene/materials/pbrLibrary.ts` — 100% procedural `<canvas>` PBR texture & material cache (`map`, `roughnessMap`, `bumpMap`, baked `256x256` corner AO map) with strict disposal & memoization.
4. `src/scene/materials/copCanvasTex.ts` — High-DPI (`512x1536`) procedural 2D Canvas generator for `COB050`/`COB070` COP faceplates, `CD-400` disability auxiliary panel, floor indicator (`segment-led`, `dot-matrix`, `lcd-10`), `BC001`/`BS001` tactile Braille buttons, and SJEC capacity engraving.
5. `src/scene/elevator/CabinAssembly.tsx` — Parametric millimeter-accurate 3-panel cassette walls, recessed `5 mm` dark vertical reveals, `100 mm` brushed stainless kickplate/skirting, chamfered trim, rear/side/3-side handrails (`HC-001`, `HC-002`, `HC-003`, `HC-102`, `HC-104`), COP & optional `CD-400`.
6. `src/scene/elevator/CeilingAssembly.tsx` — All 6 official SJEC ceiling architectures (`SC-101`, `SC-104`, `SC-112`, `SC-202`, `SC-203`, `SC-503`) with recessed metal frames, acrylic diffusers, recessed LED downlight trims, and zero-cost additive glow planes.
7. `src/scene/elevator/DoorAssembly.tsx` — Parametric front return panels, extruded metallic floor sill with door track grooves, narrow vs splayed architectural jambs (`CO-NARROW`, `CO-SPLAY`, `SO-NARROW`), and smoothly animated center-opening or 2-panel side-opening doors.

---

## Hard Technical Requirements & Coordinate System

### 1. Exact Millimeter Scale & Coordinate Origin
- `1 Three.js unit = 1 meter`.
- Floor finish top sits strictly at **`y = 0`**.
- Cabin center in X/Z is `(0, y, 0)`.
- **Front door wall sits at `+Z` (`z = +D/2`)** facing the viewer; **Rear wall sits at `-Z` (`z = -D/2`)**; Left wall at `-X` (`x = -W/2`); Right wall at `+X` (`x = +W/2`).
- Read active `car_w_mm`, `car_d_mm`, `car_h_mm`, `door_w_mm`, `door_h_mm` dynamically from `getCapacitySpec(modelId, capacityId)` and divide by `1000`. Every mesh (walls, reveals, ceiling, floor, handrails, COP, door jambs, sill) MUST adapt cleanly when switching `630 kg (1.1x1.4m)` -> `1000 kg (1.6x1.4m)` -> `1600 kg Hospital Bed (1.4x2.4m)` with zero gaps or z-fighting!

### 2. Anti-Low-Poly Architectural Detailing (Mandatory)
- **3-Panel Cassette Walls:** Split rear wall and both side walls into **3 architectural vertical cassettes** separated by **`5 mm` wide × `8 mm` deep matte-charcoal recessed reveal channels** (`#14171c`). Add subtle `4 mm` edge bevels or recessed dark shadow trim at ceiling and floor junctions so walls read as real fabricated SALVAGNINI stainless panels.
- **Skirting / Kickplate:** `100 mm` high brushed hairline stainless steel kickplate along bottom of rear and side walls (`12 mm` recessed or proud with clean chamfer) + `15 mm` dark floor shadow gap.
- **Exterior Structural Shell (Cutaway Framing):** Give the outer cabin carcass a clean matte architectural graphite shell (`#262b33`, wall thickness `55 mm`) with clean top structural header beam and steel base plinth (`120 mm` tall below `y = 0`) so orbiting 360° around the cabin looks like an executive engineering showcase model on a museum pedestal — NEVER thin single-sided floating planes!
- **Door Assembly:**
  - Front wall has left & right **Front Return Panels** flanking the door opening (`doorW × doorH`).
  - Include a detailed grooved **aluminum door sill** at `z = +D/2` and overhead transom header.
  - `CO-NARROW`: crisp 45 mm flat stainless jamb; `CO-SPLAY`: beveled 45-degree wide architectural jambs; `SO-NARROW`: 2-speed telescoping side-opening door panels sliding cleanly to the left (`-X`) without protruding awkwardly outside the shaft envelope.
  - When `doorOpen` toggles, animate smoothly (`0 -> 1` in ~0.9s cubic ease) via `useFrame` + `invalidate()`. Support instant snap when called via `window.__SJEC_DEBUG__.setDoorOpen(open, true)`.
- **Handrails (`y = 0.90 m` center height, `55 mm` standoff from wall):**
  - `HC-001`: 38 mm round mirror/brushed SS cylinder with machined cylindrical wall brackets & end-caps.
  - `HC-002`: Dual parallel 32 mm round SS bars (`y = 0.84 m` and `y = 0.96 m`) joined by vertical stainless stanchions.
  - `HC-003`: Flat `80 mm × 14 mm` architectural brushed bar with beveled standoffs.
  - `HC-102`: 38 mm round SS bar with warm walnut/mahogany central grip sleeve (60% span).
  - `HC-104`: 38 mm round SS bar with curved 90-degree return ends returning cleanly into the wall (EN 81-70 anti-snag).
  - Respect `handrailPlacement`: `'none'`, `'rear'` (rear wall), `'sides'` (left + right walls, clearing `COB070` COP if mounted on right side wall!), `'three-sides'` (rear + both sides).
- **COP (`COB050` / `COB070`) & Optional `CD-400`:**
  - `COB050`: Full-height (`0.22 m` wide × full car height) brushed stainless fascia integrated smoothly on the **front-right return panel** facing inward (`-Z`), OR shifted cleanly onto the right side wall if `doorW` makes the front return narrower than `0.24 m` (prevent overlap!).
  - `COB070`: Full-height (`0.24 m` wide × full car height) architectural column flush-mounted centered on the **right side wall** (`+X`) facing `-X`.
  - `CD-400` (when `auxiliaryDisabilityCop === true`): Horizontal brushed SS extruded panel (`0.42 m × 0.14 m`) mounted at `y = 1.00 m` on the left side wall (`-X`) facing `+X` with tactile buttons and wheelchair icon.
  - `copCanvasTex.ts` MUST draw high-contrast readable typography: SJEC mark, active floor display (`▲ 12` in amber/white Segment LED, crisp Dot-Matrix dots, or modern 10" dark-blue/cyan TFT LCD showing floor, load, date/time), capacity engraving (`1000 kg · 13 Persons`), circular `BC001` or square `BS001` metallic buttons with subtle illuminated rings and Braille dots, alarm/door-open/close icons, and perforated intercom grille.

### 3. 100% Procedural Canvas PBR Library (`pbrLibrary.ts`)
Generate offscreen `<canvas>` textures (`512x512` or `1024x1024`, `SRGBColorSpace` for albedo maps, linear for roughness/bump, `anisotropy = 4`, cached by key so switching finishes causes ZERO stutter or memory growth):
- **`hairline-ss`**: Fine horizontal/vertical anisotropic brushed micro-streaks in albedo, roughness variation (`0.22–0.38`), and subtle bump lines so Lightformers streak realistically across stainless panels!
- **`mirror-ss`**: Ultra-clean low-roughness metallic surface (`roughness: 0.08–0.12`, high envMapIntensity `1.4`) with micro-polish variation.
- **`etched-geo` (`ES-002` / `TI-GOLD-ET`)**: Crisp repeating architectural diamond/lattice satin-etched pattern contrasting matte etched motifs (`roughness: 0.42`) against glossy mirror background (`roughness: 0.10`) in the `roughnessMap` and `bumpMap`.
- **`etched-wave` (`ES-003`)**: Flowing vertical architectural wave/ribbon etching combining mirror and satin roughness contrast.
- **`wood-walnut` (`FM088`)**: Rich layered procedural walnut grain with warm dark/amber streaks, subtle cathedral grain rings, and satin matte roughness (`0.48–0.62`).
- **`fluted-3d` (`FM102`)**: Architectural crisp vertical/horizontal 3D fluted ribs via normal/bump shading + soft warm-white albedo.
- **`painted-steel` (`RAL7035`)**: Subtle powder-coat micro-orange-peel bump + satin metallic sheen.
- **Floors (`BN2031`, `BN2038`, `DP-001`, `DP-004`, `DS-007`, `DS-010`, `FL-103`)**:
  - `pvc-light` / `pvc-dark`: Fine commercial mineral-fleck vinyl terrazzo texture.
  - `marble-*`: Layered multi-octave veined marble + authentic architectural **inlay border frames** matching the official SJEC floor catalog (`DP-001` cream + crisp black border frame, `DP-004` white Carrara + dark geometric border, `DS-007` white marble center + dark charcoal side runners, `DS-010` white marble + speckled center stripe, `FL-103` warm cream + dark espresso/gold double frame). Give marble floors crisp specular sheen (`roughness: 0.12–0.20`, `envMapIntensity: 1.15`).
- **Baked Corner AO Map (`256x256`)**: Soft radial/edge darkening gradient applied subtly to walls/floor so corners feel grounded without real-time SSAO.

### 4. Integrated-GPU Studio Stage & Lighting (`StudioCanvas.tsx`)
- `<Canvas frameloop="demand" dpr={[1, 1.5]} shadows={false} gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}>`
- **NO** `@react-three/postprocessing`, **NO** real-time shadow maps, **NO** `transmission`.
- `<Environment resolution={256} frames={1}>` containing 4 architectural `<Lightformer>` studio softboxes (overhead warm-neutral softbox, left cool fill strip, right warm accent strip, front reflection card) so brushed and mirror stainless steel immediately looks rich and metallic instead of flat grey!
- Inside cabin illumination: 1 soft interior `pointLight` (intensity tuned carefully so walls are bright, inviting, and never blown out) + emissive acrylic ceiling diffusers + zero-cost additive glow planes (`AdditiveBlending`, `depthWrite: false`, canvas gradient).
- `<ContactShadows position={[0, -0.121, 0]} frames={1} resolution={256} opacity={0.42} scale={8} blur={2.2} far={3} />` on a sleek gallery floor disc that adapts smoothly to `studioTheme` (`gallery-light`: `#eef1f5` architectural white-grey studio vs `boardroom-dark`: `#0d1117` obsidian showroom).
- **Performance Invariants:** Keep total scene `drawCalls <= 45` and `textures <= 24`.

### 5. Camera Presets & Debug Hook (`CameraRig.tsx` + `StudioCanvas.tsx`)
Implement exact bounded `OrbitControls` (`minDistance={0.65}`, `maxDistance={6.2}`, `maxPolarAngle={Math.PI * 0.52}`, `enableDamping`, calling `invalidate()` on `change` and during lerp):
- `hero-34`: Elevated 3/4 architectural showcase view from front-right (`[2.25, 1.48, 3.15]` -> target `[0, 1.12, 0]`) looking straight into the open luxury cabin and front jambs.
- `interior-wide`: Stepping inside the cabin threshold (`[0.0, 1.28, 1.45]` -> target `[0, 1.15, -0.55]`) showcasing all 3 cassette walls, ceiling, handrail, and marble inlay floor.
- `cop-closeup`: Dynamically aims directly at whichever wall holds `COB050` (front-right return) or `COB070` (right side wall) so the executive can read the display and Braille buttons clearly.
- `ceiling-detail`: Low upward architectural tilt (`[-0.55, 0.72, 0.95]` -> target `[0, 2.22, -0.15]`) highlighting the active `SC-*` ceiling diffuser and LEDs.
- `door-lobby`: Front-on lobby elevation (`[0.0, 1.22, 3.35]` -> target `[0, 1.15, 0.4]`) showcasing front jambs (`CO-NARROW`/`CO-SPLAY`/`SO-NARROW`) and animated doors.

Register `window.__SJEC_DEBUG__` cleanly on mount and clean up on unmount.
