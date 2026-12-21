import { create } from 'zustand';
import {
  CabinConfig,
  CameraPresetId,
  EscalatorConfig,
  HotspotId,
  Locale,
  ModelId,
  ProductMode,
  SimMode,
  StudioTheme,
} from '../types/sjec';
import {
  findCapacitySpec,
  getCapacitySpec,
  getDefaultPreset,
  getDefaultConfig,
  getModelById,
  getPresetById,
  presetToConfig,
  sjecCatalog,
} from '../data/catalog';

interface AppState {
  locale: Locale;
  studioTheme: StudioTheme;
  presentationMode: boolean;
  embedMode: boolean;
  doorOpen: boolean;
  cameraPreset: CameraPresetId;
  cameraNonce: number; // increment to force re-focus even on same preset
  config: CabinConfig;

  // ── Pass 2 additive state (frozen contract) ──
  productMode: ProductMode;
  xrayMode: boolean;
  simMode: SimMode;
  simPhase: number;
  activeHotspot: HotspotId | null;
  escalatorConfig: EscalatorConfig;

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

  // ── Pass 2 additive actions (frozen contract) ──
  setProductMode: (mode: ProductMode) => void;
  setXrayMode: (on: boolean) => void;
  toggleXrayMode: () => void;
  setSimMode: (mode: SimMode) => void;
  setSimPhase: (phase: number) => void;
  selectHotspot: (id: HotspotId | null) => void;
  patchEscalatorConfig: (partial: Partial<EscalatorConfig>) => void;
  toggleEscalatorRunning: () => void;
}

function readEmbedMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('embed') === '1';
  } catch {
    return false;
  }
}

export const useAppStore = create<AppState>((set) => ({
  locale: 'en',
  studioTheme: 'gallery-light',
  presentationMode: false,
  embedMode: readEmbedMode(),
  doorOpen: true,
  cameraPreset: 'hero-34',
  cameraNonce: 0,
  config: getDefaultConfig(),
  productMode: 'elevator',
  xrayMode: false,
  simMode: 'idle',
  simPhase: 0,
  activeHotspot: null,
  escalatorConfig: {
    modelId: 'FES-302',
    riseMm: 4500,
    stepWidthMm: 1000,
    balustrade: 'slim-glass',
    skirtLed: true,
    combLed: true,
    running: false,
  },

  setLocale: (locale) => set({ locale }),

  setStudioTheme: (studioTheme) => set({ studioTheme }),

  togglePresentationMode: () => set((s) => ({ presentationMode: !s.presentationMode })),

  setPresentationMode: (presentationMode) => set({ presentationMode }),

  setDoorOpen: (doorOpen) => set({ doorOpen }),

  toggleDoorOpen: () => set((s) => ({ doorOpen: !s.doorOpen })),

  setCameraPreset: (cameraPreset) =>
    set((s) => ({ cameraPreset, cameraNonce: s.cameraNonce + 1 })),

  setModel: (modelId) =>
    set((s) => {
      const model = getModelById(modelId);
      const current = findCapacitySpec(s.config.capacityId);
      const targetLoad = current?.load_kg ?? 1000;
      // Keep equivalent tonnage when switching models; otherwise pick the nearest capacity.
      const matched =
        model.capacities.find((c) => c.load_kg === targetLoad) ??
        [...model.capacities].sort(
          (a, b) => Math.abs(a.load_kg - targetLoad) - Math.abs(b.load_kg - targetLoad),
        )[0] ??
        model.capacities[0];
      const speedSupported = model.speed_options_ms.includes(s.config.speedMs);
      return {
        config: {
          ...s.config,
          modelId,
          capacityId: matched.id,
          speedMs: speedSupported ? s.config.speedMs : 1.75,
        },
      };
    }),

  setCapacity: (capacityId) =>
    set((s) => {
      const spec = findCapacitySpec(capacityId);
      if (!spec) return s;
      const owner = sjecCatalog.pass1_passenger_models.find((m) =>
        m.capacities.some((c) => c.id === capacityId),
      );
      return {
        config: {
          ...s.config,
          capacityId,
          modelId: (owner?.id as ModelId | undefined) ?? s.config.modelId,
        },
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
      if (partial.capacityId) {
        const spec = getCapacitySpec(next.modelId, partial.capacityId);
        next.capacityId = spec.id;
      }
      return { config: next };
    }),

  // ── Pass 2 additive actions ──

  setProductMode: (mode) =>
    set((s) => {
      if (s.productMode === mode) return s;
      return {
        productMode: mode,
        cameraPreset: mode === 'escalator' ? 'esc-hero' : 'hero-34',
        cameraNonce: s.cameraNonce + 1,
        simMode: 'idle',
        simPhase: 0,
        activeHotspot: null,
      };
    }),

  setXrayMode: (on) =>
    set((s) => {
      if (s.xrayMode === on) return s;
      return {
        xrayMode: on,
        ...(on ? {} : { simMode: 'idle' as SimMode, simPhase: 0 }),
      };
    }),

  toggleXrayMode: () =>
    set((s) => {
      const on = !s.xrayMode;
      return {
        xrayMode: on,
        ...(on ? {} : { simMode: 'idle' as SimMode, simPhase: 0 }),
      };
    }),

  setSimMode: (mode) =>
    set((s) => ({
      simMode: mode,
      simPhase: 0,
      ...(mode !== 'idle' && s.productMode === 'elevator' ? { xrayMode: true } : {}),
    })),

  setSimPhase: (phase) => {
    const p = Math.max(0, Math.min(1, phase));
    set((s) => (Math.abs(s.simPhase - p) < 0.002 ? s : { simPhase: p }));
  },

  selectHotspot: (id) => set((s) => (s.activeHotspot === id ? s : { activeHotspot: id })),

  patchEscalatorConfig: (partial) =>
    set((s) => {
      const next: EscalatorConfig = { ...s.escalatorConfig, ...partial };
      next.riseMm = Math.max(3000, Math.min(9000, Math.round(next.riseMm / 50) * 50));
      return { escalatorConfig: next };
    }),

  toggleEscalatorRunning: () =>
    set((s) => ({
      escalatorConfig: { ...s.escalatorConfig, running: !s.escalatorConfig.running },
    })),
}));

export { getDefaultPreset };
