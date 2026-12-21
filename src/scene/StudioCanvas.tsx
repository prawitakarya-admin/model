import { Component, Suspense, useEffect, useMemo, useState } from 'react';
import type { CSSProperties, ErrorInfo, JSX, ReactNode } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { getCapacitySpec } from '../data/catalog';
import { useAppStore } from '../store/useAppStore';
import type { EscalatorConfig, HotspotId, ProductMode, SimMode } from '../types/sjec';
import { CameraRig } from './CameraRig';
import { DebugBridge } from './DebugBridge';
import { CabinAssembly } from './elevator/CabinAssembly';
import { CeilingAssembly } from './elevator/CeilingAssembly';
import { DoorAssembly } from './elevator/DoorAssembly';
import { EscalatorRig } from './escalator/EscalatorRig';
import { useInvalidateOnStoreChange } from './hooks';
import { sweepCopCache } from './materials/copCanvasTex';
import { bindSceneRef, sweepMaterialCaches } from './materials/pbrLibrary';
import { SimController } from './sim/SimController';
import { StudioStage } from './StudioStage';
import { HotspotMarkers } from './xray/HotspotMarkers';
import { ShaftXRayRig } from './xray/ShaftXRayRig';

/* ------------------------------------------------------------------ */
/* Fallback UI (self-contained inline styles — no CSS dependency)      */
/* ------------------------------------------------------------------ */

function fallbackStyle(): CSSProperties {
  return {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    background: 'linear-gradient(180deg, #10141a 0%, #1a2029 100%)',
    color: '#e8ecf2',
    fontFamily: '"Segoe UI", system-ui, sans-serif',
    textAlign: 'center',
    padding: 24,
    zIndex: 10,
  };
}

function FallbackPanel({ title, detail, onRetry }: { title: string; detail: string; onRetry?: () => void }): JSX.Element {
  return (
    <div style={fallbackStyle()}>
      <div style={{ fontSize: 15, letterSpacing: '0.28em', color: '#9aa4b2' }}>SJEC · PRAWITA KARYA</div>
      <div style={{ fontSize: 22, fontWeight: 700 }}>{title}</div>
      <div style={{ fontSize: 14, color: '#aab3c0', maxWidth: 420, lineHeight: 1.5 }}>{detail}</div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          style={{
            marginTop: 8,
            padding: '10px 22px',
            borderRadius: 8,
            border: '1px solid #3d4654',
            background: '#232a35',
            color: '#e8ecf2',
            fontSize: 14,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Reload showcase
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Error boundary                                                      */
/* ------------------------------------------------------------------ */

interface BoundaryProps {
  children: ReactNode;
}
interface BoundaryState {
  error: Error | null;
}

class SceneErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[SJEC studio] render error', error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <FallbackPanel
          title="3D showcase could not start"
          detail="The interactive cabin viewer hit an unexpected error. Please reload — your configuration is preserved."
          onRetry={() => window.location.reload()}
        />
      );
    }
    return this.props.children;
  }
}

/* ------------------------------------------------------------------ */
/* Context-loss guard + demand invalidation                            */
/* ------------------------------------------------------------------ */

function SceneEffects({ onContextLost }: { onContextLost: (lost: boolean) => void }): null {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  useInvalidateOnStoreChange();

  useEffect(() => {
    bindSceneRef(scene);
    return () => bindSceneRef(null);
  }, [scene]);

  // demand frameloop: release stale unmounted finish/COP textures every frame
  useFrame(() => {
    sweepMaterialCaches();
    sweepCopCache();
  });

  useEffect(() => {
    const canvas = gl.domElement;
    const onLost = (e: Event): void => {
      e.preventDefault();
      onContextLost(true);
    };
    const onRestored = (): void => {
      onContextLost(false);
      invalidate();
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
    };
  }, [gl, invalidate, onContextLost]);

  return null;
}

/* ------------------------------------------------------------------ */
/* Pass-2 demand invalidator                                           */
/* ------------------------------------------------------------------ */

/**
 * frameloop="demand": every Pass-2 store toggle (product / x-ray / sim /
 * escalator config / hotspot) must produce exactly one invalidation so the
 * new state renders once, then the GPU idles. Active motion (camera flights,
 * door travel, sim, running steps) drives its own per-frame invalidate.
 */
