import { useEffect, useMemo, useRef } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useAppStore } from '../store/useAppStore';
import type { CabinConfig, CameraPresetId, EscalatorConfig } from '../types/sjec';
import { sceneCommands } from './commands';
import { easeInOutCubic, useCabinDims } from './hooks';
import type { CabinDims } from './hooks';
import { getCopPlacement } from './placement';
import { computeEscalatorLayout } from './escalator/escalatorMath';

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

/** Minimal escalator envelope derived from the frozen Q4 layout. */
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
 * whole plate stays in band across every capacity. Camera sits low in the
 * right-rear of the cabin; the slight rear tilt keeps the polar angle stable.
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

/** xray-full — tight 3/4 framing the whole fixed hoistway (contract §4). */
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

interface CamAnim {
  t: number;
  dur: number;
  fromP: THREE.Vector3;
  toP: THREE.Vector3;
  fromT: THREE.Vector3;
  toT: THREE.Vector3;
  fromF: number;
  toF: number;
}

export function CameraRig(): JSX.Element {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const invalidate = useThree((s) => s.invalidate);
  const size = useThree((s) => s.size);
  const preset = useAppStore((s) => s.cameraPreset);
  const nonce = useAppStore((s) => s.cameraNonce);
  const doorOpen = useAppStore((s) => s.doorOpen);
  const copCode = useAppStore((s) => s.config.cop);
  const productMode = useAppStore((s) => s.productMode);
  const escalatorConfig = useAppStore((s) => s.escalatorConfig);
  const dims = useCabinDims();
  const anim = useRef<CamAnim | null>(null);
  const aspect = size.width / Math.max(1, size.height);

  const dest = useMemo(
    () => computePreset(preset, dims, useAppStore.getState().config, doorOpen, escalatorConfig, aspect),
    [preset, dims, copCode, doorOpen, escalatorConfig, aspect, productMode],
  );

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const instant = sceneCommands.cameraInstant;
    sceneCommands.cameraInstant = false;
    if (instant) {
      anim.current = null;
      // clear leftover damping inertia so the snap lands exactly on the preset
      controls.enableDamping = false;
      controls.update();
      camera.position.copy(dest.pos);
      controls.target.copy(dest.target);
      camera.fov = dest.fov;
      camera.updateProjectionMatrix();
      controls.update();
      controls.enableDamping = true;
      invalidate();
      return;
    }
    controls.enableDamping = false;
    anim.current = {
      t: 0,
      dur: 1.15,
      fromP: camera.position.clone(),
      toP: dest.pos.clone(),
      fromT: controls.target.clone(),
      toT: dest.target.clone(),
      fromF: camera.fov,
      toF: dest.fov,
    };
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dest, nonce]);

  useFrame((_, delta) => {
    const a = anim.current;
    const controls = controlsRef.current;
    if (!a || !controls) return;
    a.t = Math.min(1, a.t + delta / a.dur);
    const e = easeInOutCubic(a.t);
    camera.position.lerpVectors(a.fromP, a.toP, e);
    controls.target.lerpVectors(a.fromT, a.toT, e);
    camera.fov = a.fromF + (a.toF - a.fromF) * e;
    camera.updateProjectionMatrix();
    controls.update();
    invalidate();
    if (a.t >= 1) {
      anim.current = null;
      controls.enableDamping = true;
    }
  });

  // ceiling-detail looks steeply upward from below the target: relax the polar
  // bound for that preset only; every other preset keeps the executive bounds.
  const maxPolar = preset === 'ceiling-detail' ? Math.PI * 0.995 : Math.PI * 0.52;
  // escalator / xray presets frame large subjects from far outside the cabin.
  const farPreset = preset === 'xray-full' || preset === 'esc-hero' || preset === 'esc-truss' || preset === 'esc-comb';
  const maxDistance = farPreset ? 90 : 6.2;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={0.65}
      maxDistance={maxDistance}
      maxPolarAngle={maxPolar}
      enablePan={false}
      onChange={() => invalidate()}
    />
  );
}
