import { useEffect, useMemo, useRef } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useAppStore } from '../../store/useAppStore';
import { mergeParts, translate } from '../geometry';
import { useCabinDims } from '../hooks';

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const smooth = (t: number): number => t * t * (3 - 2 * t);
/** Smooth fade-in over [a,b], hold, fade-out over [c,d]. */
const window01 = (p: number, a: number, b: number, c: number, d: number): number =>
  smooth(clamp01((p - a) / (b - a))) * (1 - smooth(clamp01((p - c) / (d - c))));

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
 * ARD rescue sequence (SNI 03-6574), 8 s timeline:
 *  0.00–0.20  mains blackout → cabin lighting dims, emergency cool LED takes
 *             over (implemented inside CabinAssembly, which reads the store).
 *  0.20–0.70  battery leveling descent → thin additive energy-flow lines with
 *             a slowly travelling pulse along the hoisting ropes at the
 *             sheave area (cabin descent cue lives in CabinAssembly).
 *  0.70–1.00  doors open (DoorAssembly) + soft green safe-egress threshold
 *             light at the sill.
 *
 * Diagnostic-instrumentation styling: plain additive planes, no textures,
 * no postprocessing, depthWrite:false. 3 draw calls here + 2 cabin emergency
 * planes = 5 added calls total while active.
 */
export function ArdSequence(): JSX.Element | null {
  const simMode = useAppStore((s) => s.simMode);
  const active = simMode === 'ard';
  const { D } = useCabinDims();

  const mats = useMemo(() => {
    if (!active) return null;
    return {
      guide: additive('#8fd0ff'),
      pulse: additive('#c4e8ff'),
      sill: additive('#3fbf7f'),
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
    // Two thin vertical guide lines along the hoisting ropes at the sheave
    // (pm-traction anchor z = −0.35), merged into a single draw call.
    const guides: THREE.BufferGeometry[] = [];
    for (const x of [-0.35, 0.35]) {
      guides.push(translate(new THREE.PlaneGeometry(0.024, 1.5), x, 2.05, -0.35));
    }
    const guideGeo = mergeParts(guides);
    guideGeo.clearGroups(); // one material, one group → exactly 1 draw call
    // Both travelling pulses move in sync, so they share one merged geometry
    // animated via mesh.position.y → 1 draw call instead of 2.
    const pulseParts: THREE.BufferGeometry[] = [];
    for (const x of [-0.35, 0.35]) {
      pulseParts.push(translate(new THREE.PlaneGeometry(0.046, 0.3), x, 0, -0.35));
    }
    const pulse = mergeParts(pulseParts);
    pulse.clearGroups();
    const sill = new THREE.PlaneGeometry(1.35, 0.58);
    sill.rotateX(-Math.PI / 2);
    sill.translate(0, 0.012, D / 2 + 0.3);
    return { guides: guideGeo, pulse, sill };
  }, [active, D]);
  useEffect(
    () => () => {
      if (geos) Object.values(geos).forEach((g) => g.dispose());
    },
    [geos],
  );

  const pulseRef = useRef<THREE.Mesh>(null);

  // SimController owns invalidation while the sim runs; this only writes
  // phase-derived values and never invalidates (zero cost when idle).
  useFrame(() => {
    if (!active || !mats) return;
    const p = useAppStore.getState().simPhase;

    // Energy-flow window: strong as the battery drive engages and held at a
    // clear residual through the door-open phase (late frames stay legible).
    const w = smooth(clamp01((p - 0.18) / 0.08)) * (1 - 0.25 * smooth(clamp01((p - 0.86) / 0.14)));
    mats.guide.opacity = 0.5 * w;
    mats.pulse.opacity = 0.85 * w;
    if (w > 0.001) {
      const t = clamp01((p - 0.2) / 0.5);
      const frac = (t * 1.75) % 1; // slow travelling pulse, top → cabin
      const y = 2.78 - frac * 1.45;
      if (pulseRef.current) pulseRef.current.position.y = y;
    }

    // Safe-egress threshold light: ramps in with the door opening, holds.
    mats.sill.opacity = 0.5 * smooth(clamp01((p - 0.7) / 0.15));
  });

  if (!active || !mats || !geos) return null;

  return (
    <group>
      <mesh geometry={geos.guides} material={mats.guide} dispose={null} />
      <mesh ref={pulseRef} geometry={geos.pulse} material={mats.pulse} position={[0, 2.78, 0]} dispose={null} />
      <mesh geometry={geos.sill} material={mats.sill} dispose={null} />
    </group>
  );
}
