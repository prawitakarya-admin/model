import catalogJson from './sjecCatalog.json';
import type {
  ButtonCode,
  CabinConfig,
  CameraPresetId,
  CopCode,
  DisplayCode,
  DoorTypeCode,
  EscalatorModelId,
  HandrailPlacement,
  HotspotDef,
  HotspotId,
  ModelId,
  ProductMode,
  StepWidthMm,
} from '../types/sjec';

export interface CapacitySpec {
  id: string;
  load_kg: number;
  persons: number;
  car_w_mm: number;
  car_d_mm: number;
  car_h_mm: number;
  door_w_mm: number;
  door_h_mm: number;
  shaft_w_mm: number;
  shaft_d_mm: number;
  pit_mm: number;
  overhead_mm: number;
  car_layout: string;
}

export interface PassengerModelSpec {
  id: ModelId;
  model: string;
  series_en: string;
  series_id: string;
  drive: string;
  controller: string;
  standard_ard: boolean;
  max_travel_m: number;
  max_stops?: number;
  certifications: string[];
  speed_options_ms: number[];
  capacities: CapacitySpec[];
}

export interface CabinPreset {
  id: string;
  series: string;
  name_en: string;
  name_id: string;
  tag_en: string;
  tag_id: string;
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
  doorType: DoorTypeCode;
}

export interface WallFinish {
  code: string;
  label_en: string;
  label_id: string;
  swatch: string;
  generator: string;
  color: string;
  metalness: number;
  roughness: number;
}

export interface CeilingFinish {
  code: string;
  height_mm: number;
  label_en: string;
  label_id: string;
  style: string;
  frameColor: string;
}

export interface FloorFinish {
  code: string;
  label_en: string;
  label_id: string;
  swatch: string;
  generator: string;
  roughness: number;
  metalness: number;
}

export interface HandrailFinish {
  code: string;
  label_en: string;
  label_id: string;
  profile: string;
}

export interface NamedFinish {
  code: string;
  label_en: string;
  label_id: string;
}

export interface CameraPresetMeta {
  id: CameraPresetId;
  label_en: string;
  label_id: string;
}

export const sjecCatalog = catalogJson;

export const catalogMeta = catalogJson.meta;

export const passengerModels = catalogJson.pass1_passenger_models as PassengerModelSpec[];

export const cabinPresets = catalogJson.cabin_presets as CabinPreset[];

export const walls = catalogJson.finishes.walls as WallFinish[];
export const ceilings = catalogJson.finishes.ceilings as CeilingFinish[];
export const floors = catalogJson.finishes.floors as FloorFinish[];
export const handrails = catalogJson.finishes.handrails as HandrailFinish[];
export const cops = catalogJson.finishes.cops as NamedFinish[];
export const displays = catalogJson.finishes.displays as NamedFinish[];
export const buttons = catalogJson.finishes.buttons as NamedFinish[];
export const doors = catalogJson.finishes.doors as NamedFinish[] & {
  opening: string;
  jamb: string;
}[];

export const CAMERA_PRESETS: CameraPresetMeta[] = [
  { id: 'hero-34', label_en: 'Hero 3/4', label_id: 'Hero 3/4' },
  { id: 'interior-wide', label_en: 'Interior Wide', label_id: 'Interior Luas' },
  { id: 'cop-closeup', label_en: 'COP Close-Up', label_id: 'Detail COP' },
  { id: 'ceiling-detail', label_en: 'Ceiling Detail', label_id: 'Detail Plafon' },
  { id: 'door-lobby', label_en: 'Door & Lobby', label_id: 'Pintu & Lobi' },
  { id: 'xray-full', label_en: 'X-Ray Full', label_id: 'X-Ray Penuh' },
  { id: 'esc-hero', label_en: 'Escalator Hero', label_id: 'Hero Eskalator' },
  { id: 'esc-truss', label_en: 'Truss X-Ray', label_id: 'Truss X-Ray' },
  { id: 'esc-comb', label_en: 'Comb & Deck', label_id: 'Sisir & Dek' },
];

export const HERO_CAMERA_PRESETS: CameraPresetId[] = CAMERA_PRESETS.map((p) => p.id);

export const ELEVATOR_CAMERA_IDS: CameraPresetId[] = [
  'hero-34',
  'interior-wide',
  'cop-closeup',
  'ceiling-detail',
  'door-lobby',
  'xray-full',
];

export const ESCALATOR_CAMERA_IDS: CameraPresetId[] = ['esc-hero', 'esc-truss', 'esc-comb'];

export function getCameraPresetMeta(id: CameraPresetId): CameraPresetMeta | undefined {
  return CAMERA_PRESETS.find((p) => p.id === id);
}

export function getModelById(modelId: ModelId): PassengerModelSpec {
  return passengerModels.find((m) => m.id === modelId) ?? passengerModels[0];
}

export function getCapacitySpec(modelId: ModelId, capacityId: string): CapacitySpec {
  const model = getModelById(modelId);
  return model.capacities.find((c) => c.id === capacityId) ?? model.capacities[0];
}

