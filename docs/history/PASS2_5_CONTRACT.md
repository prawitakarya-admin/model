# PASS2_5_CONTRACT — Prawita Karya × SJEC (one super pass, frozen interfaces)

Read ONLY this file, `src/types/sjec.ts`, `src/data/catalog.ts`, `src/store/useAppStore.ts`, and your owned files.
`npx sculta-3d spec` once if authoring GLBs. No peer reads, no repo scans. Own only your files.

## 1. File ownership (zero overlap)
| Owner | Owned files |
|---|---|
| Q1 | `tools/sculta/mech/**`, `public/models/hero/pm-traction.glb`, `car-balustrade.glb`, `newel-cap.glb`, `src/scene/assets/MechAssetLoader.tsx` |
| Q2 | `tools/sculta/props/**`, `public/models/hero/cop-bezel.glb`, `fob340.glb`, `button-round.glb`, `button-square.glb`, `corporate-figure.glb`, `stretcher.glb`, `src/scene/assets/PropAssetLoader.tsx` |
| Q3 | `src/scene/CameraRig.tsx`, `StudioStage.tsx`, `StudioCanvas.tsx`, `PerformanceGuard.tsx`, `DebugBridge.tsx` |
| Q4 | `src/scene/env/UseCaseEnvironment.tsx`, `src/scene/env/LobbyPortal.tsx` |
| Q5 | `src/scene/crowd/ArchitecturalCrowd.tsx`, `src/scene/crowd/crowdPaths.ts` |
| Q6 | `src/scene/elevator/CopHardware3D.tsx`, `CabinAssembly.tsx`, `DoorAssembly.tsx`, `src/scene/xray/ShaftXRayRig.tsx`, `MechAssemblies.tsx` |
| Q7 | `src/scene/escalator/escalatorMath.ts`, `EscalatorRig.tsx`, `EscalatorSteps.tsx`, `EscalatorBalustrade.tsx`, `EscalatorTruss.tsx` |
| Q8 | `src/ui/UseCaseOverlay.tsx`, `GuidedWizard.tsx`, `TopBar.tsx`, `ConfigDock.tsx`, `CameraBar.tsx`, `AppShell.tsx`, `src/i18n/translations.ts`, `src/index.css` |
| Lead | `package.json`, `src/types/sjec.ts`, `src/data/catalog.ts`, `src/store/useAppStore.ts`, `src/App.tsx`, `PASS2_5_CONTRACT.md`, `HANDOFF_PASS2_5.md` |

Untouched legacy files remain: `src/scene/sim/*`, `src/scene/xray/HotspotMarkers.tsx`, `geometry.ts`, `hooks.ts`, `placement.ts`, `commands.ts`, `materials/*`, `ui/tabs/*`, `ui/DockPrimitives.tsx`, `EmbedControls.tsx`, `HotspotDrawer.tsx`, `LocaleSwitch.tsx`, `ModeSwitch.tsx`, `XRayToolbar.tsx`, `useUiStore.ts`, `previews.tsx`, `finishVisuals.ts`.

## 2. Frozen Lead contracts (already implemented)
- Types: `UseCaseId`, `ExperienceMode`, `GuidedStepId`, `FocusTargetId`; `SjecDebugBridge` + `setUseCase, dismissUseCasePicker, setExperienceMode, setGuidedStep, focusPart, setCrowdEnabled, setMechMotion`.
- Catalog: `USE_CASE_PRESETS` (`office|mall|hospital|hotel`: `title/pitch/modelId/capacityId/presetId/productMode/specs[4]/wardrobe/focusTarget`), `MACHINE_EXPLAINER`, `getUseCasePreset(id)`, `LocalizedText`, `MachineExplainerCard`.
  Mappings: office M300 1000kg JC-002 (elevator); mall FES-302 (escalator) with elevator config M300 1600kg JR-001; hospital M670 1600kg-bed JC-003B; hotel M670 1000kg JH-001.
- Store state: `showUseCaseOverlay, useCase, experienceMode, guidedStep, focusTarget, focusNonce, crowdEnabled, mechMotion, pressedFloor` + Pass-1/2 state.
  Actions: `selectUseCase(id), skipToEngineer(), dismissUseCasePicker(), setExperienceMode(m), setGuidedStep(s), focusPart(t), setCrowdEnabled(on), setMechMotion(on), setPressedFloor(n)`.
  `focusPart` switches productMode for `esc-*`/elevator targets and forces X-Ray for `'xray'`; `setGuidedStep('tech')` forces X-Ray; steppers focus `machine-top/walls/buttons/xray`.

