import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { getCapacitySpec } from '../data/catalog';
import { useAppStore } from '../store/useAppStore';
import type { SjecDebugBridge } from '../types/sjec';
import { sceneCommands } from './commands';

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
        const { config } = useAppStore.getState();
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
