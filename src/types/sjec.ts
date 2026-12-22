/* PT Prawita Karya × SJEC — Pass 2.6 frozen contracts
 * Full multi-category catalog: elevators, observation, cargo, escalators and conveyors.
 */

export type Locale = 'en' | 'id';
export type StudioTheme = 'gallery-light' | 'boardroom-dark';

export type ProductCategory = 'elevator' | 'observation' | 'cargo' | 'escalator' | 'conveyor';
export type ProductMode = 'elevator' | 'escalator';

export type ElevatorModelId = 'M300' | 'M670' | 'S810' | 'A100' | 'S100' | 'HC-101' | 'HC-007' | 'HC-012' | 'HC-010';
export type ObservationModelId = 'HC-101' | 'HC-007' | 'HC-012' | 'HC-010';
export type CargoModelId = 'A100' | 'S100';
export type ModelId = ElevatorModelId;

export type EscalatorModelId =
  | 'FES-302'
  | 'FES-352'
  | 'FES-303'
  | 'FEH302'
  | 'FEH303'
  | 'FEH352'
  | 'FEH20'
  | 'FET10'
  | 'FET12'
  | 'FEF10'
  | 'FEF12'
  | 'FEW'
  | 'FEB-302';

export type ActiveModelId = ModelId | EscalatorModelId;

export type HandrailPlacement = 'none' | 'rear' | 'sides' | 'three-sides';
export type CopCode = 'COB050' | 'COB070' | 'COB310' | 'COB650' | 'CD-400';
export type DisplayCode = 'segment-led' | 'dot-matrix' | 'lcd-7' | 'lcd-8' | 'lcd-10' | 'lcd-4.3' | 'media-lcd';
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

export type StepWidthMm = 600 | 800 | 1000 | 1200 | 1400;
export type BalustradeType = 'slim-glass' | 'inclined-ss';
export type HandrailColor = 'Black' | 'Dark Grey' | 'Blue' | 'Green' | 'Pink' | 'Red' | 'White';
export type SimMode = 'idle' | 'ard' | 'seismic';

export type UseCaseId = 'office' | 'mall' | 'hospital' | 'hotel' | 'transit' | 'cargo';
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
  handrailColor: HandrailColor;
  skirtLed: boolean;
  combLed: boolean;
  running: boolean;
}

export type ConveyorConfig = EscalatorConfig;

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
  handrailColor?: HandrailColor;
  cop: CopCode;
  display: DisplayCode;
  button: ButtonCode;
  auxiliaryDisabilityCop: boolean;
  doorType: DoorTypeCode;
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
  anchor: [number, number, number];
  codeRef: string;
  title: { en: string; id: string };
  summary: { en: string; id: string };
  oemEdge: { en: string; id: string };
}

export type MechSource = 'sculta-glb' | 'procedural-r3f';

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
  productCategory?: ProductCategory;
  simMode?: SimMode;
  simPhase?: number;
  escalatorRunning?: boolean;
  hotspotCount?: number;
  peopleAvailable?: boolean;
  crowdEnabled?: boolean;
}

export interface SjecDebugBridge {
  getMetrics: () => SceneMetrics;
  setCameraPreset: (preset: CameraPresetId, instant?: boolean) => void;
  setDoorOpen: (open: boolean, instant?: boolean) => void;
  applyPreset: (presetId: string) => void;
  setLocale: (locale: Locale) => void;
  setStudioTheme: (theme: StudioTheme) => void;
  forceRender: () => void;
  setProductCategory: (category: ProductCategory) => void;
  setProductMode: (mode: ProductMode) => void;
  setActiveModel: (id: ActiveModelId) => void;
  setXrayMode: (on: boolean) => void;
  setSimMode: (mode: SimMode) => void;
  selectHotspot: (id: HotspotId | null) => void;
  setEscalatorConfig: (partial: Partial<EscalatorConfig>) => void;
  setConveyorConfig: (partial: Partial<ConveyorConfig>) => void;
  setUseCase: (u: UseCaseId) => void;
  dismissUseCasePicker: () => void;
  setExperienceMode: (m: ExperienceMode) => void;
  setGuidedStep: (s: GuidedStepId) => void;
  focusPart: (t: FocusTargetId, instant?: boolean) => void;
  setCrowdEnabled: (on: boolean) => void;
  setMechMotion: (on: boolean) => void;
  setPressedFloor: (n: number) => void;
}

declare global {
  interface Window {
    __SJEC_DEBUG__?: SjecDebugBridge;
  }
}