## 3. World coordinates (meters, Y-up)
- Elevator unchanged: cabin centered origin, floor y=0, doors +Z. Hoistway inner x±1.30, rear z=-1.15, front z=+1.15, machine beam y=2.70..2.86, hoistway top y=3.60. COP face right-front interior (`x≈+0.72, y≈1.45, z≈+0.30`, facing inward `-X`); LobbyPortal sits at `z≈+1.3..+2.2` outside doors.
- Escalator unchanged: centered x=0, truss along Z; bottom landing +Z (`z=+L/2,y=0`), top landing -Z (`z=-L/2,y=H`); `computeEscalatorLayout(config)` gives `L,H,W,Wo,inclineBottomZ,inclineTopZ`. Mall upper slab at `y=H` for `z≤-L/2`, lower slab `y=0` for `z≥+L/2`.
- GLB scale: meters, Y-up (Sculta Z-up → rotate/export per CLI; verify bbox). Origins centered at mount center unless noted; figure origin at feet center, facing +Z, height ≈1.70 m; stretcher origin floor center, long axis Z.

## 4. GLB assets (all `public/models/hero/`, pure-WASM, watertight/beveled)
Q1: `pm-traction.glb`, `car-balustrade.glb`, `newel-cap.glb` — combined `<1.2 MB`, `<20k tris`.
Q2: `cop-bezel.glb`, `fob340.glb`, `button-round.glb`, `button-square.glb`, `corporate-figure.glb`, `stretcher.glb` — combined `<1.3 MB`, `<25k tris`.
Q2 corporate-figure has named meshes exactly: `head, hair, torso, arm_l, arm_r, leg_l, leg_r, briefcase` (smooth stylized editorial proportions; no boxy blocks; no face geometry).

