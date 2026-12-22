import { create } from 'zustand';
import type {
  ActiveModelId,
  CabinConfig,
  CameraPresetId,
  ConveyorConfig,
  EscalatorConfig,
  ExperienceMode,
  FocusTargetId,
  GuidedStepId,
  HotspotId,
  Locale,
  ModelId,
  ProductCategory,
  ProductMode,
  SimMode,
  StudioTheme,
  UseCaseId,
} from '../types/sjec';
import {
  USE_CASE_PRESETS,
  findCapacitySpec,
  getCapacitySpec,
  getCategoryForModel,
  getDefaultConveyorConfig,
  getDefaultConfig,
  getDefaultEscalatorConfig,
  getDefaultModelForCategory,
  getDefaultPreset,
  getEscalatorModel,
  getModelById,
  getPresetById,
  getUseCasePreset,
  isEscalatorCategory,
  presetToConfig,
  productModeForCategory,
} from '../data/catalog';

interface AppState {
  locale: Locale;
  studioTheme: StudioTheme;
  presentationMode: boolean;
  embedMode: boolean;
  doorOpen: boolean;
  cameraPreset: CameraPresetId;
  cameraNonce: number;
  config: CabinConfig;

  productCategory: ProductCategory;
  productMode: ProductMode;
  activeModel: ActiveModelId;
  xrayMode: boolean;
  simMode: SimMode;
  simPhase: number;
  activeHotspot: HotspotId | null;
  escalatorConfig: EscalatorConfig;
  conveyorConfig: ConveyorConfig;

  showUseCaseOverlay: boolean;
  useCase: UseCaseId;
  experienceMode: ExperienceMode;
  guidedStep: GuidedStepId;
  focusTarget: FocusTargetId;
  focusNonce: number;
  crowdEnabled: boolean;
  mechMotion: boolean;
  pressedFloor: number;
  peopleAvailable: boolean;

  setLocale: (locale: Locale) => void;
  setStudioTheme: (theme: StudioTheme) => void;
  togglePresentationMode: () => void;
  setPresentationMode: (v: boolean) => void;
  setDoorOpen: (open: boolean) => void;
  toggleDoorOpen: () => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  setModel: (modelId: ModelId) => void;
  setCapacity: (capacityId: string) => void;
  applyPreset: (presetId: string) => void;
  patchConfig: (partial: Partial<CabinConfig>) => void;

  setProductCategory: (category: ProductCategory) => void;
  setProductMode: (mode: ProductMode) => void;
  setActiveModel: (id: ActiveModelId) => void;
  setXrayMode: (on: boolean) => void;
  toggleXrayMode: () => void;
  setSimMode: (mode: SimMode) => void;
  setSimPhase: (phase: number) => void;
  selectHotspot: (id: HotspotId | null) => void;
  patchEscalatorConfig: (partial: Partial<EscalatorConfig>) => void;
  patchConveyorConfig: (partial: Partial<ConveyorConfig>) => void;
  toggleEscalatorRunning: () => void;
  toggleConveyorRunning: () => void;

  selectUseCase: (id: UseCaseId) => void;
  skipToEngineer: () => void;
  dismissUseCasePicker: () => void;
  openUseCasePicker: () => void;
  setExperienceMode: (mode: ExperienceMode) => void;
  setGuidedStep: (step: GuidedStepId) => void;
  focusPart: (target: FocusTargetId) => void;
  setCrowdEnabled: (on: boolean) => void;
  setMechMotion: (on: boolean) => void;
  setPressedFloor: (floor: number) => void;
  setPeopleAvailable: (available: boolean) => void;
}

function readEmbedMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('embed') === '1';
  } catch {
    return false;
  }
}

function readProMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('mode') === 'pro';
  } catch {
    return false;
  }
}