export function findCapacitySpec(capacityId: string): CapacitySpec | undefined {
  for (const model of passengerModels) {
    const found = model.capacities.find((c) => c.id === capacityId);
    if (found) return found;
  }
  return undefined;
}

export function getDefaultPreset(): CabinPreset {
  return cabinPresets.find((p) => p.id === 'JC-002') ?? cabinPresets[0];
}

export function getPresetById(presetId: string): CabinPreset | undefined {
  return cabinPresets.find((p) => p.id === presetId);
}

export function getDefaultConfig(): CabinConfig {
  const preset = getDefaultPreset();
  const model = getModelById('sjec-m300');
  return {
    presetId: preset.id,
    modelId: model.id,
    capacityId: 'm300-1000',
    speedMs: 1.75,
    sideWall: preset.sideWall,
    rearWall: preset.rearWall,
    frontReturn: preset.frontReturn,
    doorFinish: preset.doorFinish,
    ceiling: preset.ceiling,
    floor: preset.floor,
    handrail: preset.handrail,
    handrailPlacement: preset.handrailPlacement,
    cop: preset.cop,
    display: preset.display,
    button: preset.button,
    auxiliaryDisabilityCop: false,
    doorType: preset.doorType,
  };
}

/** Overlay a named preset onto the current config, preserving model/capacity/speed and persisting presetId. */
export function presetToConfig(preset: CabinPreset, base: CabinConfig): CabinConfig {
  return {
    ...base,
    presetId: preset.id,
    sideWall: preset.sideWall,
    rearWall: preset.rearWall,
    frontReturn: preset.frontReturn,
    doorFinish: preset.doorFinish,
    ceiling: preset.ceiling,
    floor: preset.floor,
    handrail: preset.handrail,
    handrailPlacement: preset.handrailPlacement,
    cop: preset.cop,
    display: preset.display,
    button: preset.button,
    doorType: preset.doorType,
  };
}

export function getWallFinish(code: string): WallFinish {
  return walls.find((w) => w.code === code) ?? walls[0];
}

export function getCeilingFinish(code: string): CeilingFinish {
  return ceilings.find((c) => c.code === code) ?? ceilings[0];
}

export function getFloorFinish(code: string): FloorFinish {
  return floors.find((f) => f.code === code) ?? floors[0];
}

export function getHandrailFinish(code: string): HandrailFinish {
  return handrails.find((h) => h.code === code) ?? handrails[0];
}

export function getCopFinish(code: CopCode): NamedFinish | undefined {
  return cops.find((c) => c.code === code);
}

export function getDisplayFinish(code: DisplayCode): NamedFinish | undefined {
  return displays.find((d) => d.code === code);
}

export function getButtonFinish(code: ButtonCode): NamedFinish | undefined {
  return buttons.find((b) => b.code === code);
}

export function getDoorFinish(code: DoorTypeCode): NamedFinish | undefined {
  return doors.find((d) => d.code === code);
}

/* ───────────────────────── Pass 2 additive catalog (escalators + compliance hotspots) ───────────────────────── */

export interface EscalatorModelSpec {
  id: EscalatorModelId;
  name: string;
  series_en: string;
  series_id: string;
  duty_en: string;
  duty_id: string;
  angle_deg: number;
  aa_mm: number;
  bb_mm: number;
  cc_factor: number;
  step_widths_mm: StepWidthMm[];
  outer_glass_mm: number[];
  rise_default_mm: number;
  rise_min_mm: number;
  rise_max_mm: number;
  rated_rise_max_m?: number;
  speed_ms: number;
  controller: string;
  standard_refs: string;
}

export const escalatorModels = catalogJson.pass2_escalator_models as EscalatorModelSpec[];
export const hotspots = catalogJson.pass2_hotspots as HotspotDef[];
export const ESCALATOR_STEP_WIDTHS: StepWidthMm[] = [600, 800, 1000];

export function getEscalatorModel(modelId: EscalatorModelId): EscalatorModelSpec {
  return escalatorModels.find((m) => m.id === modelId) ?? escalatorModels[0];
}

/** Exact SJEC SJEC-O-ELCP-20231121 formula: L = A + H * cc_factor + B (mm). */
export function computeEscalatorLengthMm(modelId: EscalatorModelId, riseMm: number): number {
  const m = getEscalatorModel(modelId);
  return Math.round(m.aa_mm + riseMm * m.cc_factor + m.bb_mm);
}

/** Slim-glass outer balustrade width for a 600 / 800 / 1000 mm step width: 837 / 1037 / 1237 mm. */
export function outerWidthForStepWidth(stepWidthMm: StepWidthMm): number {
  const m = escalatorModels[0];
  const idx = m.step_widths_mm.indexOf(stepWidthMm);
  if (idx >= 0 && m.outer_glass_mm[idx] != null) return m.outer_glass_mm[idx];
  return stepWidthMm === 600 ? 837 : stepWidthMm === 800 ? 1037 : 1237;
}

export function getHotspotById(id: HotspotId): HotspotDef | undefined {
  return hotspots.find((h) => h.id === id);
}

export function getHotspotsByProduct(product: ProductMode): HotspotDef[] {
  return hotspots.filter((h) => h.product === product);
}

export type { CabinConfig };
