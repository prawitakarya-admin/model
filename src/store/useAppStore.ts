import { create } from 'zustand';
import {
  CabinConfig,
  CameraPresetId,
  Locale,
  ModelId,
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
}));

export { getDefaultPreset };