function clampRiseForModel(modelId: EscalatorConfig['modelId'], riseMm: number): number {
  const spec = getEscalatorModel(modelId);
  if (spec.id === 'FEW') return Math.max(20000, Math.min(30000, Math.round(riseMm / 500) * 500));
  const min = Math.round(spec.rise_min_m * 1000);
  const max = Math.round(spec.rise_max_m * 1000);
  return Math.max(min, Math.min(max, Math.round(riseMm / 50) * 50));
}

function syncConfigToModel(config: CabinConfig, modelId: ModelId): CabinConfig {
  const model = getModelById(modelId);
  const current = findCapacitySpec(config.capacityId);
  const targetLoad = current?.load_kg ?? model.capacities[0].load_kg;
  const matched =
    model.capacities.find((c) => c.id === config.capacityId) ??
    model.capacities.find((c) => c.load_kg === targetLoad) ??
    [...model.capacities].sort((a, b) => Math.abs(a.load_kg - targetLoad) - Math.abs(b.load_kg - targetLoad))[0] ??
    model.capacities[0];
  const speedMs = model.speed_options_ms.includes(config.speedMs) ? config.speedMs : (model.speed_options_ms[0] ?? 1.75);
  return { ...config, modelId, capacityId: matched.id, speedMs };
}

function cameraForProductMode(mode: ProductMode): CameraPresetId {
  return mode === 'escalator' ? 'esc-hero' : 'hero-34';
}

