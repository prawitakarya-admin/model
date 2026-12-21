import { useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { computeEscalatorLengthMm, outerWidthForStepWidth } from '../data/catalog';
import { useAppStore } from '../store/useAppStore';
import { useCabinDims } from './hooks';
import { getContactBlobTexture } from './materials/pbrLibrary';

/**
 * Integrated-GPU studio stage: procedural IBL softboxes, gallery floor disc,
 * baked contact shadow, theme-reactive background. No shadow maps, no post.
 *
 * A-Tier LookDev: calm executive key/rim balance (no blown highlights), a slim
 * cool top-back strip for architectural bevel separation, and a matte gallery
 * plinth with a faint softbox sheen that rolls off toward the backdrop. The
 * stage re-sizes its plinth / contact pool / fog for escalator mode so the long
 * truss sits on a believable floor instead of the elevator-sized disc.
 */
export function StudioStage(): JSX.Element {
  const theme = useAppStore((s) => s.studioTheme);
  const productMode = useAppStore((s) => s.productMode);
  const escalatorConfig = useAppStore((s) => s.escalatorConfig);
  const scene = useThree((s) => s.scene);
  const { W, D } = useCabinDims();
  const dark = theme === 'boardroom-dark';
  const bg = dark ? '#0d1117' : '#eef1f5';
  const isEsc = productMode === 'escalator';

  const escLm = computeEscalatorLengthMm(escalatorConfig.modelId, escalatorConfig.riseMm) / 1000;
  const escWo = outerWidthForStepWidth(escalatorConfig.stepWidthMm) / 1000;
  const floorRadius = isEsc ? Math.max(9, escLm * 0.62 + 3) : 7.5;

  useEffect(() => {
    scene.environmentIntensity = dark ? 0.85 : 0.9;
  }, [dark, scene]);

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
        color: dark ? '#141920' : '#eef1f5',
        roughness: 0.82,
        metalness: 0.02,
        envMapIntensity: 0.4,
      }),
    [dark],
  );
  useEffect(() => () => floorMat.dispose(), [floorMat]);

  const discGeo = useMemo(() => {
    const g = new THREE.CircleGeometry(floorRadius, 64);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [floorRadius]);
  useEffect(() => () => discGeo.dispose(), [discGeo]);

  const m = dark ? 0.55 : 1; // theme light multiplier

  return (
    <>
      <color attach="background" args={[bg]} />
      {/* elevator: tight gallery falloff · escalator: push fog past the truss */}
      <fog attach="fog" args={isEsc ? [bg, 40, 220] : [bg, 9, 19]} />
      <hemisphereLight args={[dark ? '#39424f' : '#ffffff', dark ? '#05070a' : '#b8bec8', dark ? 0.2 : 0.45]} />
      {/* rim + fill so exterior cladding separates from the backdrop in both themes */}
      <directionalLight
        position={[-3.2, 2.4, -3.6]}
        intensity={dark ? 2.2 : 0.85}
        color={dark ? '#ffcf9a' : '#e8f0ff'}
      />
      <directionalLight position={[2.8, 1.6, 3.2]} intensity={dark ? 0.35 : 0.5} color="#ffffff" />

      {/* Procedural studio IBL — baked once, zero per-frame cost. Theme mood is
          carried by environmentIntensity + background + rim light (no re-bake,
          so no render-target churn across theme toggles). */}
      <Environment frames={1} resolution={256}>
        {/* room-level base radiance so stainless never reflects pure void */}
        <color attach="background" args={[dark ? '#0b0e13' : '#565d68']} />
        {/* overhead warm-neutral softbox (key) — softened to avoid clipping */}
        <Lightformer
          form="rect"
          position={[0, 4.3, 0.2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[6, 4, 1]}
          intensity={1.4 * m}
          color="#fff4e6"
        />
        {/* slim cool top-back strip: crisp architectural bevel / edge highlight */}
        <Lightformer
          form="rect"
          position={[0, 3.6, -3.2]}
          rotation={[Math.PI / 2.6, 0, 0]}
          scale={[5, 0.7, 1]}
          intensity={0.82 * m}
          color="#f4f7ff"
        />
        {/* left cool fill strip (horizon level) */}
        <Lightformer
          form="rect"
          position={[-4.5, 1.0, 0]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[5, 1.7, 1]}
          intensity={0.98 * m}
          color="#dfe8ff"
        />
        {/* right warm accent strip (horizon level) — trimmed to tame hotspots */}
        <Lightformer
          form="rect"
          position={[4.5, 0.9, 0.6]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[4.6, 1.5, 1]}
          intensity={1.0 * m}
          color="#ffe2c4"
        />
        {/* front reflection card */}
        <Lightformer
          form="rect"
          position={[0, 1.15, 4.6]}
          rotation={[0, Math.PI, 0]}
          scale={[6.5, 3.4, 1]}
          intensity={0.72 * m}
          color="#ffffff"
        />
        {/* rear reflection card for 360° orbit */}
        <Lightformer
          form="rect"
          position={[0, 1.3, -4.6]}
          rotation={[0, 0, 0]}
          scale={[6, 2.6, 1]}
          intensity={0.42 * m}
          color="#cfd6df"
        />
        {/* ground bounce (kept low: down-facing diffusers integrate it fully) */}
        <Lightformer
          form="rect"
          position={[0, -2.6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[9, 9, 1]}
          intensity={0.2 * m}
          color={dark ? '#1a2028' : '#e8ecf2'}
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
    </>
  );
}
