import catalogJson from './sjecCatalog.json';
import type {
  ActiveModelId,
  BalustradeType,
  ButtonCode,
  CabinConfig,
  CameraPresetId,
  ConveyorConfig,
  CopCode,
  DisplayCode,
  DoorTypeCode,
  ElevatorModelId,
  EscalatorConfig,
  EscalatorModelId,
  FocusTargetId,
  HandrailPlacement,
  HotspotDef,
  HotspotId,
  ModelId,
  ProductCategory,
  ProductMode,
  StepWidthMm,
  UseCaseId,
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

export interface ElevatorModelSpec {
  id: ModelId;
  model: string;
  category: 'elevator' | 'observation' | 'cargo';
  series_en: string;
  series_id: string;
  drive: string;
  controller: string;
  standard_ard: boolean;
  max_travel_m: number;
  speed_options_ms: number[];
  certifications: string[];
  note_en: string;
  note_id: string;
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
  color: string;
  metalness: number;
  roughness: number;
  generator: string;
}

export interface CeilingFinish {
  code: string;
  height_mm: number;
  label_en: string;
  label_id: string;
  materials: string;
  direct_ventilation: boolean;
  emergency_exit?: boolean;
  car_roof?: boolean;
  style: string;
  frameColor: string;
}

export interface FloorFinish {
  code: string;
  label_en: string;
  label_id: string;
  swatch: string;
  roughness: number;
  metalness: number;
  generator: string;
}

export interface HandrailFinish {
  code: string;
  label_en: string;
  label_id: string;
  profile: string;
}

export interface CopSpec {
  code: CopCode;
  label_en: string;
  label_id: string;
  placement: string;
  full_height: boolean;
  segment_led: string;
  dot_matrix_led: string;
  colored_lcd: string;
  customized_size: boolean;
  en8170: string | boolean;
  material: string;
}

export interface FobSpec {
  code: string;
  label_en: string;
  label_id: string;
  installation: string;
  segment_led: string;
  dot_matrix_led: string;
  colored_lcd: boolean;
  customized_size: boolean;
  layouts: string[];
}

export interface NamedFinish {
  code: string;
  label_en: string;
  label_id: string;
}

export interface DoorFinish extends NamedFinish {
  opening: string;
  jamb: string;
}

export interface HallLantern {
  code: string;
  label_en: string;
  label_id: string;
  width_mm: number;
  height_mm: number;
  standard: boolean;
}

export interface HandrailColorOption {
  name: string;
  label_id: string;
  swatch: string;
  standard: boolean;
}

export interface EscalatorOuterWidth {
  B: number;
  C: number;
  D: number;
  E: number;
}

export interface EscalatorModelSpec {
  id: EscalatorModelId;
  name: string;
  family: 'FES' | 'FEH' | 'FEH20' | 'FET' | 'FEF' | 'FEW' | 'FEB';
  category: 'escalator' | 'conveyor';
  series_en: string;
  series_id: string;
  angle_deg: number;
  inclination_deg?: number[];
  step_widths_mm: StepWidthMm[];
  pallet_widths_mm?: StepWidthMm[];
  horizontal_run_mm: number[];
  rise_min_m: number;
  rise_max_m: number;
  length_min_m?: number;
  length_max_m?: number;
  aa_mm: number;
  bb_mm: number;
  cc_factor: number;
  speed_ms: number;
  speed_options_ms: number[];
  upper_radius_mm?: number[];
  outer_widths: Record<string, EscalatorOuterWidth>;
  outer_widths_vertical?: Record<string, EscalatorOuterWidth>;
  roller_diameter_mm?: number;
  roller_position?: string;
  power_supply: string;
  installation: string;
  standard_ref: string;
  reaction_note: string;
  en115_compliant?: boolean;
}

export interface EscalatorFeature {
  no: number;
  name_en: string;
  name_id: string;
  FES: string;
  FEH: string;
  FEH20: string;
  FET_FEF: string;
  FEW: string;
}

export interface FunctionGroup {
  group: string;
  items: string[];
}

export interface LocalizedText {
  en: string;
  id: string;
}

export interface UseCasePreset {
  id: UseCaseId;
  title: LocalizedText;
  pitch: LocalizedText;
  productCategory: ProductCategory;
  modelId: ModelId;
  capacityId: string;
  presetId: string;
  secondaryModelId: string | null;
  image: string;
  specs: [LocalizedText, LocalizedText, LocalizedText, LocalizedText];
  wardrobe: string[];
  focusTarget: FocusTargetId;
}

export interface MachineExplainerCard {
  id: string;
  modelId: string;
  model: string;
  title: LocalizedText;
  summary: LocalizedText;
  bullets: LocalizedText[];
}

export interface CameraPresetMeta {
  id: CameraPresetId;
  label_en: string;
  label_id: string;
}

export const sjecCatalog = catalogJson;
export const catalogMeta = catalogJson.meta;

export const elevatorModels = catalogJson.elevator_models as ElevatorModelSpec[];
export const passengerModels = elevatorModels;
export const cabinPresets = catalogJson.cabin_presets as CabinPreset[];
export const walls = catalogJson.finishes.walls as WallFinish[];
export const ceilings = catalogJson.finishes.ceilings as CeilingFinish[];
export const floors = catalogJson.finishes.floors as FloorFinish[];
export const handrails = catalogJson.finishes.handrails as HandrailFinish[];
export const cops = catalogJson.finishes.cops as CopSpec[];
export const fobs = catalogJson.finishes.fobs as FobSpec[];
export const displays = catalogJson.finishes.displays as NamedFinish[];
export const buttons = catalogJson.finishes.buttons as NamedFinish[];
export const doors = catalogJson.finishes.doors as DoorFinish[];
export const hallLanterns = catalogJson.finishes.hall_lanterns as HallLantern[];
export const handrailColors = catalogJson.finishes.handrail_colors as HandrailColorOption[];
export const escalatorModels = catalogJson.escalator_models as unknown as EscalatorModelSpec[];
export const conveyorModels = escalatorModels.filter((m) => m.category === 'conveyor');
export const escalatorFeatures = catalogJson.escalator_features as EscalatorFeature[];
export const elevatorFunctions = catalogJson.elevator_functions as { standard: FunctionGroup[]; optional: FunctionGroup[] };
export const hotspots = catalogJson.hotspots as HotspotDef[];
export const USE_CASE_PRESETS = catalogJson.use_cases as Record<UseCaseId, UseCasePreset>;
export const USE_CASE_IDS: UseCaseId[] = ['office', 'mall', 'hospital', 'hotel', 'transit', 'cargo'];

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

export const ELEVATOR_CAMERA_IDS: CameraPresetId[] = ['hero-34', 'interior-wide', 'cop-closeup', 'ceiling-detail', 'door-lobby', 'xray-full'];
export const ESCALATOR_CAMERA_IDS: CameraPresetId[] = ['esc-hero', 'esc-truss', 'esc-comb'];

export function getCameraPresetMeta(id: CameraPresetId): CameraPresetMeta | undefined {
  return CAMERA_PRESETS.find((p) => p.id === id);
}

export function getModelById(modelId: ModelId): ElevatorModelSpec {
  return elevatorModels.find((m) => m.id === modelId) ?? elevatorModels[0];
}

export function getModelByAnyId(id: ActiveModelId): ElevatorModelSpec | EscalatorModelSpec | undefined {
  return (elevatorModels as Array<ElevatorModelSpec | EscalatorModelSpec>).find((m) => m.id === id)
    ?? (escalatorModels as Array<ElevatorModelSpec | EscalatorModelSpec>).find((m) => m.id === id);
}

export function getCategoryForModel(id: ActiveModelId): ProductCategory | undefined {
  const m = getModelByAnyId(id);
  return m?.category;
}

export function getDefaultModelForCategory(category: ProductCategory): ActiveModelId {
  switch (category) {
    case 'elevator': return 'M300';
    case 'observation': return 'HC-007';
    case 'cargo': return 'A100';
    case 'escalator': return 'FES-302';
    case 'conveyor': return 'FEW';
  }
}

export function getCapacitySpec(modelId: ModelId, capacityId: string): CapacitySpec {
  const model = getModelById(modelId);
  return model.capacities.find((c) => c.id === capacityId) ?? model.capacities[0];
}

export function findCapacitySpec(capacityId: string): CapacitySpec | undefined {
  for (const model of elevatorModels) {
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
  return {
    presetId: preset.id,
    modelId: 'M300',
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
    handrailColor: 'Black',
    cop: preset.cop,
    display: preset.display,
    button: preset.button,
    auxiliaryDisabilityCop: false,
    doorType: preset.doorType,
  };
}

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

export function getDefaultEscalatorConfig(): EscalatorConfig {
  return {
    modelId: 'FES-302',
    riseMm: 4500,
    stepWidthMm: 1000,
    balustrade: 'slim-glass',
    handrailColor: 'Black',
    skirtLed: true,
    combLed: true,
    running: false,
  };
}

export function getDefaultConveyorConfig(): ConveyorConfig {
  return {
    modelId: 'FEW',
    riseMm: 24000,
    stepWidthMm: 1000,
    balustrade: 'slim-glass',
    handrailColor: 'Black',
    skirtLed: true,
    combLed: true,
    running: false,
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
export function getCopSpec(code: CopCode): CopSpec {
  return cops.find((c) => c.code === code) ?? cops[0];
}
export function getDisplayFinish(code: DisplayCode): NamedFinish | undefined {
  return displays.find((d) => d.code === code);
}
export function getButtonFinish(code: ButtonCode): NamedFinish | undefined {
  return buttons.find((b) => b.code === code);
}
export function getDoorFinish(code: DoorTypeCode): DoorFinish | undefined {
  return doors.find((d) => d.code === code);
}
export function getHandrailColor(name: string): HandrailColorOption {
  return handrailColors.find((c) => c.name === name) ?? handrailColors[0];
}

export function getEscalatorModel(modelId: EscalatorModelId): EscalatorModelSpec {
  return escalatorModels.find((m) => m.id === modelId) ?? escalatorModels[0];
}

export function isConveyorModel(modelId: EscalatorModelId): boolean {
  return getEscalatorModel(modelId).category === 'conveyor';
}

/** Exact SJEC length formula: L = AA + H × CC + BB (mm). */
export function computeEscalatorLengthMm(modelId: EscalatorModelId, riseMm: number): number {
  const m = getEscalatorModel(modelId);
  if (m.id === 'FEW') return Math.max(20000, Math.min(120000, Math.round(riseMm || 60000)));
  return Math.round(m.aa_mm + riseMm * m.cc_factor + m.bb_mm);
}

export function outerWidthForStepWidth(modelId: EscalatorModelId, stepWidthMm: StepWidthMm): number {
  const m = getEscalatorModel(modelId);
  const entry = m.outer_widths[String(stepWidthMm)];
  if (entry) return entry.B;
  const first = Object.values(m.outer_widths)[0];
  return first?.B ?? stepWidthMm + 237;
}

export function getEscalatorFeature(no: number): EscalatorFeature | undefined {
  return escalatorFeatures.find((f) => f.no === no);
}

export function getHotspotById(id: HotspotId): HotspotDef | undefined {
  return hotspots.find((h) => h.id === id);
}

export function getHotspotsByProduct(product: ProductMode): HotspotDef[] {
  return hotspots.filter((h) => h.product === product);
}

export function getUseCasePreset(id: UseCaseId): UseCasePreset | undefined {
  return USE_CASE_PRESETS[id];
}

export function productModeForCategory(category: ProductCategory): ProductMode {
  return category === 'elevator' || category === 'observation' || category === 'cargo' ? 'elevator' : 'escalator';
}

export function isEscalatorCategory(category: ProductCategory): boolean {
  return category === 'escalator' || category === 'conveyor';
}

export const MACHINE_EXPLAINER: MachineExplainerCard[] = [
  {
    id: 'mrl',
    modelId: 'M300',
    model: 'M300 / S810 · MRL',
    title: { en: 'MRL · Machine Room-Less', id: 'MRL · Tanpa Ruang Mesin' },
    summary: { en: 'Compact PM gearless traction tucked inside the hoistway — no rooftop machine room.', id: 'Traksi PM gearless ringkas di dalam hoistway — tanpa ruang mesin atap.' },
    bullets: [
      { en: 'PM gearless traction · 30–60% lower energy', id: 'Traksi PM gearless · hemat energi 30–60%' },
      { en: 'All-in-one VVVF E-COM controller', id: 'Kontroler VVVF E-COM all-in-one' },
      { en: 'Standard ARD blackout rescue', id: 'ARD penyelamat mati lampu standar' },
      { en: 'Auto-wakeup cuts standby up to 90%', id: 'Auto-wakeup hemat siaga hingga 90%' },
    ],
  },
  {
    id: 'mra',
    modelId: 'M670',
    model: 'M670 / A100 · MRA',
    title: { en: 'MRA · Mini Machine Room', id: 'MRA · Ruang Mesin Mini' },
    summary: { en: 'Dedicated overhead machine room for high-capacity gearless traction and easy service access.', id: 'Ruang mesin atas khusus untuk traksi gearless kapasitas tinggi dan servis mudah.' },
    bullets: [
      { en: 'Walk-in overhead machine slab + bedplate', id: 'Pelat ruang mesin atas + bedplate' },
      { en: 'Heavy-duty PM gearless up to 5,000 kg', id: 'PM gearless heavy-duty hingga 5.000 kg' },
      { en: 'UCMP + remote manual brake release', id: 'UCMP + rilis rem manual jarak jauh' },
      { en: 'Regenerative drive ~30% typical savings', id: 'Penggerak regeneratif hemat tipikal ~30%' },
    ],
  },
];

export type { CabinConfig };