export const useAppStore = create<AppState>((set, get) => ({
  locale: 'en',
  studioTheme: 'gallery-light',
  presentationMode: false,
  embedMode: readEmbedMode(),
  doorOpen: true,
  cameraPreset: 'hero-34',
  cameraNonce: 0,
  config: getDefaultConfig(),

  productCategory: 'elevator',
  productMode: 'elevator',
  activeModel: 'M300',
  xrayMode: false,
  simMode: 'idle',
  simPhase: 0,
  activeHotspot: null,
  escalatorConfig: getDefaultEscalatorConfig(),
  conveyorConfig: getDefaultConveyorConfig(),

  showUseCaseOverlay: !readProMode() && !readEmbedMode(),
  useCase: 'office',
  experienceMode: readProMode() ? 'engineer' : 'guided',
  guidedStep: 'machine',
  focusTarget: 'lobby',
  focusNonce: 0,
  crowdEnabled: true,
  mechMotion: false,
  pressedFloor: 8,
  peopleAvailable: false,

  setLocale: (locale) => set({ locale }),
  setStudioTheme: (studioTheme) => set({ studioTheme }),
  togglePresentationMode: () => set((s) => ({ presentationMode: !s.presentationMode })),
  setPresentationMode: (presentationMode) => set({ presentationMode }),
  setDoorOpen: (doorOpen) => set({ doorOpen }),
  toggleDoorOpen: () => set((s) => ({ doorOpen: !s.doorOpen })),

  setCameraPreset: (cameraPreset) => set((s) => ({ cameraPreset, cameraNonce: s.cameraNonce + 1 })),

  setModel: (modelId) => get().setActiveModel(modelId),

  setCapacity: (capacityId) =>
    set((s) => {
      const spec = findCapacitySpec(capacityId);
      if (!spec) return s;
      const owner = elevatorModelsOwner(capacityId);
      return {
        config: syncConfigToModel({ ...s.config, capacityId, modelId: owner ?? s.config.modelId }, owner ?? s.config.modelId),
      };
    }),

  applyPreset: (presetId) =>
    set((s) => {
      const preset = getPresetById(presetId);
      if (!preset) return s;
      return { config: presetToConfig(preset, s.config) };
    }),

  patchConfig: (partial) =>
    set((s) => {
      const next: CabinConfig = { ...s.config, ...partial };
      if (!('presetId' in partial)) next.presetId = null;
      if (partial.modelId) {
        const model = getModelById(partial.modelId);
        if (!model.capacities.some((c) => c.id === next.capacityId)) {
          next.capacityId = model.capacities[0].id;
        }
        if (!model.speed_options_ms.includes(next.speedMs)) next.speedMs = model.speed_options_ms[0] ?? 1.75;
      }
      return { config: next };
    }),

  setProductCategory: (category) =>
    set((s) => {
      if (s.productCategory === category) return s;
      const mode = productModeForCategory(category);
      if (mode === 'escalator') {
        const isConv = category === 'conveyor';
        const current = isConv ? s.conveyorConfig : s.escalatorConfig;
        const currentCat = getCategoryForModel(current.modelId);
        const modelId = currentCat === category ? current.modelId : (getDefaultModelForCategory(category) as EscalatorConfig['modelId']);
        const nextConfig = {
          ...current,
          modelId,
          riseMm: clampRiseForModel(modelId, modelId === 'FEW' ? 24000 : current.riseMm || 4500),
          running: false,
        };
        return {
          productCategory: category,
          productMode: mode,
          activeModel: modelId,
          ...(isConv ? { conveyorConfig: nextConfig } : { escalatorConfig: nextConfig }),
          cameraPreset: 'esc-hero',
          cameraNonce: s.cameraNonce + 1,
          focusTarget: 'esc-hero',
          focusNonce: s.focusNonce + 1,
          guidedStep: 'machine',
          xrayMode: false,
          simMode: 'idle',
          simPhase: 0,
          activeHotspot: null,
        };
      }
      const currentCat = getCategoryForModel(s.activeModel);
      const modelId = (currentCat === category
        ? s.activeModel
        : category === 'observation'
          ? 'HC-007'
          : category === 'cargo'
            ? 'A100'
            : 'M300') as ModelId;
      return {
        productCategory: category,
        productMode: mode,
        activeModel: modelId,
        config: syncConfigToModel(s.config, modelId),
        cameraPreset: 'hero-34',
        cameraNonce: s.cameraNonce + 1,
        focusTarget: 'lobby',
        focusNonce: s.focusNonce + 1,
        guidedStep: 'machine',
        xrayMode: false,
        simMode: 'idle',
        simPhase: 0,
        activeHotspot: null,
      };
    }),

  setProductMode: (mode) => {
    const s = get();
    if (mode === 'elevator') {
      const cat: ProductCategory = isEscalatorCategory(s.productCategory) ? 'elevator' : s.productCategory;
      s.setProductCategory(cat);
    } else {
      const cat: ProductCategory = isEscalatorCategory(s.productCategory) ? s.productCategory : 'escalator';
      s.setProductCategory(cat);
    }
  },

  setActiveModel: (id) => {
    const category = getCategoryForModel(id);
    if (!category) return;
    if (category === 'escalator' || category === 'conveyor') {
      set((s) => {
        const key = category === 'conveyor' ? 'conveyorConfig' : 'escalatorConfig';
        const current = s[key];
        const riseMm = clampRiseForModel(id as EscalatorConfig['modelId'], id === 'FEW' ? 24000 : current.riseMm || 4500);
        const nextConfig: EscalatorConfig = { ...current, modelId: id as EscalatorConfig['modelId'], riseMm, running: false };
        return {
          productCategory: category,
          productMode: 'escalator',
          activeModel: id,
          [key]: nextConfig,
          cameraPreset: s.cameraPreset.startsWith('esc-') ? s.cameraPreset : 'esc-hero',
          cameraNonce: s.cameraNonce + 1,
          focusTarget: 'esc-hero',
          focusNonce: s.focusNonce + 1,
        };
      });
      return;
    }
    set((s) => ({
      productCategory: category,
      productMode: 'elevator',
      activeModel: id,
      config: syncConfigToModel(s.config, id as ModelId),
      cameraPreset: s.cameraPreset.startsWith('esc-') ? 'hero-34' : s.cameraPreset,
      cameraNonce: s.cameraNonce + 1,
      focusTarget: s.productMode === 'escalator' ? 'lobby' : s.focusTarget,
      focusNonce: s.productMode === 'escalator' ? s.focusNonce + 1 : s.focusNonce,
    }));
  },

  setXrayMode: (on) =>
    set((s) => ({ xrayMode: on, ...(on ? {} : { simMode: 'idle' as SimMode, simPhase: 0 }) })),

  toggleXrayMode: () => set((s) => {
    const on = !s.xrayMode;
    return { xrayMode: on, ...(on ? {} : { simMode: 'idle' as SimMode, simPhase: 0 }) };
  }),

  setSimMode: (simMode) => set({ simMode, simPhase: 0 }),
  setSimPhase: (phase) => set({ simPhase: Math.max(0, Math.min(1, phase)) }),
  selectHotspot: (activeHotspot) => set({ activeHotspot }),

  patchEscalatorConfig: (partial) =>
    set((s) => {
      const next: EscalatorConfig = { ...s.escalatorConfig, ...partial };
      next.riseMm = clampRiseForModel(next.modelId, next.riseMm);
      if (next.modelId === 'FEW') next.riseMm = 24000;
      return { escalatorConfig: next };
    }),

  patchConveyorConfig: (partial) =>
    set((s) => {
      const next: ConveyorConfig = { ...s.conveyorConfig, ...partial };
      next.riseMm = clampRiseForModel(next.modelId, next.riseMm);
      return { conveyorConfig: next };
    }),

  toggleEscalatorRunning: () =>
    set((s) => ({ escalatorConfig: { ...s.escalatorConfig, running: !s.escalatorConfig.running } })),

  toggleConveyorRunning: () =>
    set((s) => ({ conveyorConfig: { ...s.conveyorConfig, running: !s.conveyorConfig.running } })),

  selectUseCase: (id) =>
    set((s) => {
      const preset = getUseCasePreset(id) ?? USE_CASE_PRESETS.office;
      const focusNonce = s.focusNonce + 1;
      const cat = preset.productCategory;
      const mode = productModeForCategory(cat);
      let config = s.config;
      if (mode === 'elevator') {
        const model = getModelById(preset.modelId);
        const cap = model.capacities.find((c) => c.id === preset.capacityId) ?? model.capacities[0];
        const speed = model.speed_options_ms.includes(1.75) ? 1.75 : model.speed_options_ms[0] ?? 1;
        const base: CabinConfig = {
          ...s.config,
          modelId: preset.modelId,
          capacityId: cap.id,
          speedMs: speed,
          auxiliaryDisabilityCop: id === 'hospital',
        };
        const cabinPreset = getPresetById(preset.presetId) ?? getDefaultPreset();
        config = presetToConfig(cabinPreset, base);
      }
      const activeModel: ActiveModelId = preset.modelId;
      let escalatorConfig = s.escalatorConfig;
      let conveyorConfig = s.conveyorConfig;
      if (cat === 'escalator') {
        escalatorConfig = {
          ...s.escalatorConfig,
          modelId: activeModel as EscalatorConfig['modelId'],
          riseMm: id === 'transit' ? 6000 : 4500,
          stepWidthMm: 1000,
          running: false,
        };
        escalatorConfig.riseMm = clampRiseForModel(escalatorConfig.modelId, escalatorConfig.riseMm);
      } else if (cat === 'conveyor') {
        const cm = (preset.secondaryModelId ?? activeModel) as EscalatorConfig['modelId'];
        conveyorConfig = {
          ...s.conveyorConfig,
          modelId: cm,
          riseMm: clampRiseForModel(cm, cm === 'FEW' ? 24000 : 4500),
          stepWidthMm: 1000,
          running: false,
        };
      }
      return {
        useCase: id,
        showUseCaseOverlay: false,
        productCategory: cat,
        productMode: mode,
        activeModel,
        config,
        escalatorConfig,
        conveyorConfig,
        xrayMode: false,
        simMode: 'idle',
        simPhase: 0,
        activeHotspot: null,
        mechMotion: false,
        guidedStep: 'machine',
        cameraPreset: mode === 'escalator' ? 'esc-hero' : 'hero-34',
        cameraNonce: s.cameraNonce + 1,
        focusTarget: preset.focusTarget,
        focusNonce,
      };
    }),

  skipToEngineer: () =>
    set((s) => ({
      showUseCaseOverlay: false,
      experienceMode: 'engineer',
      focusTarget: 'hero',
      focusNonce: s.focusNonce + 1,
    })),

  dismissUseCasePicker: () => set({ showUseCaseOverlay: false }),
  openUseCasePicker: () => set({ showUseCaseOverlay: true }),

  setExperienceMode: (experienceMode) =>
    set((s) => ({
      experienceMode,
      showUseCaseOverlay: experienceMode === 'engineer' ? false : s.showUseCaseOverlay,
    })),

  setGuidedStep: (guidedStep) =>
    set((s) => {
      const isEsc = s.productMode === 'escalator';
      const target: FocusTargetId = isEsc
        ? guidedStep === 'machine'
          ? 'esc-hero'
          : guidedStep === 'cabin'
            ? 'esc-hero'
            : guidedStep === 'touch'
              ? 'esc-comb'
              : 'esc-truss'
        : guidedStep === 'machine'
          ? 'machine-top'
          : guidedStep === 'cabin'
            ? 'walls'
            : guidedStep === 'touch'
              ? 'buttons'
              : 'xray';
      return {
        guidedStep,
        focusTarget: target,
        focusNonce: s.focusNonce + 1,
        ...(guidedStep === 'tech' ? { xrayMode: true } : {}),
      };
    }),

  focusPart: (focusTarget) =>
    set((s) => {
      const base = { focusTarget, focusNonce: s.focusNonce + 1 };
      if (focusTarget === 'xray') return { ...base, xrayMode: true };
      if (focusTarget.startsWith('esc-')) {
        const cat: ProductCategory = isEscalatorCategory(s.productCategory) ? s.productCategory : 'escalator';
        const activeModel: ActiveModelId = isEscalatorCategory(s.productCategory) ? s.activeModel : 'FES-302';
        return {
          ...base,
          productCategory: cat,
          productMode: 'escalator' as ProductMode,
          activeModel,
          cameraPreset: (focusTarget === 'esc-comb' ? 'esc-comb' : focusTarget === 'esc-truss' ? 'esc-truss' : 'esc-hero') as CameraPresetId,
          cameraNonce: s.cameraNonce + 1,
        };
      }
      if (s.productMode === 'escalator') {
        const modelId: ModelId = 'M300';
        return {
          ...base,
          productCategory: 'elevator' as ProductCategory,
          productMode: 'elevator' as ProductMode,
          activeModel: modelId,
          config: syncConfigToModel(s.config, modelId),
          cameraPreset: 'hero-34' as CameraPresetId,
          cameraNonce: s.cameraNonce + 1,
        };
      }
      return base;
    }),

  setCrowdEnabled: (crowdEnabled) => set({ crowdEnabled }),
  setMechMotion: (mechMotion) => set({ mechMotion }),
  setPressedFloor: (pressedFloor) => set({ pressedFloor: Math.max(1, Math.min(24, Math.round(pressedFloor))) }),
  setPeopleAvailable: (peopleAvailable) => set({ peopleAvailable }),
}));

function elevatorModelsOwner(capacityId: string): ModelId | undefined {
  for (const m of ['M300', 'M670', 'S810', 'A100', 'S100', 'HC-101', 'HC-007', 'HC-012', 'HC-010'] as ModelId[]) {
    if (getModelById(m).capacities.some((c) => c.id === capacityId)) return m;
  }
  return undefined;
}

export { getDefaultPreset };
