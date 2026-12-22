import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { useAppStore } from '../store/useAppStore';
import { getModelById, getCapacitySpec, getHotspotsByProduct } from '../data/catalog';
import { getMechSource } from './xray/MechAssemblies';
import type { SceneMetrics } from '../types/sjec';

export function DebugBridge(): null {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    window.__SJEC_DEBUG__ = {
      getMetrics: () => {
        const st = useAppStore.getState();
        const state = get();
        const model = getModelById(st.config.modelId);
        const cap = getCapacitySpec(st.config.modelId, st.config.capacityId);
        const dpr = state.viewport.dpr;
        const metrics: SceneMetrics & { modelId: string } = {
          drawCalls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
          textures: gl.info.memory.textures,
          geometries: gl.info.memory.geometries,
          dpr,
          carWidthM: Math.round((cap?.car_w_mm ?? 1600) / 1000 * 100) / 100,
          carDepthM: Math.round((cap?.car_d_mm ?? 1400) / 1000 * 100) / 100,
          carHeightM: Math.round((cap?.car_h_mm ?? 2300) / 1000 * 100) / 100,
          mechSource: getMechSource(),
          productMode: st.productMode,
          productCategory: st.productCategory,
          simMode: st.simMode,
          simPhase: st.simPhase,
          escalatorRunning: st.productCategory === 'conveyor' ? st.conveyorConfig.running : st.escalatorConfig.running,
          hotspotCount: getHotspotsByProduct(st.productMode).length,
          peopleAvailable: st.peopleAvailable,
          crowdEnabled: st.crowdEnabled,
          modelId: model.id,
        };
        return metrics;
      },
      setCameraPreset: (preset) => {
        useAppStore.getState().setCameraPreset(preset);
        invalidate();
      },
      setDoorOpen: (open) => {
        useAppStore.getState().setDoorOpen(open);
        invalidate();
      },
      applyPreset: (presetId) => {
        useAppStore.getState().applyPreset(presetId);
        invalidate();
      },
      setLocale: (locale) => useAppStore.getState().setLocale(locale),
      setStudioTheme: (theme) => useAppStore.getState().setStudioTheme(theme),
      forceRender: () => invalidate(),
      setProductCategory: (category) => useAppStore.getState().setProductCategory(category),
      setProductMode: (mode) => useAppStore.getState().setProductMode(mode),
      setActiveModel: (id) => useAppStore.getState().setActiveModel(id),
      setXrayMode: (on) => useAppStore.getState().setXrayMode(on),
      setSimMode: (mode) => useAppStore.getState().setSimMode(mode),
      selectHotspot: (id) => useAppStore.getState().selectHotspot(id),
      setEscalatorConfig: (partial) => useAppStore.getState().patchEscalatorConfig(partial),
      setConveyorConfig: (partial) => useAppStore.getState().patchConveyorConfig(partial),
      setUseCase: (u) => useAppStore.getState().selectUseCase(u),
      dismissUseCasePicker: () => useAppStore.getState().dismissUseCasePicker(),
      setExperienceMode: (m) => useAppStore.getState().setExperienceMode(m),
      setGuidedStep: (s) => useAppStore.getState().setGuidedStep(s),
      focusPart: (t) => useAppStore.getState().focusPart(t),
      setCrowdEnabled: (on) => useAppStore.getState().setCrowdEnabled(on),
      setMechMotion: (on) => useAppStore.getState().setMechMotion(on),
      setPressedFloor: (n) => useAppStore.getState().setPressedFloor(n),
    };
    return () => {
      delete window.__SJEC_DEBUG__;
    };
  }, [gl, get, invalidate]);

  return null;
}
