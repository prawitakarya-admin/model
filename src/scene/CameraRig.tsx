import { useEffect, useMemo, useRef } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useAppStore } from '../store/useAppStore';
import type { CabinConfig, CameraPresetId } from '../types/sjec';
import { sceneCommands } from './commands';
import { easeInOutCubic, useCabinDims } from './hooks';
import type { CabinDims } from './hooks';
import { getCopPlacement } from './placement';

interface CamDest {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

function computePreset(preset: CameraPresetId, dims: CabinDims, config: CabinConfig, doorOpen: boolean): CamDest {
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
    case 'ceiling-detail': {
      // cabin centre, steep up-look: all 4 fixture corners inside y 76..560,
      // biased into the free canvas left of the ConfigDock
      return {
        pos: new THREE.Vector3(0, 0.94, 0),
        target: new THREE.Vector3(0.45, H + 1.19, -1.0),
        fov: 90,
      };
    }
    case 'door-lobby':
      return {
        pos: new THREE.Vector3(0, 1.22, 3.35),
        target: new THREE.Vector3(0, 1.15, 0.4),
        fov: 50,
      };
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
  const preset = useAppStore((s) => s.cameraPreset);
  const nonce = useAppStore((s) => s.cameraNonce);
  const doorOpen = useAppStore((s) => s.doorOpen);
  const copCode = useAppStore((s) => s.config.cop);
  const dims = useCabinDims();
  const anim = useRef<CamAnim | null>(null);

  const dest = useMemo(
    () => computePreset(preset, dims, useAppStore.getState().config, doorOpen),
    [preset, dims, copCode, doorOpen],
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
  const maxPolar = preset === 'ceiling-detail' ? Math.PI * 0.97 : Math.PI * 0.52;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={0.65}
      maxDistance={6.2}
      maxPolarAngle={maxPolar}
      enablePan={false}
      onChange={() => invalidate()}
    />
  );
}
