import { useEffect, useMemo, useRef } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useAppStore } from '../../store/useAppStore';
import { mergeParts, plainBoxGeo, translate } from '../geometry';
import { useCabinDims } from '../hooks';

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const smooth = (t: number): number => t * t * (3 - 2 * t);
const window01 = (p: number, a: number, b: number, c: number, d: number): number =>
  smooth(clamp01((p - a) / (b - a))) * (1 - smooth(clamp01((p - c) / (d - c))));

/** Seismic-sensor anchor (catalog.hotspots, fixed hoistway frame). */
const SENSOR: [number, number, number] = [-1.2, 1.62, -0.78];

function additive(color: string): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    toneMapped: false,
  });
}

/**
 * Seismic early-trigger sequence, 8 s timeline:
 *  0.00–0.25  P-wave trigger: crimson/amber additive pulse ring expanding
 *             from the sensor anchor + micro-tremor on a small set of shaft
 *             rail accent lines (never the whole cabin).
 *  0.25–0.65  controlled stop & park at nearest landing: doors open
 *             (DoorAssembly), green threshold/arrow egress indicator,
 *             counterweight lock-bar highlight engages.
 *  0.65–1.00  S-wave: 3 thin additive rings crossing the pit around the car
 *             footprint while the counterweight stays locked (static bars).
 *
 * Plain additive materials, no textures, no postprocessing. 5 draw calls
 * (pRing, tremor, egress, instanced S-wave rings, lock).
 */
