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
  UseCaseId,
  FocusTargetId,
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

/* ───────────────────────── Pass 2.5 additive catalog (use cases + machine explainer) ───────────────────────── */

export interface LocalizedText {
  en: string;
  id: string;
}

export interface UseCasePreset {
  id: Exclude<UseCaseId, 'studio'>;
  title: LocalizedText;
  pitch: LocalizedText;
  productMode: ProductMode;
  modelId: ModelId;
  capacityId: string;
  presetId: string;
  specs: [LocalizedText, LocalizedText, LocalizedText, LocalizedText];
  wardrobe: string[];
  focusTarget: FocusTargetId;
}

export const USE_CASE_PRESETS: Record<Exclude<UseCaseId, 'studio'>, UseCasePreset> = {
  office: {
    id: 'office',
    title: { en: 'Office Tower', id: 'Menara Kantor' },
    pitch: {
      en: 'Quiet, fast vertical transport for daily commuters — no rooftop plant room.',
      id: 'Transportasi vertikal yang tenang dan cepat untuk pekerja harian — tanpa ruang mesin di atap.',
    },
    productMode: 'elevator',
    modelId: 'sjec-m300',
    capacityId: 'm300-1000',
    presetId: 'JC-002',
    specs: [
      { en: 'Fits 13 people', id: 'Muat 13 orang' },
      { en: 'No rooftop plant room', id: 'Tanpa ruang mesin di atap' },
      { en: 'Whisper 52 dB', id: 'Senyap 52 dB' },
      { en: '30% less power', id: '30% lebih hemat daya' },
    ],
    wardrobe: ['#1f2a44', '#2b2d33', '#8b8d91', '#d8c9b0', '#5a4636'],
    focusTarget: 'lobby',
  },
  mall: {
    id: 'mall',
    title: { en: 'Shopping Mall', id: 'Pusat Perbelanjaan' },
    pitch: {
      en: 'Smooth, high-traffic escalators connecting every retail level effortlessly.',
      id: 'Eskalator mulus untuk lalu lintas padat yang menghubungkan setiap lantai ritel.',
    },
    productMode: 'escalator',
    modelId: 'sjec-m300',
    capacityId: 'm300-1600',
    presetId: 'JR-001',
    specs: [
      { en: '30° smooth ride', id: 'Kemiringan nyaman 30°' },
      { en: 'Up to 5.2 m rise', id: 'Naik hingga 5,2 m' },
      { en: '1000 mm step width', id: 'Lebar pijakan 1000 mm' },
      { en: 'EN 115 safety', id: 'Standar keselamatan EN 115' },
    ],
    wardrobe: ['#c8b8a4', '#3f4a5a', '#e6ddd0', '#7d6b5d', '#2d2a28'],
    focusTarget: 'esc-hero',
  },
  hospital: {
    id: 'hospital',
    title: { en: 'Hospital', id: 'Rumah Sakit' },
    pitch: {
      en: 'Wide, sanitary cabins sized for beds, stretchers and care teams.',
      id: 'Kabinet luas dan higienis untuk tempat tidur, tandu, dan tim medis.',
    },
    productMode: 'elevator',
    modelId: 'sjec-m670',
    capacityId: 'm670-1600-bed',
    presetId: 'JC-003B',
    specs: [
      { en: 'Fits a full bed + team', id: 'Muat ranjang + tim medis' },
      { en: '21 people / 1600 kg', id: '21 orang / 1600 kg' },
      { en: 'Easy-clean steel walls', id: 'Dinding baja mudah dibersihkan' },
      { en: 'EN 81-70 accessible', id: 'Aksesibel EN 81-70' },
    ],
    wardrobe: ['#1f7a78', '#2b8a87', '#d7e3e2', '#41556b', '#8aa6a3'],
    focusTarget: 'lobby',
  },
  hotel: {
    id: 'hotel',
    title: { en: '5-Star Hotel', id: 'Hotel Bintang 5' },
    pitch: {
      en: 'Boutique walnut interiors and silent rides that feel like arrival.',
      id: 'Interior kayu walnut butik dan perjalanan senyap layaknya penyambutan.',
    },
    productMode: 'elevator',
    modelId: 'sjec-m670',
    capacityId: 'm670-1000',
    presetId: 'JH-001',
    specs: [
      { en: 'Boutique walnut finish', id: 'Finis walnut butik' },
      { en: 'Whisper 52 dB', id: 'Senyap 52 dB' },
      { en: '13 people / 1000 kg', id: '13 orang / 1000 kg' },
      { en: '40% regen braking', id: 'Pengereman regen 40%' },
    ],
    wardrobe: ['#b6895b', '#4a5568', '#e8dccb', '#6b4f3a', '#22252a'],
    focusTarget: 'lobby',
  },
};

export interface MachineExplainerCard {
  id: 'm300-mrl' | 'm670-mini-mr';
  modelId: ModelId;
  model: string;
  title: LocalizedText;
  summary: LocalizedText;
  bullets: LocalizedText[];
}

export const MACHINE_EXPLAINER: MachineExplainerCard[] = [
  {
    id: 'm300-mrl',
    modelId: 'sjec-m300',
    model: 'M300 MRL',
    title: { en: 'M300 · Machine-Room-Less', id: 'M300 · Tanpa Ruang Mesin' },
    summary: {
      en: 'Compact permanent-magnet gearless traction tucked inside the hoistway — no rooftop machine room.',
      id: 'Traksi gearless magnet permanen ringkas di dalam hoistway — tanpa ruang mesin di atap.',
    },
    bullets: [
      { en: 'PM gearless traction for quiet, efficient rides', id: 'Traksi PM gearless untuk perjalanan senyap dan efisien' },
      { en: 'Flat roof slab — saves rooftop space and structure', id: 'Atap datar — hemat ruang dan struktur bangunan' },
      { en: '20–40% regenerative braking energy recovered', id: 'Energi pengereman regeneratif 20–40% dimanfaatkan kembali' },
      { en: '90% standby savings with auto-wakeup', id: 'Hemat 90% saat siaga dengan auto-wakeup' },
    ],
  },
  {
    id: 'm670-mini-mr',
    modelId: 'sjec-m670',
    model: 'M670 Mini-MR',
    title: { en: 'M670 · Mini Machine Room', id: 'M670 · Ruang Mesin Mini' },
    summary: {
      en: 'Dedicated walk-in machine room directly above the shaft for heavy-duty service access and ceiling loads.',
      id: 'Ruang mesin khusus di atas shaft untuk akses servis beban berat dan kapasitas angkat tinggi.',
    },
    bullets: [
      { en: 'PM gearless traction rated up to 2000 kg', id: 'Traksi PM gearless hingga 2000 kg' },
      { en: 'Walk-in machine slab with service platform', id: 'Pelat ruang mesin dengan platform servis' },
      { en: 'Easy servicing access to motor, brake and controller', id: 'Akses servis mudah ke motor, rem, dan kontroler' },
      { en: 'Same 20–40% regen braking and 90% standby savings', id: 'Pengereman regen 20–40% dan hemat siaga 90% yang sama' },
    ],
  },
];

export function getUseCasePreset(id: UseCaseId): UseCasePreset | undefined {
  if (id === 'studio') return undefined;
  return USE_CASE_PRESETS[id];
}

export type { CabinConfig };
