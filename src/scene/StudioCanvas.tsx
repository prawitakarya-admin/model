import { Component, useEffect, useState } from 'react';
import type { CSSProperties, ErrorInfo, JSX, ReactNode } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { CameraRig } from './CameraRig';
import { DebugBridge } from './DebugBridge';
import { CabinAssembly } from './elevator/CabinAssembly';
import { CeilingAssembly } from './elevator/CeilingAssembly';
import { DoorAssembly } from './elevator/DoorAssembly';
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
        camera={{ position: [2.9, 1.95, 4.1], fov: 47, near: 0.05, far: 60 }}
        onCreated={({ gl, camera }) => {
          gl.localClippingEnabled = true;
          // layer 2 = emissive fixture surfaces, excluded from the interior point light
          camera.layers.enable(2);
        }}
      >
        <SceneEffects onContextLost={setContextLost} />
        <StudioStage />
        <CabinAssembly />
        <CeilingAssembly />
        <DoorAssembly />
        <CameraRig />
        <DebugBridge />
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
