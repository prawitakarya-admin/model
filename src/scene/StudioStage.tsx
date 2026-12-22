import { Suspense, useEffect } from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../store/useAppStore';
import { CameraRig } from './CameraRig';
import { PerformanceGuard } from './PerformanceGuard';
import { DebugBridge } from './DebugBridge';
import { EnclosedEnvironment } from './env/EnclosedEnvironment';
import { LobbyPortal } from './env/LobbyPortal';
import { CabinAssembly } from './elevator/CabinAssembly';
import { DoorAssembly } from './elevator/DoorAssembly';
import { ShaftXRayRig } from './xray/ShaftXRayRig';
import { EscalatorRig } from './escalator/EscalatorRig';
import { SimController } from './sim/SimController';
import { RiggedPeople } from './crowd/RiggedPeople';

type AppState = ReturnType<typeof useAppStore.getState>;

// Store fields that can change what the 3D stage draws. Pure UI/camera fields
// (overlay, experience mode, camera presets/nonce, focus) are excluded: camera
// motion invalidates through CameraRig, UI-only changes need no GPU frame.
const RENDER_KEYS: (keyof AppState)[] = [
  'locale', 'studioTheme', 'doorOpen', 'config',
  'productCategory', 'productMode', 'activeModel', 'xrayMode',
  'simMode', 'simPhase', 'activeHotspot',
  'escalatorConfig', 'conveyorConfig',
  'useCase', 'guidedStep', 'crowdEnabled', 'mechMotion', 'pressedFloor', 'peopleAvailable',
];

// Subset that changes shadow-casting geometry/materials or lighting. Animation-only
// state (simPhase, doorOpen mid-glide) and camera moves never dirty the shadow map;
// doorOpen is refreshed once after its animation settles (see subscription below).
const SHADOW_KEYS: (keyof AppState)[] = [
  'studioTheme', 'config',
  'productCategory', 'productMode', 'activeModel', 'xrayMode', 'simMode',
  'escalatorConfig', 'conveyorConfig',
  'useCase', 'guidedStep', 'crowdEnabled', 'mechMotion', 'pressedFloor', 'peopleAvailable',
];

function anyChanged(next: AppState, prev: AppState, keys: (keyof AppState)[]): boolean {
  for (const k of keys) {
    if (next[k] !== prev[k]) return true;
  }
  return false;
}

export function StudioStage() {
  const productMode = useAppStore((s) => s.productMode);
  const productCategory = useAppStore((s) => s.productCategory);
  const escalatorConfig = useAppStore((s) => s.escalatorConfig);
  const conveyorConfig = useAppStore((s) => s.conveyorConfig);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const mechMotion = useAppStore((s) => s.mechMotion);
  const guidedStep = useAppStore((s) => s.guidedStep);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);

  // Prime the static shadow map once on mount, then refresh only on major changes.
  // Trailing refreshes catch Suspense'd GLB assets that arrive after the first frame.
  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
    invalidate();
    const t1 = window.setTimeout(() => {
      gl.shadowMap.needsUpdate = true;
      invalidate();
    }, 900);
    const t2 = window.setTimeout(() => {
      gl.shadowMap.needsUpdate = true;
      invalidate();
    }, 2600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl, invalidate]);

  useEffect(() => {
    let doorTimer = 0;
    const unsub = useAppStore.subscribe((next, prev) => {
      if (anyChanged(next, prev, RENDER_KEYS)) invalidate();
      if (anyChanged(next, prev, SHADOW_KEYS)) gl.shadowMap.needsUpdate = true;
      if (next.doorOpen !== prev.doorOpen) {
        // Doors animate; refresh shadows once the motion has settled, not per frame.
        window.clearTimeout(doorTimer);
        doorTimer = window.setTimeout(() => {
          gl.shadowMap.needsUpdate = true;
          invalidate();
        }, 950);
      }
    });
    return () => {
      unsub();
      window.clearTimeout(doorTimer);
    };
  }, [gl, invalidate]);

  const config = productCategory === 'conveyor' ? conveyorConfig : escalatorConfig;

  return (
    <>
      <color attach="background" args={['#e8e5de']} />
      <fog attach="fog" args={['#e8e5de', 26, 58]} />

      <ambientLight intensity={0.34} />
      <hemisphereLight args={['#fff8ef', '#6d675f', 0.55]} />
      <directionalLight
        position={[6.5, 9.5, 8]}
        intensity={2.4}
        color="#fff6ea"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={14}
        shadow-camera-bottom={-10}
        shadow-camera-near={0.5}
        shadow-camera-far={40}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-7, 5, -6]} intensity={0.65} color="#c9dcf0" />
      <pointLight position={[0, 3.6, 0.2]} intensity={2.2} distance={7} decay={2} color="#ffe9c8" />

      <Environment resolution={256} frames={1} environmentIntensity={0.9}>
        <Lightformer form="rect" intensity={4.2} color="#fff8ef" scale={[8, 3, 1]} position={[0, 6, 4]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={3.4} color="#ffffff" scale={[10, 1.2, 1]} position={[0, 4.4, -6]} rotation={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.8} color="#ffe3bc" scale={[1.0, 7, 1]} position={[-7, 3, 1]} rotation={[0, Math.PI / 2, 0]} />
        <Lightformer form="rect" intensity={2.5} color="#dfeaff" scale={[1.0, 7, 1]} position={[7, 3, 1]} rotation={[0, -Math.PI / 2, 0]} />
        <Lightformer form="ring" intensity={2.0} color="#ffffff" scale={2.4} position={[0, 7.5, -1]} rotation={[Math.PI / 2, 0, 0]} />
      </Environment>

      <CameraRig />
      <PerformanceGuard />
      <DebugBridge />

      <Suspense fallback={null}>
        <EnclosedEnvironment />
        <RiggedPeople />

        {productMode === 'elevator' ? (
          <>
            <LobbyPortal />
            <CabinAssembly xrayOpacity={xrayMode ? 0.35 : 1} />
            <DoorAssembly xrayOpacity={xrayMode ? 0.35 : 1} />
            <ShaftXRayRig visible={xrayMode || mechMotion || guidedStep === 'tech'} />
            <SimController />
          </>
        ) : (
          <>
            <EscalatorRig config={config} xrayMode={xrayMode} />
            <SimController />
          </>
        )}
      </Suspense>
    </>
  );
}

export const STUDIO_WORLD = {
  elevator: new THREE.Box3(new THREE.Vector3(-5.8, 0.12, -4.8), new THREE.Vector3(5.8, 4.25, 8.8)),
  escalator: new THREE.Box3(new THREE.Vector3(-11.6, 0.12, -15.6), new THREE.Vector3(11.6, 11.6, 15.6)),
};
