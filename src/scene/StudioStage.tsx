import { useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { useAppStore } from '../store/useAppStore';
import { useCabinDims } from './hooks';
import { getContactBlobTexture } from './materials/pbrLibrary';

/**
 * Integrated-GPU studio stage: procedural IBL softboxes, gallery floor disc,
 * baked contact shadow, theme-reactive background. No shadow maps, no post.
 */
export function StudioStage(): JSX.Element {
  const theme = useAppStore((s) => s.studioTheme);
  const scene = useThree((s) => s.scene);
  const { W, D } = useCabinDims();
  const dark = theme === 'boardroom-dark';
  const bg = dark ? '#0d1117' : '#eef1f5';

  useEffect(() => {
    scene.environmentIntensity = dark ? 0.85 : 1.0;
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

  const floorMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: dark ? '#141920' : '#eef1f5',
        roughness: 0.9,
        metalness: 0,
      }),
    [dark],
  );
  useEffect(() => () => floorMat.dispose(), [floorMat]);

  const discGeo = useMemo(() => {
    const g = new THREE.CircleGeometry(7.5, 56);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  useEffect(() => () => discGeo.dispose(), [discGeo]);

  const m = dark ? 0.55 : 1; // theme light multiplier

  return (
    <>
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, 9, 19]} />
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
        {/* overhead warm-neutral softbox */}
        <Lightformer
          form="rect"
          position={[0, 4.2, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[6, 4, 1]}
          intensity={2.3 * m}
          color="#fff4e6"
        />
        {/* left cool fill strip (horizon level) */}
        <Lightformer
          form="rect"
          position={[-4.5, 1.0, 0]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[5, 1.7, 1]}
          intensity={1.5 * m}
          color="#dfe8ff"
        />
        {/* right warm accent strip (horizon level) */}
        <Lightformer
          form="rect"
          position={[4.5, 0.9, 0.6]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[4.6, 1.5, 1]}
          intensity={1.8 * m}
          color="#ffe2c4"
        />
        {/* front reflection card */}
        <Lightformer
          form="rect"
          position={[0, 1.15, 4.6]}
          rotation={[0, Math.PI, 0]}
          scale={[6.5, 3.4, 1]}
          intensity={0.95 * m}
          color="#ffffff"
        />
        {/* rear reflection card for 360° orbit */}
        <Lightformer
          form="rect"
          position={[0, 1.3, -4.6]}
          rotation={[0, 0, 0]}
          scale={[6, 2.6, 1]}
          intensity={0.5 * m}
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
        scale={[W + 1.1, 1, D + 1.1]}
        dispose={null}
      />

      {/* gallery floor disc */}
      <mesh geometry={discGeo} material={floorMat} position={[0, -0.125, 0]} dispose={null} />
    </>
  );
}
