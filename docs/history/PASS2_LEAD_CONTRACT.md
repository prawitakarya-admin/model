# PASS2_LEAD_CONTRACT — Prawita Karya × SJEC (Pass 2 swarm, frozen interfaces)

## 0. Toolchain (detected)
- `npx --no-install sculta-3d --version` → `sculta 0.4.7` (npm pkg `sculta-3d@0.4.7` installed; WASM). CLI: `npx --no-install sculta-3d eval --strict --scene --out X.glb script.sculta` (also `spec`, `lint`, `render --view iso --render p.png`). `sculta eval --scene --out` always pass `--scene` for multi-part. Read `node_modules/sculta-3d/SKILL.md` only if needed. Forma binary `forma` not present.
- `mechSource` = `'sculta-glb'` if the 5 GLBs load, else `'procedural-r3f'` (Q2 reports truthfully via `getMechSource()`).

## 1. File ownership (zero overlap; only owner edits)
| Owner | Files |
|---|---|
| Lead | `package.json`, `src/types/sjec.ts`, `src/data/sjecCatalog.json`, `src/data/catalog.ts`, `src/store/useAppStore.ts`, `src/App.tsx`, `HANDOFF_PASS2.md`, this file |
| Q1 | `src/scene/StudioStage.tsx`, `src/scene/CameraRig.tsx`, `src/scene/StudioCanvas.tsx`, `src/scene/materials/pbrLibrary.ts`, `src/scene/elevator/CeilingAssembly.tsx`, `src/scene/DebugBridge.tsx` |
| Q2 | `tools/forma/**`, `public/models/mech/**`, `src/scene/xray/MechAssemblies.tsx`, `src/scene/xray/ShaftXRayRig.tsx`, `src/scene/xray/HotspotMarkers.tsx` |
| Q3 | `src/scene/sim/SimController.tsx`, `src/scene/sim/ArdSequence.tsx`, `src/scene/sim/SeismicSequence.tsx`, `src/scene/elevator/CabinAssembly.tsx`, `src/scene/elevator/DoorAssembly.tsx` |
| Q4 | `src/scene/escalator/escalatorMath.ts`, `EscalatorRig.tsx`, `EscalatorSteps.tsx`, `EscalatorBalustrade.tsx`, `EscalatorTruss.tsx` (all under `src/scene/escalator/`) |
| Q5 | `src/ui/ModeSwitch.tsx`, `src/ui/XRayToolbar.tsx`, `src/ui/HotspotDrawer.tsx`, `src/ui/tabs/EscalatorTab.tsx` |
| Q6 | `src/ui/TopBar.tsx`, `src/ui/ConfigDock.tsx`, `src/ui/CameraBar.tsx`, `src/ui/EmbedControls.tsx`, `src/ui/AppShell.tsx`, `src/i18n/translations.ts`, `src/index.css` |
| V1 | `verify/**` only (incl. `playwright-critic.mjs`, `screenshots-pass2/`, `DESIGN_AUDIT_CYCLE2.md`) |

Do NOT edit `src/scene/geometry.ts`, `hooks.ts`, `placement.ts`, `commands.ts`, `materials/copCanvasTex.ts`, `src/ui/tabs/*` (except Q5 EscalatorTab), `src/main.tsx`, `src/scene/elevator/__*`(none), `src/scene/__verify2__/**`.

## 2. Frozen store (`src/store/useAppStore.ts`) — state + actions
State added: `productMode: 'elevator'|'escalator'`, `xrayMode: boolean`, `simMode: 'idle'|'ard'|'seismic'`, `simPhase: number(0..1)`, `activeHotspot: HotspotId|null`, `escalatorConfig: { modelId:'FES-302'|'FES-352'|'FEH302', riseMm:4500, stepWidthMm:600|800|1000, balustrade:'slim-glass'|'inclined-ss', skirtLed:true, combLed:true, running:false (PAUSED default) }`.
Actions: `setProductMode(mode)` (camera→`hero-34`/`esc-hero`, sim→idle/0, clears hotspot), `setXrayMode(on)` (off resets sim), `toggleXrayMode()`, `setSimMode(mode)` (phase→0; non-idle forces xray on in elevator), `setSimPhase(0..1)`, `selectHotspot(id|null)`, `patchEscalatorConfig(partial)` (clamps rise 3000–9000, step 50), `toggleEscalatorRunning()`.
Pass-1: `locale, studioTheme, presentationMode, embedMode, doorOpen, cameraPreset, cameraNonce, config` + their setters.