export function SeismicSequence(): JSX.Element | null {
  const simMode = useAppStore((s) => s.simMode);
  const active = simMode === 'seismic';
  const { D } = useCabinDims();

  const mats = useMemo(() => {
    if (!active) return null;
    return {
      pRing: additive('#ff5a4a'), // crimson → amber trigger pulse
      tremor: additive('#dfe9f5'), // cool-white rail accents
      egress: additive('#3fbf7f'),
      sWave: additive('#ffc46b'), // amber S-wave rings
      lock: additive('#ffb454'),
    };
  }, [active]);
  useEffect(
    () => () => {
      if (mats) Object.values(mats).forEach((m) => m.dispose());
    },
    [mats],
  );

  const geos = useMemo(() => {
    if (!active) return null;

    const pRing = new THREE.RingGeometry(0.94, 1.0, 48);

    // Four thin rail accent lines near the hoistway walls (merged, 1 call).
    const rails: THREE.BufferGeometry[] = [];
    for (const x of [-1.28, 1.28]) {
      for (const z of [-0.45, 0.45]) {
        rails.push(translate(new THREE.PlaneGeometry(0.016, 2.5), x, 1.3, z));
      }
    }
    const tremor = mergeParts(rails);
    tremor.clearGroups(); // one material, one group → exactly 1 draw call

    // Egress indicator: sill threshold plane + two outward chevrons (merged).
    const egressParts: THREE.BufferGeometry[] = [];
    const sill = new THREE.PlaneGeometry(1.2, 0.46);
    sill.rotateX(-Math.PI / 2);
    sill.translate(0, 0.012, D / 2 + 0.3);
    egressParts.push(sill);
    for (const x of [-0.28, 0.28]) {
      const arrow = new THREE.CircleGeometry(0.07, 3);
      arrow.rotateZ(-Math.PI / 2); // point −Y …
      arrow.rotateX(-Math.PI / 2); // … which maps to +Z (out of the doors)
      arrow.translate(x, 0.014, D / 2 + 0.32);
      egressParts.push(arrow);
    }
    const egress = mergeParts(egressParts);
    egress.clearGroups();

    const sWave = new THREE.RingGeometry(0.97, 1.0, 64);

    // Static reinforced-guide lock bars around the counterweight (z ≈ −0.92).
    const lockParts: THREE.BufferGeometry[] = [];
    lockParts.push(translate(plainBoxGeo(0.5, 0.018, 0.018), 0, 1.45, -0.92));
    lockParts.push(translate(plainBoxGeo(0.5, 0.018, 0.018), 0, 0.95, -0.92));
    lockParts.push(translate(plainBoxGeo(0.018, 0.52, 0.018), -0.241, 1.2, -0.92));
    lockParts.push(translate(plainBoxGeo(0.018, 0.52, 0.018), 0.241, 1.2, -0.92));
    const lock = mergeParts(lockParts);
    lock.clearGroups();

    return { pRing, tremor, egress, sWave, lock };
  }, [active, D]);
  useEffect(
    () => () => {
      if (geos) Object.values(geos).forEach((g) => g.dispose());
    },
    [geos],
  );

  const pRingRef = useRef<THREE.Mesh>(null);
  const tremorRef = useRef<THREE.Mesh>(null);
  // The 3 S-wave rings share one InstancedMesh → 1 draw call.
  const sWaveRef = useRef<THREE.InstancedMesh>(null);
  const sDummy = useMemo(() => new THREE.Object3D(), []);

  // SimController owns invalidation; this writes phase-derived values only.
  useFrame(() => {
    if (!active || !mats) return;
    const p = useAppStore.getState().simPhase;

    // P-wave trigger pulse: fast expand + sin attack/decay over 0.00–0.25.
    const tP = clamp01(p / 0.25);
    if (pRingRef.current) {
      const s = 0.08 + 1.05 * tP;
      pRingRef.current.scale.set(s, s, 1);
    }
    if (p < 0.25) {
      mats.pRing.opacity = 0.8 * Math.sin(Math.PI * tP);
    } else {
      // P-wave pulse settles into a faint armed-sensor ring around the anchor.
      mats.pRing.opacity = 0.5 * (1 - 0.62 * smooth(clamp01((p - 0.3) / 0.55)));
    }

    // Micro-tremor: thin rail accent lines stay gently lit through the whole
    // sequence (diagnostic rails), decaying only slightly at the end.
    const tremorW = smooth(clamp01(p / 0.03)) * (1 - 0.35 * smooth(clamp01((p - 0.86) / 0.14)));
    mats.tremor.opacity = 0.5 * tremorW;
    if (tremorRef.current) {
      tremorRef.current.position.x =
        p < 0.25 ? 0.006 * (1 - tP) * Math.sin(p * 420) : 0;
    }

    // Park & egress: doors open at phase > 0.25 (DoorAssembly); indicator
    // ramps in just after the park and holds through the S-wave.
    mats.egress.opacity = 0.5 * smooth(clamp01((p - 0.27) / 0.1));

    // Counterweight lock bars engage at the park, brighten when the S-wave
    // arrives; geometry is static (locked in reinforced brackets).
    mats.lock.opacity =
      0.5 * smooth(clamp01((p - 0.25) / 0.1)) +
      0.18 * smooth(clamp01((p - 0.65) / 0.1));

    // S-wave lateral rings crossing the pit: continuous staggered pulses from
    // 0.65 through the end of the timeline (looping so late frames stay
    // legible). One instanced draw call; inactive instances collapse.
    let sOpacity = 0;
    const inst = sWaveRef.current;
    for (let i = 0; i < 3; i++) {
      const start = 0.65 + i * 0.1;
      sDummy.position.set(0, -0.9, 0);
      if (p < start) {
        sDummy.rotation.set(0, 0, 0);
        sDummy.scale.set(0, 0, 0); // degenerate → invisible
      } else {
        const raw = (p - start) / 0.26;
        const t = raw >= 1 ? raw % 1 : raw;
        const eased = t * (2 - t);
        const r = 0.25 + 1.15 * eased;
        sDummy.rotation.set(-Math.PI / 2, 0, 0);
        sDummy.scale.set(1.3 * r, 1.1 * r, 1);
        sOpacity = Math.max(sOpacity, 0.55 * Math.sin(Math.PI * Math.min(0.98, Math.max(0.03, t))));
      }
      sDummy.updateMatrix();
      inst?.setMatrixAt(i, sDummy.matrix);
    }
    if (inst) inst.instanceMatrix.needsUpdate = true;
    mats.sWave.opacity = Math.max(sOpacity, p >= 0.78 ? 0.42 : 0);
  });

  if (!active || !mats || !geos) return null;

  return (
    <group>
      <mesh ref={pRingRef} geometry={geos.pRing} material={mats.pRing} position={SENSOR} dispose={null} />
      <mesh ref={tremorRef} geometry={geos.tremor} material={mats.tremor} dispose={null} />
      <mesh geometry={geos.egress} material={mats.egress} dispose={null} />
      <instancedMesh
        ref={sWaveRef}
        args={[geos.sWave, mats.sWave, 3]}
        frustumCulled={false}
        dispose={null}
      />
      <mesh geometry={geos.lock} material={mats.lock} dispose={null} />
    </group>
  );
}
