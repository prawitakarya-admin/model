import { useEffect, useRef } from 'react';
import type { ComponentRef, JSX } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { CameraControls } from '@react-three/drei';
import { useAppStore } from '../store/useAppStore';
import type { CabinConfig, CameraPresetId, EscalatorConfig, FocusTargetId } from '../types/sjec';
import { sceneCommands } from './commands';
import { useCabinDims } from './hooks';
import type { CabinDims } from './hooks';
import { getCopPlacement } from './placement';
import { computeEscalatorLayout } from './escalator/escalatorMath';

type CameraControlsImpl = ComponentRef<typeof CameraControls>;

interface CamDest {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

/* ------------------------------------------------------------------ */
/* Framing helpers (validated numerically at 1366x768 & 1024x768)      */
/* ------------------------------------------------------------------ */

// Free-canvas bias: the ConfigDock owns the right edge, so subjects are
// framed slightly left of centre. Narrow viewports pull the camera back.
const REF_ASPECT = 1366 / 768;
function aspectPull(aspect: number): number {
  return Math.max(1, Math.min(1.8, REF_ASPECT / aspect));
}
function pullBack(pos: THREE.Vector3, target: THREE.Vector3, s: number): THREE.Vector3 {
  return target.clone().add(pos.clone().sub(target).multiplyScalar(s));
}

/** Minimal escalator envelope derived from the frozen Q7 layout. */
interface EscFrame {
  L: number;
  H: number;
  Wo: number;
  botZ: number;
  topZ: number;
}
function escFrame(config: EscalatorConfig): EscFrame {
  const layout = computeEscalatorLayout(config);
  return {
    L: layout.trussLengthM,
    H: layout.topY,
    Wo: layout.outerWidthM,
    botZ: layout.bottomEdgeZ,
    topZ: layout.topEdgeZ,
  };
}

/**
 * ceiling-detail — steep up-look framing the FULL ceiling rectangle and all
 * four SC-503 square recessed LEDs inside y 76..560px, biased into the free
 * canvas left of the ConfigDock. FOV widens adaptively for deep plates so the
 * whole plate stays in band across every capacity.
 */
function ceilingDetail(dims: CabinDims, aspect: number): CamDest {
  const { W, D, H } = dims;
  const eyeY = 0.66;
  const h = H - eyeY;
  const tanVfit = (D / 2 + 0.12) / (h * 0.44);
  const fov = Math.max(86, Math.min(104, (2 * Math.atan(tanVfit) * 180) / Math.PI));
  const tanV = Math.tan((fov * Math.PI) / 360);
  const tanH = tanV * aspect;
  const px = Math.min(0.27 * h * tanH, W / 2 - 0.15);
  const pz = Math.max(-0.15 * h * tanV, -(D / 2 - 0.15));
  const pos = new THREE.Vector3(px, eyeY, pz);
  const target = new THREE.Vector3(px - 0.06, H + 1.0, pz - 0.22);
  return { pos, target, fov };
}

/** xray-full — tight 3/4 framing the whole fixed hoistway (contract §3-4). */
function xrayFull(): CamDest {
  const target = new THREE.Vector3(0.78, 1.3, 0);
  const dir = new THREE.Vector3(0.72, 0.34, 0.84).normalize();
  const pos = target.clone().add(dir.multiplyScalar(6.5));
  return { pos, target, fov: 50 };
}

/** esc-hero — elevated 3/4 framing the full escalator length + rise. */
function escHero(f: EscFrame, aspect: number): CamDest {
  const target = new THREE.Vector3(0.85, f.H * 0.47, 0);
  const dist = 1.2 * f.L + 0.62 * f.H + 1.3;
  const dir = new THREE.Vector3(0.78, 0.5, 0.85).normalize();
  let pos = target.clone().add(dir.multiplyScalar(dist));
  pos = pullBack(pos, target, aspectPull(aspect));
  return { pos, target, fov: 45 };
}

/** esc-truss — low, side-dominant 3/4 revealing the truss / internals. */
function escTruss(f: EscFrame, aspect: number): CamDest {
  const target = new THREE.Vector3(0.8, f.H * 0.4, 0);
  const dist = 1.35 * f.L + 0.7 * f.H + 1.3;
  const dir = new THREE.Vector3(0.95, 0.2, 0.55).normalize();
  let pos = target.clone().add(dir.multiplyScalar(dist));
  pos = pullBack(pos, target, aspectPull(aspect));
  return { pos, target, fov: 50 };
}

/** esc-comb — close-up of the lower comb / deck / balustrade entry (+Z). */
function escComb(f: EscFrame, aspect: number): CamDest {
  const target = new THREE.Vector3(0.12, 0.3, f.botZ - 0.55);
  let pos = new THREE.Vector3(0.95, 1.05, f.botZ + 1.9);
  pos = pullBack(pos, target, aspectPull(aspect));
  return { pos, target, fov: 45 };
}

function computePreset(
  preset: CameraPresetId,
  dims: CabinDims,
  config: CabinConfig,
  doorOpen: boolean,
  escConfig: EscalatorConfig,
  aspect: number,
): CamDest {
  const { D, H } = dims;
  switch (preset) {
    case 'interior-wide': {
      if (doorOpen) {
        // threshold view straight through the open entrance
        const z = Math.max(1.45, D / 2 + 0.55);
        return {
          pos: new THREE.Vector3(0, 1.28, z),
          target: new THREE.Vector3(0, 1.15, -0.55),
          fov: 60,
        };
      }
      const z = Math.max(0.2, D / 2 - 0.2);
      return {
        pos: new THREE.Vector3(0, 1.32, z),
        target: new THREE.Vector3(0, 1.22, -D / 2 + 0.1),
        fov: 70,
      };
    }
    case 'cop-closeup': {
      const cop = getCopPlacement(config, dims);
      // panel centre framing: full indicator + LCD + capacity + buttons/Braille
      const ty = 0.46 * H;
      const target = new THREE.Vector3(cop.x + cop.normal[0] * 0.03, ty, cop.z + cop.normal[2] * 0.03);
      const pos = target
        .clone()
        .add(new THREE.Vector3(cop.normal[0] * 1.08, 0.02, cop.normal[2] * 1.08));
      return { pos, target, fov: 57 };
    }
    case 'ceiling-detail':
      return ceilingDetail(dims, aspect);
    case 'door-lobby':
      return {
        pos: new THREE.Vector3(0, 1.22, 3.35),
        target: new THREE.Vector3(0, 1.15, 0.4),
        fov: 50,
      };
    case 'xray-full':
      return xrayFull();
    case 'esc-hero':
      return escHero(escFrame(escConfig), aspect);
    case 'esc-truss':
      return escTruss(escFrame(escConfig), aspect);
    case 'esc-comb':
      return escComb(escFrame(escConfig), aspect);
    case 'hero-34':
    default:
      // target biased toward free-canvas centre (ConfigDock owns the right third)
      return {
        pos: new THREE.Vector3(2.9, 1.95, 4.1),
        target: new THREE.Vector3(0.68, 1.12, -0.49),
        fov: 47,
      };
  }
}

/** Pass-2.5 focus targets: cinematic, deterministic framing for every subject. */
function computeFocus(
  focus: FocusTargetId,
  dims: CabinDims,
  config: CabinConfig,
  doorOpen: boolean,
  escConfig: EscalatorConfig,
  aspect: number,
): CamDest {
  const { W, D, H } = dims;
  switch (focus) {
    case 'hero':
      return computePreset('hero-34', dims, config, doorOpen, escConfig, aspect);
    case 'lobby':
      return computePreset('door-lobby', dims, config, doorOpen, escConfig, aspect);
    case 'walls':
      return computePreset('interior-wide', dims, config, doorOpen, escConfig, aspect);
    case 'ceiling':
      return ceilingDetail(dims, aspect);
    case 'floor': {
      const target = new THREE.Vector3(0, 0.02, -0.1);
      const px = Math.min(0.62, W * 0.34);
      const pz = Math.min(0.86, D * 0.42);
      const pos = new THREE.Vector3(px, 1.42, pz);
      return { pos, target, fov: 55 };
    }
    case 'cop':
      return computePreset('cop-closeup', dims, config, doorOpen, escConfig, aspect);
    case 'buttons': {
      const cop = getCopPlacement(config, dims);
      const ty = Math.max(0.85, 0.42 * H);
      const target = new THREE.Vector3(cop.x + cop.normal[0] * 0.03, ty, cop.z + cop.normal[2] * 0.03);
      const pos = target
        .clone()
        .add(new THREE.Vector3(cop.normal[0] * 0.62, 0.03, cop.normal[2] * 0.62));
      return { pos, target, fov: 40 };
    }
    case 'machine-top': {
      const target = new THREE.Vector3(0.1, 2.78, -0.05);
      const dir = new THREE.Vector3(0.62, 0.42, 0.78).normalize();
      const pos = target.clone().add(dir.multiplyScalar(5.4));
      return { pos, target, fov: 42 };
    }
    case 'handrail': {
      const placement = config.handrailPlacement;
      const hasSides = placement === 'sides' || placement === 'three-sides';
      if (hasSides) {
        const target = new THREE.Vector3(W / 2 - 0.06, 0.93, -0.15);
        const pos = new THREE.Vector3(-0.35, 1.25, 0.85);
        return { pos, target, fov: 52 };
      }
      const target = new THREE.Vector3(0, 0.93, -D / 2 + 0.06);
      const pos = new THREE.Vector3(0.55, 1.3, 1.0);
      return { pos, target, fov: 52 };
    }
    case 'xray':
      return xrayFull();
    case 'esc-hero':
      return escHero(escFrame(escConfig), aspect);
    case 'esc-truss':
      return escTruss(escFrame(escConfig), aspect);
    case 'esc-comb':
      return escComb(escFrame(escConfig), aspect);
    default:
      return computePreset('hero-34', dims, config, doorOpen, escConfig, aspect);
  }
}

/**
 * Cinematic camera operator. Uses drei/<CameraControls> for buttery user
 * orbit/dolly with cursor-anchored zoom, and glides via setLookAt(..., true)
 * whenever the store's Pass-2.5 focusNonce/focusTarget or legacy
 * cameraNonce/cameraPreset changes. User input instantly wins ownership:
 * we never keep a competing animation loop that could snap the camera back.
 */
export function CameraRig(): JSX.Element {
  const controlsRef = useRef<CameraControlsImpl>(null);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const invalidate = useThree((s) => s.invalidate);
  const size = useThree((s) => s.size);
  const focusTarget = useAppStore((s) => s.focusTarget);
  const focusNonce = useAppStore((s) => s.focusNonce);
  const cameraPreset = useAppStore((s) => s.cameraPreset);
  const cameraNonce = useAppStore((s) => s.cameraNonce);
  const dims = useCabinDims();
  const aspect = size.width / Math.max(1, size.height);

  // Keep the latest framing inputs in a ref so focus triggers read fresh
  // dimensions without re-running (and snapping) on resize/config tweaks.
  const liveRef = useRef({ dims, aspect });
  liveRef.current = { dims, aspect };

  const lastFocusNonce = useRef<number | null>(null);
  const lastCameraNonce = useRef<number | null>(null);

  // Demand-frameloop invalidation: CameraControls emits control/transition
  // events while moving, so we render only while the camera is in motion.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const onChange = (): void => {
      invalidate();
    };
    controls.addEventListener('control', onChange);
    controls.addEventListener('controlstart', onChange);
    controls.addEventListener('controlend', onChange);
    controls.addEventListener('transitionstart', onChange);
    controls.addEventListener('rest', onChange);
    return () => {
      controls.removeEventListener('control', onChange);
      controls.removeEventListener('controlstart', onChange);
      controls.removeEventListener('controlend', onChange);
      controls.removeEventListener('transitionstart', onChange);
      controls.removeEventListener('rest', onChange);
    };
  }, [invalidate]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const prevFocus = lastFocusNonce.current;
    const prevCam = lastCameraNonce.current;
    const focusChanged = prevFocus !== focusNonce;
    const camChanged = prevCam !== cameraNonce;
    lastFocusNonce.current = focusNonce;
    lastCameraNonce.current = cameraNonce;

    if (!focusChanged && !camChanged) return;

    let useFocus: boolean;
    if (focusChanged && focusNonce > 0) useFocus = true;
    else if (camChanged && cameraNonce > 0) useFocus = false;
    else useFocus = focusNonce > cameraNonce;

    const state = useAppStore.getState();
    const { dims: d, aspect: a } = liveRef.current;
    const dest = useFocus
      ? computeFocus(focusTarget, d, state.config, state.doorOpen, state.escalatorConfig, a)
      : computePreset(cameraPreset, d, state.config, state.doorOpen, state.escalatorConfig, a);

    const instant = sceneCommands.cameraInstant;
    sceneCommands.cameraInstant = false;

    camera.fov = dest.fov;
    camera.updateProjectionMatrix();

    void controls.setLookAt(
      dest.pos.x,
      dest.pos.y,
      dest.pos.z,
      dest.target.x,
      dest.target.y,
      dest.target.z,
      !instant,
    );
    if (instant) controls.update(0);
    invalidate();
    // Trigger keys only: resizing or user orbit must never re-apply framing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNonce, focusTarget, cameraNonce, cameraPreset]);

  // ceiling-detail looks steeply upward from below the target: relax the polar
  // bound for that framing only; every other target keeps executive bounds.
  const ceilingFraming = focusTarget === 'ceiling' || cameraPreset === 'ceiling-detail';
  const farFraming =
    focusTarget === 'xray' ||
    focusTarget.startsWith('esc-') ||
    cameraPreset === 'xray-full' ||
    cameraPreset.startsWith('esc-');
  const maxPolar = ceilingFraming ? Math.PI * 0.995 : Math.PI * 0.58;
  const maxDistance = farFraming ? 90 : 12;

  return (
    <CameraControls
      ref={controlsRef}
      makeDefault
      dollyToCursor
      smoothTime={0.42}
      draggingSmoothTime={0.16}
      dollySpeed={0.9}
      minDistance={0.25}
      maxDistance={maxDistance}
      minPolarAngle={0.03}
      maxPolarAngle={maxPolar}
      minAzimuthAngle={-Math.PI}
      maxAzimuthAngle={Math.PI}
    />
  );
}