## 3. Catalog helpers (`src/data/catalog.ts`)
`escalatorModels` (`EscalatorModelSpec`), `getEscalatorModel(id)`, `computeEscalatorLengthMm(modelId, riseMm)` = `aa + rise*cc_factor + bb` (FES-302 2195+1.732H+2449; FES-352 2229+1.428H+2510; FEH302 2255+1.732H+2625), `outerWidthForStepWidth(600|800|1000)` → `837|1037|1237`, `hotspots` (14 `HotspotDef`), `getHotspotById`, `getHotspotsByProduct('elevator'|'escalator')`, `CAMERA_PRESETS` (9: 5 Pass-1 + `xray-full`,`esc-hero`,`esc-truss`,`esc-comb`), `ELEVATOR_CAMERA_IDS`, `ESCALATOR_CAMERA_IDS`, `getCameraPresetMeta(id)`, `ESCALATOR_STEP_WIDTHS`.
Types (`src/types/sjec.ts`): `ProductMode, EscalatorModelId, StepWidthMm, BalustradeType, SimMode, EscalatorConfig, HotspotId, ElevatorHotspotId, EscalatorHotspotId, HotspotDef ({id, product, anchor:[x,y,z], codeRef, title:{en,id}, summary:{en,id}, oemEdge:{en,id}}), MechSource`; `CameraPresetId` extended; `SceneMetrics.mechSource?` (+ `productMode?, simMode?, simPhase?, escalatorRunning?, hotspotCount?`); `SjecDebugBridge` extended: `setProductMode, setXrayMode, setSimMode, selectHotspot, setEscalatorConfig`.

## 4. World coordinates (meters, Y-up)
- **Elevator**: cabin centered on origin, floor `y=0`, doors face `+Z`. Fixed hoistway frame: inner walls `x=±1.30`, rear `z=-1.15`, front `z=+1.15`, pit floor `y=-1.15`, overhead machine beam `y=2.70..2.86` spanning x (machines sit on top, so machine anchor centers are y≈2.92–3.02), hoistway top slab `y=3.60`. Q2 `ShaftXRayRig` + all elevator mechanical props + Q2 `MechAssemblies` sit in this frame, no offset. Hotspot anchors live in `catalog.hotspots` (8 elevator): ecom-controller `[1.2,1.25,-0.45]`, pm-traction `[0,3.02,-0.35]`, ucmp-brake `[0.52,2.98,-0.35]`, ard-rescue `[1.2,2.05,-0.45]`, seismic-sensor `[-1.2,1.62,-0.78]`, ir-curtain `[0.47,1.15,0.78]`, overspeed-governor `[-0.92,2.92,-0.45]`, fireman-return `[-0.62,1.42,0.74]`. Place the 5 GLBs (pm-traction, ucmp-brake, governor, ecom-cabinet, seismic-sensor) at those anchors (ucmp-brake attaches to traction sheave right side).
- **Escalator**: centered `x=0`, truss along Z; bottom landing at **+Z** (`z=+L/2`, `y=0`), top landing at **-Z** (`z=-L/2`, `y=H`), steps span `x∈[-W/2,W/2]`, outer width `Wo` symmetric. `L,H,W` meters from `computeEscalatorLayout`. Catalog escalator anchors = nominal FES-302 @ H=4500 (L=12438): comb-switch `[0.32,0.06,5.9]`, skirt-brushes `[0.58,0.82,2.78]`, anti-climb `[0.66,0.66,5.3]`, handrail-monitor `[-0.66,5.32,-5.98]`, step-chain-guard `[-0.5,2.05,0.1]`, econ-aux-brake `[0,3.72,-5.2]`.

