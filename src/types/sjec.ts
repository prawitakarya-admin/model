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
  | 'door-lobby';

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
}

export interface SjecDebugBridge {
  getMetrics: () => SceneMetrics;
  setCameraPreset: (preset: CameraPresetId, instant?: boolean) => void;
  setDoorOpen: (open: boolean, instant?: boolean) => void;
  applyPreset: (presetId: string) => void;
  setLocale: (locale: Locale) => void;
  setStudioTheme: (theme: StudioTheme) => void;
  forceRender: () => void;
}

declare global {
  interface Window {
    __SJEC_DEBUG__?: SjecDebugBridge;
  }
}
