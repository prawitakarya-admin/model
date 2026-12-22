import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { getCapacitySpec, getHotspotsByProduct } from '../data/catalog';
import { useAppStore } from '../store/useAppStore';
import type { SjecDebugBridge } from '../types/sjec';
import { sceneCommands } from './commands';
import { getMechSource } from './xray/MechAssemblies';

/**
 * Registers window.__SJEC_DEBUG__ (typed by the frozen SjecDebugBridge) while
 * the Canvas is mounted; cleans up on unmount. getMetrics/forceRender perform
 * a synchronous render so headless verifiers always read fresh GPU counters.
 */
export function DebugBridge(): null {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const bridge: SjecDebugBridge = {
      getMetrics: () => {
        gl.render(scene, camera);
        const { config, productMode, simMode, simPhase, escalatorConfig } = useAppStore.getState();
        const spec = getCapacitySpec(config.modelId, config.capacityId);
        return {
          drawCalls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
          textures: gl.info.memory.textures,
          geometries: gl.info.memory.geometries,
          dpr: gl.getPixelRatio(),
          carWidthM: spec.car_w_mm / 1000,
          carDepthM: spec.car_d_mm / 1000,
          carHeightM: spec.car_h_mm / 1000,
          // ── Pass-2 metrics ──
          mechSource: getMechSource(),
          productMode,
          simMode,
          simPhase,
          escalatorRunning: escalatorConfig.running,
          hotspotCount: getHotspotsByProduct(productMode).length,
        };
      },
      setCameraPreset: (preset, instant) => {
        sceneCommands.cameraInstant = !!instant;
        useAppStore.getState().setCameraPreset(preset);
      },
      setDoorOpen: (open, instant) => {
        sceneCommands.doorInstant = !!instant;
        useAppStore.getState().setDoorOpen(open);
      },
      applyPreset: (presetId) => useAppStore.getState().applyPreset(presetId),
      setLocale: (locale) => useAppStore.getState().setLocale(locale),
      setStudioTheme: (theme) => useAppStore.getState().setStudioTheme(theme),
      // ── Pass-2 bridge actions (wired to the frozen store) ──
      setProductMode: (mode) => useAppStore.getState().setProductMode(mode),
      setXrayMode: (on) => useAppStore.getState().setXrayMode(on),
      setSimMode: (mode) => useAppStore.getState().setSimMode(mode),
      selectHotspot: (id) => useAppStore.getState().selectHotspot(id),
      setEscalatorConfig: (partial) => useAppStore.getState().patchEscalatorConfig(partial),
      // ── Pass-2.5 bridge actions ──
      setUseCase: (u) => useAppStore.getState().selectUseCase(u),
      dismissUseCasePicker: () => useAppStore.getState().dismissUseCasePicker(),
      setExperienceMode: (m) => useAppStore.getState().setExperienceMode(m),
      setGuidedStep: (s) => useAppStore.getState().setGuidedStep(s),
      focusPart: (t, instant) => {
        sceneCommands.cameraInstant = !!instant;
        useAppStore.getState().focusPart(t);
      },
      setCrowdEnabled: (on) => useAppStore.getState().setCrowdEnabled(on),
      setMechMotion: (on) => useAppStore.getState().setMechMotion(on),
      forceRender: () => {
        invalidate();
        gl.render(scene, camera);
      },
    };
    window.__SJEC_DEBUG__ = bridge;
    return () => {
      if (window.__SJEC_DEBUG__ === bridge) delete window.__SJEC_DEBUG__;
    };
  }, [gl, scene, camera, invalidate]);

  return null;
}
