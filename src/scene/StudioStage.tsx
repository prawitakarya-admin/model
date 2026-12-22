import { Suspense, useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { computeEscalatorLengthMm, outerWidthForStepWidth } from '../data/catalog';
import { useAppStore } from '../store/useAppStore';
import type { HotspotId, UseCaseId } from '../types/sjec';
import { useCabinDims } from './hooks';
import { getContactBlobTexture } from './materials/pbrLibrary';
import { CameraRig } from './CameraRig';
import { PerformanceGuard } from './PerformanceGuard';
import { DebugBridge } from './DebugBridge';
import { UseCaseEnvironment } from './env/UseCaseEnvironment';
import { LobbyPortal } from './env/LobbyPortal';
import { ArchitecturalCrowd } from './crowd/ArchitecturalCrowd';
import { CabinAssembly } from './elevator/CabinAssembly';
import { DoorAssembly } from './elevator/DoorAssembly';
import { EscalatorRig } from './escalator/EscalatorRig';
import { ShaftXRayRig } from './xray/ShaftXRayRig';
import { SimController } from './sim/SimController';
import { HotspotMarkers } from './xray/HotspotMarkers';

interface StagePalette {
  lightBg: string;
  darkBg: string;
  envLight: string;
  envDark: string;
  key: string;
  rim: string;
  fill: string;
  warm: string;
  card: string;
  rear: string;
  ground: string;
  envIntensityLight: number;
  envIntensityDark: number;
}

/**
 * Architectural lighting moods tuned per use case + studio theme. All are
 * high-contrast softbox rigs (bright key / crisp rim / controlled warm fill)
 * without post-processing, shadow maps, or per-frame renders.
 */
const STAGE_PALETTES: Record<UseCaseId, StagePalette> = {
  office: {
    lightBg: '#eef1f5',
    darkBg: '#0d1117',
    envLight: '#565d68',
    envDark: '#0b0e13',
    key: '#fff4e6',
    rim: '#f4f7ff',
    fill: '#dfe8ff',
    warm: '#ffe2c4',
    card: '#ffffff',
    rear: '#cfd6df',
    ground: '#e8ecf2',
    envIntensityLight: 0.9,
    envIntensityDark: 0.86,
  },
  mall: {
    lightBg: '#f3eee7',
    darkBg: '#12100e',
    envLight: '#665c50',
    envDark: '#120e0b',
    key: '#fff0d6',
    rim: '#f7ead8',
    fill: '#e6ecf5',
    warm: '#ffc58a',
    card: '#fff8ee',
    rear: '#d8cabb',
    ground: '#efe7dc',
    envIntensityLight: 1.0,
    envIntensityDark: 0.92,
  },
  hospital: {
    lightBg: '#edf5f6',
    darkBg: '#0b1114',
    envLight: '#58666b',
    envDark: '#091013',
    key: '#f8ffff',
    rim: '#e2fbff',
    fill: '#d6f3f5',
    warm: '#eaf7ff',
    card: '#ffffff',
    rear: '#c9dadd',
    ground: '#e6f0f2',
    envIntensityLight: 1.02,
    envIntensityDark: 0.9,
  },
  hotel: {
    lightBg: '#f4ede4',
    darkBg: '#100c0a',
    envLight: '#61564c',
    envDark: '#110c09',
    key: '#ffe7c4',
    rim: '#f7e4cc',
    fill: '#e8e0d6',
    warm: '#ffb874',
    card: '#fff4e2',
    rear: '#d4c2ad',
    ground: '#eee5d9',
    envIntensityLight: 0.96,
    envIntensityDark: 0.92,
  },
  studio: {
    lightBg: '#eef1f5',
    darkBg: '#0d1117',
    envLight: '#565d68',
    envDark: '#0b0e13',
    key: '#fff4e6',
    rim: '#f4f7ff',
    fill: '#dfe8ff',
    warm: '#ffe2c4',
    card: '#ffffff',
    rear: '#cfd6df',
    ground: '#e8ecf2',
    envIntensityLight: 0.9,
    envIntensityDark: 0.86,
  },
};

/**
 * Integrated-GPU studio stage: procedural IBL softboxes, gallery floor disc,
 * baked contact shadow, theme/use-case reactive background. No shadow maps,
 * no post. Also mounts the full Pass-2.5 scene graph in the frozen order.
 */
export function StudioStage(): JSX.Element {
  const theme = useAppStore((s) => s.studioTheme);
  const useCase = useAppStore((s) => s.useCase);
  const productMode = useAppStore((s) => s.productMode);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const simMode = useAppStore((s) => s.simMode);
  const mechMotion = useAppStore((s) => s.mechMotion);
  const guidedStep = useAppStore((s) => s.guidedStep);
  const escalatorConfig = useAppStore((s) => s.escalatorConfig);
  const activeHotspot = useAppStore((s) => s.activeHotspot);
  const selectHotspot = useAppStore((s) => s.selectHotspot);
  const scene = useThree((s) => s.scene);
  const { W, D } = useCabinDims();
  const dark = theme === 'boardroom-dark';
  const palette = STAGE_PALETTES[useCase] ?? STAGE_PALETTES.studio;
  const bg = dark ? palette.darkBg : palette.lightBg;
  const isEsc = productMode === 'escalator';

  const escLm = computeEscalatorLengthMm(escalatorConfig.modelId, escalatorConfig.riseMm) / 1000;
  const escWo = outerWidthForStepWidth(escalatorConfig.stepWidthMm) / 1000;
  const floorRadius = isEsc ? Math.max(9, escLm * 0.62 + 3) : 7.5;

  useEffect(() => {
    scene.environmentIntensity = dark ? palette.envIntensityDark : palette.envIntensityLight;
  }, [palette, dark, scene]);

  const blobGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  useEffect(() => () => blobGeo.dispose(), [blobGeo]);
  const blobMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: getContactBlobTexture(),
        color: '#05070a',
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    [],
  );
  useEffect(() => () => blobMat.dispose(), [blobMat]);

  // Matte gallery plinth with a faint softbox sheen (reflection rolloff).
  const floorMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: dark ? '#141920' : palette.lightBg,
        roughness: 0.82,
        metalness: 0.02,
        envMapIntensity: 0.4,
      }),
    [dark, palette.lightBg],
  );
  useEffect(() => () => floorMat.dispose(), [floorMat]);

  const discGeo = useMemo(() => {
    const g = new THREE.CircleGeometry(floorRadius, 64);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [floorRadius]);
  useEffect(() => () => discGeo.dispose(), [discGeo]);

  const m = dark ? 0.62 : 1; // theme light multiplier

  return (
    <>
      <color attach="background" args={[bg]} />
      {/* elevator: tight gallery falloff · escalator: push fog past the truss */}
      <fog attach="fog" args={isEsc ? [bg, 40, 220] : [bg, 9, 19]} />
      <hemisphereLight
        args={[
          dark ? '#39424f' : '#ffffff',
          dark ? '#05070a' : '#b8bec8',
          dark ? 0.2 : 0.45,
        ]}
      />
      {/* rim + fill so exterior cladding separates from the backdrop in both themes */}
      <directionalLight
        position={[-3.2, 2.4, -3.6]}
        intensity={dark ? 2.2 : 0.9}
        color={dark ? palette.warm : palette.rim}
      />
      <directionalLight position={[2.8, 1.6, 3.2]} intensity={dark ? 0.35 : 0.5} color={palette.card} />

      {/* Procedural studio IBL — baked once per useCase/theme, zero per-frame cost.
          Remounting on mood change re-bakes the 256px cubemap once, never per frame. */}
      <Environment key={`${useCase}-${theme}`} resolution={256} frames={1}>
        {/* room-level base radiance so stainless never reflects pure void */}
        <color attach="background" args={[dark ? palette.envDark : palette.envLight]} />
        {/* overhead warm-neutral softbox (key) — softened to avoid clipping */}
        <Lightformer
          form="rect"
          position={[0, 4.3, 0.2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[6, 4, 1]}
          intensity={1.5 * m}
          color={palette.key}
        />
        {/* slim cool top-back strip: crisp architectural bevel / edge highlight */}
        <Lightformer
          form="rect"
          position={[0, 3.6, -3.2]}
          rotation={[Math.PI / 2.6, 0, 0]}
          scale={[5, 0.7, 1]}
          intensity={0.95 * m}
          color={palette.rim}
        />
        {/* left cool fill strip (horizon level) */}
        <Lightformer
          form="rect"
          position={[-4.5, 1.0, 0]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[5, 1.7, 1]}
          intensity={1.05 * m}
          color={palette.fill}
        />
        {/* right warm accent strip (horizon level) — trimmed to tame hotspots */}
        <Lightformer
          form="rect"
          position={[4.5, 0.9, 0.6]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[4.6, 1.5, 1]}
          intensity={1.15 * m}
          color={palette.warm}
        />
        {/* front reflection card */}
        <Lightformer
          form="rect"
          position={[0, 1.15, 4.6]}
          rotation={[0, Math.PI, 0]}
          scale={[6.5, 3.4, 1]}
          intensity={0.78 * m}
          color={palette.card}
        />
        {/* rear reflection card for 360° orbit */}
        <Lightformer
          form="rect"
          position={[0, 1.3, -4.6]}
          rotation={[0, 0, 0]}
          scale={[6, 2.6, 1]}
          intensity={0.42 * m}
          color={palette.rear}
        />
        {/* ground bounce (kept low: down-facing diffusers integrate it fully) */}
        <Lightformer
          form="rect"
          position={[0, -2.6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[9, 9, 1]}
          intensity={0.22 * m}
          color={dark ? '#1a2028' : palette.ground}
        />
      </Environment>

      {/* Baked soft contact shadow (zero RT cost; replaces drei ContactShadows
          to hold the textures <= 24 invariant across capacity/theme churn). */}
      <mesh
        geometry={blobGeo}
        material={blobMat}
        position={[0, -0.121, 0]}
        scale={isEsc ? [escWo + 1.6, 1, escLm + 1.6] : [W + 1.1, 1, D + 1.1]}
        dispose={null}
      />

      {/* gallery floor disc */}
      <mesh geometry={discGeo} material={floorMat} position={[0, -0.125, 0]} dispose={null} />

      {/* Pass-2.5 scene rigs — frozen mounting order (Contract §6). */}
      <Suspense fallback={null}>
        <CameraRig />
        <PerformanceGuard />
        <DebugBridge />
        <UseCaseEnvironment />
        {productMode === 'elevator' ? (
          <>
            <LobbyPortal />
            <CabinAssembly xrayOpacity={xrayMode ? 0.35 : 1} emergencyPower={simMode !== 'idle'} />
            <DoorAssembly xrayOpacity={xrayMode ? 0.35 : 1} />
            <ShaftXRayRig visible={xrayMode || mechMotion || guidedStep === 'machine'} />
          </>
        ) : (
          <EscalatorRig config={escalatorConfig} xrayMode={xrayMode} />
        )}
        <ArchitecturalCrowd />
        {/* Legacy Pass-2 simulation + hotspot systems remain wired. */}
        <SimController />
        <HotspotMarkers
          productMode={productMode}
          visible={xrayMode}
          activeHotspot={activeHotspot}
          onSelect={(id: HotspotId) => selectHotspot(id)}
        />
      </Suspense>
    </>
  );
}
