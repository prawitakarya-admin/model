export type Locale = 'en' | 'id';
export type StudioTheme = 'gallery-light' | 'boardroom-dark';
export type ModelId = 'sjec-m300' | 'sjec-m670';
export type HandrailPlacement = 'none' | 'rear' | 'sides' | 'three-sides';
export type CopCode = 'COB050' | 'COB070';
export type DisplayCode = 'segment-led' | 'dot-matrix' | 'lcd-10';
export type ButtonCode = 'BC001' | 'BS001';
export type DoorTypeCode = 'CO-NARROW' | 'CO-SPLAY' | 'SO-NARROW';
export type CameraPresetId =
  | 'hero-34'
  | 'interior-wide'
  | 'cop-closeup'
  | 'ceiling-detail'
  | 'door-lobby'
  | 'xray-full'
  | 'esc-hero'
  | 'esc-truss'
  | 'esc-comb';

/* ───────────────────────── Pass 2 additive contracts (backwards-compatible) ───────────────────────── */

export type ProductMode = 'elevator' | 'escalator';
export type EscalatorModelId = 'FES-302' | 'FES-352' | 'FEH302';
export type StepWidthMm = 600 | 800 | 1000;
export type BalustradeType = 'slim-glass' | 'inclined-ss';
export type SimMode = 'idle' | 'ard' | 'seismic';

/* ───────────────────────── Pass 2.5 additive contracts (backwards-compatible) ───────────────────────── */

export type UseCaseId = 'office' | 'mall' | 'hospital' | 'hotel' | 'studio';
export type ExperienceMode = 'guided' | 'engineer';
export type GuidedStepId = 'machine' | 'cabin' | 'touch' | 'tech';
export type FocusTargetId =
  | 'hero'
  | 'lobby'
  | 'machine-top'
  | 'walls'
  | 'ceiling'
  | 'floor'
  | 'cop'
  | 'buttons'
  | 'handrail'
  | 'xray'
  | 'esc-hero'
  | 'esc-truss'
  | 'esc-comb';

export interface EscalatorConfig {
  modelId: EscalatorModelId;
  riseMm: number;
  stepWidthMm: StepWidthMm;
  balustrade: BalustradeType;
  skirtLed: boolean;
  combLed: boolean;
  running: boolean;
}

export type ElevatorHotspotId =
  | 'ecom-controller'
  | 'pm-traction'
  | 'ucmp-brake'
  | 'ard-rescue'
  | 'seismic-sensor'
  | 'ir-curtain'
  | 'overspeed-governor'
  | 'fireman-return';

export type EscalatorHotspotId =
  | 'skirt-brushes'
  | 'comb-switch'
  | 'anti-climb'
  | 'handrail-monitor'
  | 'step-chain-guard'
  | 'econ-aux-brake';

export type HotspotId = ElevatorHotspotId | EscalatorHotspotId;

export interface HotspotDef {
  id: HotspotId;
  product: ProductMode;
  /** Nominal anchor in world meters (Y-up). Elevator: fixed hoistway frame around cabin at origin. Escalator: FES-302 @ H=4500mm nominal; live anchors come from escalatorMath. */
  anchor: [number, number, number];
  codeRef: string;
  title: { en: string; id: string };
  summary: { en: string; id: string };
  oemEdge: { en: string; id: string };
}

export type MechSource = 'sculta-glb' | 'procedural-r3f';

export interface CabinConfig {
  presetId: string | null;
  modelId: ModelId;
  capacityId: string;
  speedMs: number;
  sideWall: string;
  rearWall: string;
  frontReturn: string;
  doorFinish: string;
  ceiling: string;
  floor: string;
  handrail: string;
  handrailPlacement: HandrailPlacement;
  cop: CopCode;
  display: DisplayCode;
  button: ButtonCode;
  auxiliaryDisabilityCop: boolean; // CD-400 EN81-70
  doorType: DoorTypeCode;
}

export interface SceneMetrics {
  drawCalls: number;
  triangles: number;
  textures: number;
  geometries: number;
  dpr: number;
  carWidthM: number;
  carDepthM: number;
  carHeightM: number;
  mechSource?: MechSource;
  productMode?: ProductMode;
  simMode?: SimMode;
  simPhase?: number;
  escalatorRunning?: boolean;
  hotspotCount?: number;
}

export interface SjecDebugBridge {
  getMetrics: () => SceneMetrics;
  setCameraPreset: (preset: CameraPresetId, instant?: boolean) => void;
  setDoorOpen: (open: boolean, instant?: boolean) => void;
  applyPreset: (presetId: string) => void;
  setLocale: (locale: Locale) => void;
  setStudioTheme: (theme: StudioTheme) => void;
  forceRender: () => void;
  setProductMode: (mode: ProductMode) => void;
  setXrayMode: (on: boolean) => void;
  setSimMode: (mode: SimMode) => void;
  selectHotspot: (id: HotspotId | null) => void;
  setEscalatorConfig: (partial: Partial<EscalatorConfig>) => void;
  // Pass 2.5
  setUseCase: (u: UseCaseId) => void;
  dismissUseCasePicker: () => void;
  setExperienceMode: (m: ExperienceMode) => void;
  setGuidedStep: (s: GuidedStepId) => void;
  focusPart: (t: FocusTargetId, instant?: boolean) => void;
  setCrowdEnabled: (on: boolean) => void;
  setMechMotion: (on: boolean) => void;
}

declare global {
  interface Window {
    __SJEC_DEBUG__?: SjecDebugBridge;
  }
}
