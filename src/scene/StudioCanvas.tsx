import { Component, useEffect, useState } from 'react';
import type { CSSProperties, ErrorInfo, JSX, ReactNode } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useAppStore } from '../store/useAppStore';
import { useInvalidateOnStoreChange } from './hooks';
import { sweepCopCache } from './materials/copCanvasTex';
import { bindSceneRef, sweepMaterialCaches } from './materials/pbrLibrary';
import { StudioStage } from './StudioStage';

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

  // demand frameloop: release stale unmounted finish/COP textures when a frame runs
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
/* Demand invalidator (Pass-2 + Pass-2.5)                              */
/* ------------------------------------------------------------------ */

/**
 * frameloop="demand": every discrete store toggle (product / x-ray / sim /
 * escalator config / hotspot / use-case / guided step / focus / crowd /
 * mechMotion / theme / config) produces exactly one invalidation so the new
 * state renders once, then the GPU idles. Continuous motion (camera flights,
 * door travel, sim, running steps, crowd, mechMotion) drives its own per-frame
 * invalidate from inside the moving rig.
 */
function Pass2Invalidator(): null {
  const invalidate = useThree((s) => s.invalidate);
  const productMode = useAppStore((s) => s.productMode);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const simMode = useAppStore((s) => s.simMode);
  const activeHotspot = useAppStore((s) => s.activeHotspot);
  const escalatorConfig = useAppStore((s) => s.escalatorConfig);
  const doorOpen = useAppStore((s) => s.doorOpen);
  const useCase = useAppStore((s) => s.useCase);
  const experienceMode = useAppStore((s) => s.experienceMode);
  const guidedStep = useAppStore((s) => s.guidedStep);
  const focusTarget = useAppStore((s) => s.focusTarget);
  const focusNonce = useAppStore((s) => s.focusNonce);
  const crowdEnabled = useAppStore((s) => s.crowdEnabled);
  const mechMotion = useAppStore((s) => s.mechMotion);
  const pressedFloor = useAppStore((s) => s.pressedFloor);
  const studioTheme = useAppStore((s) => s.studioTheme);
  const config = useAppStore((s) => s.config);

  // NOTE: simPhase is intentionally NOT a dependency — SimController drives
  // per-frame invalidation while a sim runs, so the React tree never re-renders
  // on phase ticks (zero per-frame reconciliation, zero texture churn).
  useEffect(() => {
    invalidate();
  }, [
    productMode,
    xrayMode,
    simMode,
    escalatorConfig,
    activeHotspot,
    doorOpen,
    useCase,
    experienceMode,
    guidedStep,
    focusTarget,
    focusNonce,
    crowdEnabled,
    mechMotion,
    pressedFloor,
    studioTheme,
    config,
    invalidate,
  ]);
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
        <Pass2Invalidator />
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
