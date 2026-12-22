# PASS 2.6 CONTRACT — Clean Scene + UI Rebuild (Frozen Interfaces)

Read ONLY this file, `src/types/sjec.ts`, `src/data/catalog.ts`, `src/store/useAppStore.ts`, and your owned files.
All builders run on `bailian-cli/qwen4-max`. Do not edit files outside your ownership. Do not run visual critic loops.
Legacy files not in the new ownership list will be removed by the Lead; never import them.

## 1. Ownership (zero overlap)
| Owner | Owned files |
|---|---|
| Q1 | `tools/sculta/**`, `public/models/mech/**`, `src/scene/assets/AssetLoader.tsx` |
| Q2 | `src/scene/CameraRig.tsx`, `StudioStage.tsx`, `StudioCanvas.tsx`, `PerformanceGuard.tsx`, `DebugBridge.tsx` |
| Q3 | `src/scene/env/EnclosedEnvironment.tsx`, `src/scene/env/LobbyPortal.tsx` |
| Q4 | `src/scene/elevator/CopAssembly3D.tsx`, `CabinAssembly.tsx`, `ObservationCabin.tsx`, `CeilingAssembly.tsx`, `DoorAssembly.tsx`, `src/scene/materials/pbrLibrary.ts` |
| Q5 | `src/scene/xray/ShaftXRayRig.tsx`, `MechAssemblies.tsx`, `src/scene/sim/SimController.tsx`, `ArdSequence.tsx`, `SeismicSequence.tsx`, `src/scene/crowd/RiggedPeople.tsx` |
| Q6 | `src/scene/escalator/escalatorMath.ts`, `EscalatorRig.tsx`, `EscalatorSteps.tsx`, `EscalatorBalustrade.tsx`, `EscalatorTruss.tsx` |
| Q7 | `src/ui/UseCaseOverlay.tsx`, `GuidedWizard.tsx`, `TopBar.tsx`, `ConfigDock.tsx`, `ViewportControls.tsx`, `AppShell.tsx`, `src/i18n/translations.ts`, `src/index.css` |
| Lead | `src/types/sjec.ts`, `src/data/sjecCatalog.json`, `src/data/catalog.ts`, `src/store/useAppStore.ts`, `src/App.tsx`, `PASS2_6_CONTRACT.md`, `HANDOFF_PASS2_6.md`, config files |

## 2. World coordinates (meters, Y-up)
- Elevator world: cabin centered origin, floor y=0, doors +Z; hoistway inner x ±1.30, z ±1.15, top y=3.60.
- Elevator room box for camera: x ±6, y 0..4.4, z -5..9. Lobby floor in front of doors z > 1.3.
- Escalator/conveyor world: centered x=0, truss along Z; bottom landing +Z (z=+L/2, y=0), top landing -Z (z=-L/2, y=H).
- Escalator room box for camera: x ±12, y 0..12, z -16..16.
- All cameras clamped inside room bounds, `minPolarAngle=0.25`, `maxPolarAngle=π*0.49`.