## 5. Frozen cross-boundary exports
**Q2 — `src/scene/xray/MechAssemblies.tsx`** (all named exports):
```ts
export function getMechSource(): MechSource;              // 'sculta-glb' once a GLB loaded, 'procedural-r3f' on fallback
export function markMechGlbUsed(): void;                  // call after successful GLB mount (or internal)
export const MECH_GLB_IDS: ['pm-traction','ucmp-brake','governor','ecom-cabinet','seismic-sensor'];
export function MechPmTraction(props:{ position?: [number,number,number]; scale?: number }): JSX.Element;
export function MechUcmpBrake(...): JSX.Element;
export function MechGovernor(...): JSX.Element;
export function MechEcomCabinet(...): JSX.Element;
export function MechSeismicSensor(...): JSX.Element;
```
GLBs: `public/models/mech/{pm-traction,ucmp-brake,governor,ecom-cabinet,seismic-sensor}.glb`, each > 4 KB, sum < 1.5 MB, Y-up, origin at mount center, meter scale, beveled, watertight. `ShaftXRayRig` renders the props + steel T-rails, counterweight, 2:1 ropes, beam, pit buffers, single-pass translucent shaft frame (`transparent`, `depthWrite:false`, **no `transmission`**). `HotspotMarkers` for escalator mode calls `escalatorHotspotAnchors(config)` from `../escalator/escalatorMath` (Q4).
**Q2 — `src/scene/xray/ShaftXRayRig.tsx`**: `export function ShaftXRayRig(props: { visible: boolean; carDims: { widthM: number; depthM: number; heightM: number }; simMode: SimMode; simPhase: number }): JSX.Element | null` (returns null when `!visible`).
**Q2 — `src/scene/xray/HotspotMarkers.tsx`**: `export function HotspotMarkers(props: { productMode: ProductMode; visible: boolean; activeHotspot: HotspotId | null; onSelect: (id: HotspotId) => void }): JSX.Element | null` (null when `!visible`; reads `escalatorConfig`/`config` via store; sweep highlight ring on active).
**Q3 — `src/scene/sim/SimController.tsx`**: `export function SimController(): null` (mounted once by Q1; deterministic `useFrame` driver; `simPhase 0→1` over 8 s while `simMode!=='idle'`; calls `invalidate()` every active frame, stops at 1; mounts `<ArdSequence/>`/`<SeismicSequence/>` itself; does NOT mutate global `doorOpen`).
**Q3 — `ArdSequence.tsx` / `SeismicSequence.tsx`** named exports `ArdSequence(): JSX.Element | null`, `SeismicSequence(): JSX.Element | null` (read store; world-space lights/rings; `depthWrite:false`, no transmission).
**Q3 — `CabinAssembly.tsx`**: `export function CabinAssembly(props?: { xrayOpacity?: number; emergencyPower?: boolean }): JSX.Element` (backwards compatible: no-arg still valid; `xrayOpacity` default 1; when < 1 outer wall panel materials go single-pass transparent cutaway, structural frame/cove stays legible; `emergencyPower` boosts cool cabin emergency light WITHOUT adding >2 new textures). `DoorAssembly.tsx`: `export function DoorAssembly(props?: { xrayOpacity?: number }): JSX.Element`. Both may read `simMode/simPhase` from store (ARD: doors open at phase > 0.70; Seismic: doors open at phase > 0.25; otherwise `doorOpen`).
**Q4 — `src/scene/escalator/escalatorMath.ts`** (pure TS, no three imports):
```ts
export interface EscalatorLayout { modelId: EscalatorModelId; angleDeg: number; riseM: number; stepWidthM: number; outerWidthM: number; trussLengthM: number;
  aaM: number; bbM: number; inclineRunM: number; topY: number; bottomEdgeZ: number; topEdgeZ: number; inclineBottomZ: number; inclineTopZ: number;
  stepRiseM: number; stepRunM: number; stepCount: number; hotspots: Record<EscalatorHotspotId, [number, number, number]>; }
export function computeEscalatorLayout(config: EscalatorConfig): EscalatorLayout;
export function escalatorHotspotAnchors(config: EscalatorConfig): Record<EscalatorHotspotId, [number, number, number]>;
export const ESCALATOR_HOTSPOT_IDS: EscalatorHotspotId[];
```
**Q4 — `EscalatorRig.tsx`**: `export function EscalatorRig(props: { config: EscalatorConfig; xrayMode: boolean }): JSX.Element` (mounted by Q1 only when `productMode==='escalator'`; paused default → zero idle invalidate; `<InstancedMesh>` steps 2 draw calls; cladding fades when `xrayMode`).
**Q5 — UI** (all read store; no props required except below):
```ts
// src/ui/ModeSwitch.tsx
export function ModeSwitch(props?: { compact?: boolean }): JSX.Element;
// src/ui/XRayToolbar.tsx  (inline pill to sit INSIDE CameraBar row, never a second bar)
export function XRayToolbar(props?: { inline?: boolean }): JSX.Element;
// src/ui/HotspotDrawer.tsx  (rendered by Q6 ConfigDock in place of tabs+panel; returns null if activeHotspot===null)
export function HotspotDrawer(): JSX.Element | null;
// src/ui/tabs/EscalatorTab.tsx  (full dock body for escalator mode: own eyebrow/section headings; uses computeEscalatorLengthMm/outerWidthForStepWidth from catalog)
export function EscalatorTab(): JSX.Element;
```
Q6 `ConfigDock`: if `activeHotspot` → dock shell renders `<HotspotDrawer/>` only; else if `productMode==='escalator'` → `<EscalatorTab/>`; else Pass-1 tablist/tabs. `TopBar` mounts `<ModeSwitch/>`; `EmbedControls` mounts `<ModeSwitch compact/>`; `CameraBar` mounts `<XRayToolbar inline/>` in the same pill row and lists `ELEVATOR_CAMERA_IDS` or `ESCALATOR_CAMERA_IDS`.

