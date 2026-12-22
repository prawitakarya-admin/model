import { useEffect, useRef } from 'react';
import { CameraControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../store/useAppStore';
import type { FocusTargetId, ProductMode } from '../types/sjec';
import { ESCALATOR_WORLD_BOX, ELEVATOR_WORLD_BOX } from './worldBounds';

interface Shot {
  pos: [number, number, number];
  target: [number, number, number];
}

const ELEVATOR_SHOTS: Record<string, Shot> = {
  hero: { pos: [4.6, 2.15, 7.7], target: [0, 1.55, 0.3] },
  lobby: { pos: [3.2, 1.8, 7.2], target: [0, 1.45, 1.2] },
  'machine-top': { pos: [3.0, 3.55, 4.0], target: [0, 2.72, -0.1] },
  walls: { pos: [2.7, 1.85, 3.4], target: [0, 1.45, 0.1] },
  ceiling: { pos: [1.9, 2.75, 2.2], target: [0, 2.25, 0] },
  floor: { pos: [2.1, 1.15, 2.8], target: [0, 0.1, 0] },
  cop: { pos: [1.25, 1.58, 2.55], target: [0.55, 1.42, 0.85] },
  buttons: { pos: [0.95, 1.55, 2.1], target: [0.55, 1.38, 0.92] },
  handrail: { pos: [1.85, 1.5, 2.2], target: [0.8, 1.12, 0] },
  xray: { pos: [5.3, 2.85, 6.5], target: [0, 1.75, 0] },
};

const ESCALATOR_SHOTS: Record<string, Shot> = {
  'esc-hero': { pos: [7.8, 4.7, 11.4], target: [0, 2.1, 0] },
  'esc-truss': { pos: [5.6, 2.7, 7.4], target: [0, 1.85, 0] },
  'esc-comb': { pos: [2.9, 1.55, 7.6], target: [0, 0.72, 4.6] },
  xray: { pos: [5.6, 2.7, 7.4], target: [0, 1.85, 0] },
};

function shotFor(productMode: ProductMode, focusTarget: FocusTargetId, productCategory: string): Shot {
  if (productMode === 'escalator') {
    if (productCategory === 'conveyor' && focusTarget === 'esc-comb') {
      return { pos: [3.0, 1.5, 8.4], target: [0, 0.35, 2.2] };
    }
    return ESCALATOR_SHOTS[focusTarget] ?? ESCALATOR_SHOTS['esc-hero'];
  }
  return ELEVATOR_SHOTS[focusTarget] ?? ELEVATOR_SHOTS.hero;
}

export function CameraRig() {
  const controlsRef = useRef<any>(null);
  const invalidate = useThree((s) => s.invalidate);
  const productMode = useAppStore((s) => s.productMode);
  const productCategory = useAppStore((s) => s.productCategory);
  const focusTarget = useAppStore((s) => s.focusTarget);
  const focusNonce = useAppStore((s) => s.focusNonce);
  const cameraPreset = useAppStore((s) => s.cameraPreset);
  const cameraNonce = useAppStore((s) => s.cameraNonce);
  const first = useRef(true);

  useEffect(() => {
    const c = controlsRef.current;
    if (!c) return;
    const box = productMode === 'escalator' ? ESCALATOR_WORLD_BOX : ELEVATOR_WORLD_BOX;
    c.minDistance = productMode === 'escalator' ? 1.7 : 1.15;
    c.maxDistance = productMode === 'escalator' ? 17.5 : 9.8;
    c.minPolarAngle = 0.25;
    c.maxPolarAngle = Math.PI * 0.49;
    c.smoothTime = 0.55;
    c.draggable = true;
    c.dollyToCursor = true;
    if (typeof c.setBoundary === 'function') {
      c.setBoundary(new THREE.Box3(box.min.clone(), box.max.clone()));
    }
    const targetFocus = mapCameraToFocus(cameraPreset, focusTarget, productMode);
    const shot = shotFor(productMode, targetFocus, productCategory);
    const animated = !first.current;
    first.current = false;
    c.setLookAt(shot.pos[0], shot.pos[1], shot.pos[2], shot.target[0], shot.target[1], shot.target[2], animated);
    invalidate();
  }, [productMode, productCategory, focusTarget, focusNonce, cameraPreset, cameraNonce, invalidate]);

  return (
    <CameraControls
      ref={controlsRef}
      makeDefault
      dollyToCursor
      minDistance={1.15}
      maxDistance={17.5}
      minPolarAngle={0.25}
      maxPolarAngle={Math.PI * 0.49}
      smoothTime={0.55}
      onChange={() => invalidate()}
    />
  );
}

function mapCameraToFocus(
  cameraPreset: string,
  focusTarget: FocusTargetId,
  productMode: ProductMode,
): FocusTargetId {
  if (productMode === 'escalator') {
    if (cameraPreset === 'esc-comb') return 'esc-comb';
    if (cameraPreset === 'esc-truss') return 'esc-truss';
    if (cameraPreset === 'esc-hero') return 'esc-hero';
    return focusTarget;
  }
  switch (cameraPreset) {
    case 'hero-34': return 'hero';
    case 'interior-wide': return 'walls';
    case 'cop-closeup': return 'cop';
    case 'ceiling-detail': return 'ceiling';
    case 'door-lobby': return 'lobby';
    case 'xray-full': return 'xray';
    default: return focusTarget;
  }
}