## 3. Frozen component exports
```ts
// Q1 src/scene/assets/AssetLoader.tsx
export const MECH_PATHS = { pmTractionMrl: '/models/mech/pm-traction-mrl.glb', pmTractionMra: '/models/mech/pm-traction-mra.glb', overspeedGovernor: '/models/mech/overspeed-governor.glb', carBalustrade: '/models/mech/car-balustrade.glb', copFrame: '/models/mech/cop-frame.glb', fob340: '/models/mech/fob340.glb', buttonBc001: '/models/mech/button-bc001.glb', buttonBs001: '/models/mech/button-bs001.glb', escNewel: '/models/mech/esc-newel.glb' } as const;
export interface AssetProps { position?: [number, number, number]; rotation?: [number, number, number]; scale?: number | [number, number, number]; visible?: boolean; }
export function preloadMechAssets(): void;
export function PmTractionMrlAsset(p: AssetProps): JSX.Element; // + PmTractionMraAsset, OverspeedGovernorAsset, CarBalustradeAsset, CopFrameAsset, Fob340Asset, ButtonBc001Asset, ButtonBs001Asset, EscNewelAsset
// Each wraps GLB with procedural fallback; GLB origin at mount center, Y-up, meter scale.

// Q2
export function StudioCanvas(): JSX.Element; // full-bleed Canvas, frameloop="demand", dpr [1,2], ErrorBoundary
export function StudioStage(): JSX.Element;  // lights + Environment(256, frames=1) + CameraRig/PerformanceGuard/DebugBridge
export function CameraRig(): JSX.Element;    // CameraControls + dollyToCursor + boundary clamp + focus glide
export function PerformanceGuard(): null;    // pre-warm once, dpr clamp, no per-frame alloc
export function DebugBridge(): null;         // wires ALL SjecDebugBridge methods from types

// Q3
export function EnclosedEnvironment(): JSX.Element | null; // reads productCategory/useCase; full enclosed room + ceiling + 4 walls + floor
export function LobbyPortal(): JSX.Element | null; // elevator entry portal; uses Fob340Asset; null for escalator/conveyor

// Q4
export function getPbrMaterial(key: 'steel'|'hairline'|'mirror'|'darkTi'|'goldTi'|'bronzeTi'|'champagneTi'|'yellow'|'red'|'rubber'|'glass'|'walnut'|'terrazzo'|'travertine'|'concrete'|'truss'|'led'|'dark'): THREE.MeshStandardMaterial;
export function CopAssembly3D(props?: { interactive?: boolean }): JSX.Element; // local group, all buttons inside bezel
export function CabinAssembly(props?: { xrayOpacity?: number }): JSX.Element;  // reads activeModel/config; delegates observation/cargo
export function ObservationCabin(props?: { xrayOpacity?: number }): JSX.Element;
export function CeilingAssembly(props: { code: string }): JSX.Element;
export function DoorAssembly(props?: { xrayOpacity?: number }): JSX.Element;

// Q5
export function ShaftXRayRig(props: { visible: boolean }): JSX.Element | null; // reads activeModel/xrayMode/mechMotion/simMode; MRL vs MRA
export function getMechSource(): MechSource;
export function SimController(): JSX.Element | null; // reads simMode/simPhase; renders ARD/seismic visuals
export function ArdSequence(): JSX.Element | null;
export function SeismicSequence(): JSX.Element | null;
export function RiggedPeople(): JSX.Element | null; // reads crowdEnabled; fetch-check /models/people/*.glb; null if missing

// Q6
export interface EscalatorLayout { config: EscalatorConfig; model: EscalatorModelSpec; riseM: number; lengthM: number; widthM: number; outerWidthM: number; angleDeg: number; stepCount: number; isConveyor: boolean; isHorizontalWalk: boolean; inclineBottomZ: number; inclineTopZ: number; lowerLandingZ: number; upperLandingZ: number; }
export interface ReactionForces { R1: number; R2: number; R3: number; R4?: number; unit: 'kN'; note: string; }
export function computeEscalatorLayout(config: EscalatorConfig): EscalatorLayout;
export function computeReactionForces(config: EscalatorConfig): ReactionForces;
export function EscalatorRig(props: { config: EscalatorConfig; xrayMode: boolean }): JSX.Element;
export function EscalatorSteps(props: { layout: EscalatorLayout; running: boolean }): JSX.Element; // starts paused
export function EscalatorBalustrade(props: { layout: EscalatorLayout; xrayMode: boolean }): JSX.Element;
export function EscalatorTruss(props: { layout: EscalatorLayout; xrayMode: boolean }): JSX.Element;

// Q7
export function AppShell(props: { children: React.ReactNode }): JSX.Element; // TopBar + children + ConfigDock + GuidedWizard + ViewportControls + UseCaseOverlay
export function TopBar(): JSX.Element | null; // 4 elements only: brand, 3-way category pill, Guided|Engineer + EN|ID
export function UseCaseOverlay(): JSX.Element | null; // 6 cards with /images/use-cases/<id>.webp fallback + Skip to Engineer
export function GuidedWizard(): JSX.Element | null; // product-aware 4 steps (elevator vs escalator/conveyor), never mixes modes
export function ConfigDock(): JSX.Element | null; // engineer workbench, product-aware
export function ViewportControls(): JSX.Element | null; // slim floating bottom-left: Use Case, Doors/Play, X-Ray, Theme, optional People
// src/i18n/translations.ts: export useT(), translate(key, locale), pickLabel(localized), localized; EN/ID parity for all visible labels.
```

## 4. Store snapshot & actions (`useAppStore`)
State: `locale, studioTheme, presentationMode, embedMode, doorOpen, cameraPreset, cameraNonce, config, productCategory, productMode, activeModel, xrayMode, simMode, simPhase, activeHotspot, escalatorConfig, conveyorConfig, showUseCaseOverlay, useCase, experienceMode, guidedStep, focusTarget, focusNonce, crowdEnabled, mechMotion, pressedFloor, peopleAvailable`.
Actions: `setLocale, setStudioTheme, togglePresentationMode, setPresentationMode, setDoorOpen, toggleDoorOpen, setCameraPreset, setModel, setCapacity, applyPreset, patchConfig, setProductCategory, setProductMode, setActiveModel, setXrayMode, toggleXrayMode, setSimMode, setSimPhase, selectHotspot, patchEscalatorConfig, patchConveyorConfig, toggleEscalatorRunning, toggleConveyorRunning, selectUseCase, skipToEngineer, dismissUseCasePicker, openUseCasePicker, setExperienceMode, setGuidedStep, focusPart, setCrowdEnabled, setMechMotion, setPressedFloor, setPeopleAvailable`.

## 5. Rendering rules / budgets
- `frameloop="demand"`; call `invalidate()` only during motion/animation; no per-frame allocations in `useFrame`.
- `drawCalls <= 65`, `tris <= 150k`, `textures <= 24`; no EffectComposer/Bloom/N8AO/transmission/skinned-mesh crowd; Environment 256 frames=1.
- Escalator/conveyor `running` starts false; Space toggles play. Elevator `xrayMode` shows hoistway. COP buttons must remain inside local bezel bounds.
- People: only render real rigged Mixamo GLBs if present in `public/models/people/`; otherwise `null` (zero mannequins).
- Floor/wall enclosed environments: no visible white void at legal camera angles. Camera boundary matches Section 2.
- UI: anti-CAD calm, minimal, EN/ID parity, no truncated labels at 1366x768 and 1024x768, ≥70% viewport unobstructed when not overlay/dock.
