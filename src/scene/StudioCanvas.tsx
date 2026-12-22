import { Component, Suspense, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { StudioStage } from './StudioStage';

class CanvasErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="canvas-fallback">
          <div className="canvas-fallback-card">
            <strong>3D stage unavailable</strong>
            <span>The showroom requires WebGL. Reload to retry.</span>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function StudioCanvas() {
  return (
    <div className="canvas-wrap">
      <CanvasErrorBoundary>
        <Canvas
          frameloop="demand"
          shadows
          dpr={[1, 1.75]}
          gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
          camera={{ position: [4.8, 2.25, 8.2], fov: 38, near: 0.05, far: 120 }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.08;
            gl.outputColorSpace = THREE.SRGBColorSpace;
            gl.shadowMap.enabled = true;
            gl.shadowMap.type = THREE.PCFSoftShadowMap;
            // Static shadow map: the light never moves, so re-render the shadow pass
            // only when StudioStage marks needsUpdate (major config/product/theme changes).
            gl.shadowMap.autoUpdate = false;
          }}
        >
          <Suspense fallback={null}>
            <StudioStage />
          </Suspense>
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}