## 5. Frozen exports / prop signatures
```ts
// Q1 src/scene/assets/MechAssetLoader.tsx
export const MECH_HERO_PATHS: { pmTraction: string; carBalustrade: string; newelCap: string };
export interface HeroAssetProps { position?: [number,number,number]; rotation?: [number,number,number]; scale?: number | [number,number,number]; }
export function preloadMechAssets(): void;
export function PmTractionAsset(p: HeroAssetProps): JSX.Element;      // fallback if load fails
export function CarBalustradeAsset(p: HeroAssetProps): JSX.Element;
export function NewelCapAsset(p: HeroAssetProps): JSX.Element;

// Q2 src/scene/assets/PropAssetLoader.tsx
export const PROP_HERO_PATHS: { copBezel: string; fob340: string; buttonRound: string; buttonSquare: string; corporateFigure: string; stretcher: string };
export type PropAssetProps = HeroAssetProps (structurally identical, local type);
export function preloadPropAssets(): void;
export function CopBezelAsset(p: PropAssetProps): JSX.Element;
export function Fob340Asset(p: PropAssetProps): JSX.Element;
export function ButtonRoundAsset(p: PropAssetProps): JSX.Element;
export function ButtonSquareAsset(p: PropAssetProps): JSX.Element;
export function StretcherAsset(p: PropAssetProps): JSX.Element;
export type FigurePartName = 'head'|'hair'|'torso'|'arm_l'|'arm_r'|'leg_l'|'leg_r'|'briefcase';
export const FIGURE_PART_NAMES: FigurePartName[];
export const FIGURE_REST_POSE: Record<FigurePartName, { position: [number,number,number]; rotation?: [number,number,number] }>;
// Each part geometry is authored around its own joint pivot at local origin; rest pose places parts into standing figure.
export function useCorporateFigureGeometries(): Record<FigurePartName, THREE.BufferGeometry>; // useGLTF under Suspense; shared geometries

// Q3 src/scene/*.tsx
export function StudioCanvas(): JSX.Element;                 // frameloop="demand", Suspense fallback null
export function StudioStage(): JSX.Element;                  // lights, Environment 256/frames=1, CameraRig, PerformanceGuard, DebugBridge
export function CameraRig(): JSX.Element;                    // drei CameraControls; glide on focusNonce/focusTarget; instant option via debug
export function PerformanceGuard(): null;                    // gl.compile once on boot; dpr 1.5→1.0 if delta>22ms; pauses crowd during cop/buttons focus then restores
export function DebugBridge(): null;                         // wires ALL SjecDebugBridge methods incl. new Pass-2.5 hooks

// Q4
export function UseCaseEnvironment(): JSX.Element;           // office|mall|hospital|hotel|studio backdrops
export function LobbyPortal(): JSX.Element | null;           // architectural entry, uses Fob340Asset; null in studio/escalator

// Q5
export function ArchitecturalCrowd(): JSX.Element | null;    // respects crowdEnabled && !macro focus; escalator riders respect escalatorConfig.running

// Q6
export function CopHardware3D(props?: { interactive?: boolean }): JSX.Element; // uses store pressedFloor/setPressedFloor
export function CabinAssembly(props?: { xrayOpacity?: number; emergencyPower?: boolean }): JSX.Element;
export function DoorAssembly(props?: { xrayOpacity?: number }): JSX.Element;
export function ShaftXRayRig(props: { visible: boolean }): JSX.Element | null; // mounts PmTractionAsset + CarBalustradeAsset; M300 MRL vs M670 Mini-MR; mechMotion anim
export function getMechSource(): MechSource;                 // keep existing legacy exports in MechAssemblies.tsx too
export function MechCarBalustrade(props: { position?: [number,number,number]; scale?: number }): JSX.Element;

// Q7 (escalatorMath keeps Pass-2 computeEscalatorLayout/escalatorHotspotAnchors/ESCALATOR_HOTSPOT_IDS)
export function EscalatorRig(props: { config: EscalatorConfig; xrayMode: boolean }): JSX.Element; // paused default
export function EscalatorSteps(props: { layout: EscalatorLayout; running: boolean }): JSX.Element;
export function EscalatorBalustrade(props: { layout: EscalatorLayout; xrayMode: boolean }): JSX.Element; // uses NewelCapAsset
export function EscalatorTruss(props: { layout: EscalatorLayout; xrayMode: boolean }): JSX.Element;

// Q8
export function AppShell(props: { children: React.ReactNode }): JSX.Element; // renders TopBar + children + ConfigDock + CameraBar + UseCaseOverlay + GuidedWizard
export function UseCaseOverlay(): JSX.Element | null;
export function GuidedWizard(): JSX.Element | null;
export function TopBar(): JSX.Element | null;
export function ConfigDock(): JSX.Element | null;
export function CameraBar(): JSX.Element | null;
// translations: keep existing useT/translate/pickLabel/localized; add EN+ID keys for all new labels
```

## 6. StudioStage mounting order (Q3 reads store)
`<Suspense fallback={null}>`: `<CameraRig/> <PerformanceGuard/> <DebugBridge/> <UseCaseEnvironment/>`
`productMode==='elevator'`: `<LobbyPortal/> <CabinAssembly xrayOpacity={xrayMode?0.35:1}/> <DoorAssembly xrayOpacity={xrayMode?0.35:1}/> <ShaftXRayRig visible={xrayMode || mechMotion || guidedStep==='machine'}/>`
`productMode==='escalator'`: `<EscalatorRig config={escalatorConfig} xrayMode={xrayMode}/>`
Always `<ArchitecturalCrowd/>`; keep legacy `<SimController/>`, simulation rigs and `<HotspotMarkers/>` wired from the existing StudioStage file (your owned file) so Pass-2 ARD/Seismic/hotspot features remain intact.
Q4 `<UseCaseEnvironment/>` and Q6/Q7 rigs render inside the same world; no canvas-level offsets.

## 7. Budgets / gates
60 FPS target (i5-1235U Iris Xe / iPad): frameloop demand + `invalidate()` only on motion; drawCalls ≤60; tris ≤150k; textures ≤24; no postprocessing/Bloom/N8AO/transmission/skinned meshes; `<Environment resolution={256} frames={1}>`; no per-frame allocations in `useFrame`.
UI: ≥70% unobstructed viewport, no truncated labels, one 1.5px active border + check, EN/ID parity. Lead gates: `npx tsc --noEmit`, `npm run build`, one 10s headless smoke. Do not run visual critique loops.