## 7. Frozen Pass-2 i18n keys (Q5 consumes via `useT()`; Q6 MUST add every key to BOTH `en` and `id` in `src/i18n/translations.ts`)
`mode.label`, `mode.elevator`, `mode.escalator`, `mode.groupAria`, `xray.toggle`, `xray.aria`, `sim.label`, `sim.ard`, `sim.seismic`, `sim.stop`, `sim.phase`, `sim.toolbarAria`, `esc.motion.play`, `esc.motion.pause`, `esc.motion.aria`, `hotspot.standard`, `hotspot.oemEdge`, `hotspot.prev`, `hotspot.next`, `hotspot.close`, `hotspot.counter`, `hotspot.eyebrow`, `hotspot.aria`, `esc.tabTitle`, `esc.model.label`, `esc.model.fes302`, `esc.model.fes352`, `esc.model.feh302`, `esc.rise.label`, `esc.stepWidth.label`, `esc.balustrade.label`, `esc.balustrade.slimGlass`, `esc.balustrade.inclinedSs`, `esc.led.skirt`, `esc.led.comb`, `esc.readout.length`, `esc.readout.outerWidth`, `esc.readout.angle`, `esc.readout.steps`, `esc.motion.label`, `esc.motion.running`, `esc.motion.paused`, `esc.note.default`, `esc.duty.fes302`, `esc.duty.fes352`, `esc.duty.feh302`, `esc.formula`.
Vars: `hotspot.counter` → `{i}`, `{n}`; `esc.formula` → `{a}`, `{f}`, `{b}`.
Hotspot title/summary/oemEdge/codeRef + escalator series/duty + camera labels come from `catalog.ts` (Q5 picks `hotspot.title[t.locale]` etc., `getEscalatorModel(id).duty_en|duty_id`).

## 6. Hard budgets (all builders + V1 enforce)
`frameloop="demand"` (invalidate only on camera flights, door travel, active sim, running escalator steps) · BANNED: `@react-three/postprocessing`, EffectComposer, Bloom, N8AO, `MeshPhysicalMaterial.transmission` · drawCalls ≤45 elevator / ≤50 X-Ray & escalator · tris ≤120,000 · textures ≤24 across full theme/locale/preset/xray/escalator churn · JS ≤750 KB gz · mechanical GLB total <1.5 MB · `npx tsc --noEmit` + `npm run build` exit 0. Scope: M300, M670, FES-302, FES-352, FEH302 only. UI: viewport openness ≥68% at 1366×768 & 1024×768, no two bottom bars, no two side panels, micro-label ≥11 px, `tabular-nums` mono for metrics, crimson `#C8102E` only as single active accent/status dot, glass alpha ~0.92 / blur 10–12 px, ≥44 px coarse-pointer targets, EN/ID parity.