function Pass2Invalidator({
  productMode,
  xrayMode,
  simMode,
  escalatorConfig,
  activeHotspot,
}: {
  productMode: ProductMode;
  xrayMode: boolean;
  simMode: SimMode;
  escalatorConfig: EscalatorConfig;
  activeHotspot: HotspotId | null;
}): null {
  const invalidate = useThree((s) => s.invalidate);
  // NOTE: simPhase is intentionally NOT a dependency — SimController drives
  // per-frame invalidation while a sim runs, so the React tree never re-renders
  // on phase ticks (zero per-frame reconciliation, zero texture churn).
  useEffect(() => {
    invalidate();
  }, [productMode, xrayMode, simMode, escalatorConfig, activeHotspot, invalidate]);
  return null;
}

/* ------------------------------------------------------------------ */
/* Canvas host                                                         */
/* ------------------------------------------------------------------ */

function detectWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function CanvasHost(): JSX.Element {
  const [contextLost, setContextLost] = useState(false);
  const [webglOk] = useState(detectWebGL);

  const productMode = useAppStore((s) => s.productMode);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const simMode = useAppStore((s) => s.simMode);
  const activeHotspot = useAppStore((s) => s.activeHotspot);
  const escalatorConfig = useAppStore((s) => s.escalatorConfig);
  const config = useAppStore((s) => s.config);
  const selectHotspot = useAppStore((s) => s.selectHotspot);

  const carDims = useMemo(() => {
    const spec = getCapacitySpec(config.modelId, config.capacityId);
    return {
      widthM: spec.car_w_mm / 1000,
      depthM: spec.car_d_mm / 1000,
      heightM: spec.car_h_mm / 1000,
    };
  }, [config.modelId, config.capacityId]);

  if (!webglOk) {
    return (
      <div className="w-full h-full" style={{ position: 'relative' }}>
        <FallbackPanel
          title="WebGL is not available"
          detail="This browser or device cannot render the interactive 3D cabin. Please open the showcase in a recent Chrome, Edge or Safari with hardware acceleration enabled."
        />
      </div>
    );
  }

  const elevator = productMode === 'elevator';

  return (
    <div className="w-full h-full" style={{ position: 'relative' }}>
      <Canvas
        frameloop="demand"
        dpr={[1, 1.5]}
        shadows={false}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        camera={{ position: [2.9, 1.95, 4.1], fov: 47, near: 0.05, far: 150 }}
        onCreated={({ gl, camera }) => {
          gl.localClippingEnabled = true;
          // layer 2 = emissive fixture surfaces, excluded from the interior point light
          camera.layers.enable(2);
        }}
      >
        <SceneEffects onContextLost={setContextLost} />
        <StudioStage />

        {elevator ? (
          <>
            <CabinAssembly xrayOpacity={xrayMode ? 0.28 : 1} emergencyPower={simMode !== 'idle'} />
            <CeilingAssembly />
            <DoorAssembly xrayOpacity={xrayMode ? 0.35 : 1} />
          </>
        ) : (
          <Suspense fallback={null}>
            <EscalatorRig config={escalatorConfig} xrayMode={xrayMode} />
          </Suspense>
        )}

        {/* Always-on Pass-2 systems */}
        <SimController />
        <HotspotMarkers
          productMode={productMode}
          visible={xrayMode}
          activeHotspot={activeHotspot}
          onSelect={(id: HotspotId) => selectHotspot(id)}
        />
        <Suspense fallback={null}>
          <ShaftXRayRig
            visible={elevator && xrayMode}
            carDims={carDims}
            simMode={simMode}
            simPhase={0}
          />
        </Suspense>

        <CameraRig />
        <DebugBridge />
        <Pass2Invalidator
          productMode={productMode}
          xrayMode={xrayMode}
          simMode={simMode}
          escalatorConfig={escalatorConfig}
          activeHotspot={activeHotspot}
        />
      </Canvas>
      {contextLost && (
        <FallbackPanel
          title="Graphics context was interrupted"
          detail="The GPU context was lost (this can happen when the device sleeps or runs out of memory). The showcase will resume automatically when the context is restored."
          onRetry={() => window.location.reload()}
        />
      )}
    </div>
  );
}

/**
 * Frozen cross-boundary export: full-bleed procedural SJEC cabin showcase.
 * 100% procedural Canvas PBR — zero external assets, zero postprocessing.
 */
export function StudioCanvas(): JSX.Element {
  return (
    <SceneErrorBoundary>
      <CanvasHost />
    </SceneErrorBoundary>
  );
}
