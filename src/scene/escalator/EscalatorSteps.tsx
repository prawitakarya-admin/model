/**
 * EscalatorSteps — full closed step-band loop in 4 lean draw calls:
 *   1 · InstancedMesh grooved satin-aluminum treads
 *   2 · InstancedMesh yellow synthetic-resin demarcation borders
 *   3 · Stationary yellow comb-plate teeth at both landings
 *   4 · Stationary etched stainless landing plates
 *
 * Every tread is kept strictly horizontal (`rotation.x = 0`) through the
 * entire loop — landings, 1500/2700 mm transition arcs, incline and 180°
 * newel turnaround loops — so steps form a real stepped stair instead of an
 * upward-tilted ramp at the comb plate. Treads follow the continuous
 * `EscalatorCurvePath` arc-length curve smoothly when running.
 *
 * Demand-frameloop discipline: paused (`running: false`) = zero per-frame work.
 * Running = phase advances at rated 0.5 m/s and invalidate() keeps the demand
 * loop alive. No per-frame allocations (preallocated dummy, sample scratch).
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { invalidate, useFrame } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { EscalatorLayout } from './escalatorMath';
import {
  createEscalatorStepPath,
  ESCALATOR_COMB_INSET_M,
  ESCALATOR_LANDING_Y_M,
  type EscalatorPathSample,
} from './escalatorMath';

const RATED_SPEED_MS = 0.5;
const MAX_INSTANCES = 220;
const COMB_TEETH = 18;

function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

function mergeBoxes(parts: THREE.BufferGeometry[], fallback: THREE.BufferGeometry): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged ?? fallback;
}

/**
 * Grooved tread with its local top surface at y = 0. Base plate + raised
 * longitudinal ribs (grooves read as dark slots between ribs) + hanging nose
 * apron. Local −Z is the nose (travel direction).
 */
function makeTreadGeometry(width: number, depth: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    box(width - 0.028, 0.04, depth, 0, -0.022, 0),
    box(width - 0.06, 0.06, 0.015, 0, -0.07, -depth / 2 + 0.012),
  ];
  const ridges = 7;
  const inner = width - 0.12;
  for (let i = 0; i < ridges; i++) {
    const x = -inner / 2 + (inner * i) / (ridges - 1);
    parts.push(box(0.013, 0.014, depth * 0.9, x, -0.007, 0.008));
  }
  return mergeBoxes(parts, new THREE.BoxGeometry(width - 0.028, 0.04, depth));
}

/** Yellow synthetic-resin demarcation: crisp nose strip + both side borders. */
function makeCleatGeometry(width: number, depth: number): THREE.BufferGeometry {
  const sideLen = Math.max(0.12, depth - 0.054);
  const sideZ = 0.0195;
  const parts = [
    box(width - 0.016, 0.013, 0.05, 0, -0.006, -depth / 2 + 0.025),
    box(0.028, 0.013, sideLen, -(width / 2 - 0.026), -0.006, sideZ),
    box(0.028, 0.013, sideLen, width / 2 - 0.026, -0.006, sideZ),
  ];
  return mergeBoxes(parts, new THREE.BoxGeometry(width - 0.016, 0.013, 0.05));
}

interface StationaryAssets {
  combGeo: THREE.BufferGeometry;
  plateGeo: THREE.BufferGeometry;
  plateMat: THREE.MeshStandardMaterial;
  plateTex: THREE.CanvasTexture | null;
}

/** Small brushed + chevron-etched stainless texture (64×64, 1 texture total). */
function makeEtchedSteelTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#c6cbd0';
  ctx.fillRect(0, 0, 64, 64);
  // Brushed stainless grain
  for (let y = 0; y < 64; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(80,88,96,0.10)';
    ctx.fillRect(0, y, 64, 1);
  }
  // Etched anti-slip chevron grooves + bright burr highlight
  ctx.lineWidth = 1.4;
  for (let x = -64; x < 128; x += 14) {
    ctx.strokeStyle = 'rgba(66,74,82,0.55)';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 64, 64);
    ctx.moveTo(x + 64, 0);
    ctx.lineTo(x, 64);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(x + 1.4, 0);
    ctx.lineTo(x + 65.4, 64);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Stationary comb plates, teeth and landing plates. The teeth occupy the
 * comb line at the lower/upper landing edges, top-flush with the tread plane,
 * and mesh directly against the etched stainless floor plates.
 */
function makeStationaryAssets(layout: EscalatorLayout): StationaryAssets {
  const yBot = layout.landingYM || ESCALATOR_LANDING_Y_M;
  const H = layout.topY;
  const W = layout.stepWidthM;
  const combInset = layout.combInsetM || ESCALATOR_COMB_INSET_M;
  const zBc = layout.bottomEdgeZ - combInset;
  const zTc = layout.topEdgeZ + combInset;

  const combParts: THREE.BufferGeometry[] = [];
  const plateParts: THREE.BufferGeometry[] = [];
  const plateW = W + 0.1;
  const teethPitch = (W - 0.07) / (COMB_TEETH - 1);
  const toothW = teethPitch * 0.56;

  for (let end = 0; end < 2; end++) {
    const y = end === 0 ? yBot : H;
    const zLandingEdge = end === 0 ? zBc : zTc;
    const dir = end === 0 ? 1 : -1; // toward the newel / outside end
    // Comb plate sits just outside the comb line.
    combParts.push(
      box(W + 0.1, 0.03, 0.11, 0, y - 0.017, zLandingEdge + dir * 0.045),
    );
    // Teeth point back over the landing step band, top-flush with treads.
    const zTeeth = zLandingEdge - dir * 0.055;
    for (let i = 0; i < COMB_TEETH; i++) {
      const x = -(W / 2 - 0.035) + teethPitch * i;
      combParts.push(box(toothW, 0.02, 0.09, x, y - 0.011, zTeeth));
    }
    // Etched stainless landing plate from the comb plate out over the slab.
    const zInner = zLandingEdge + dir * 0.105;
    const zOuter = zLandingEdge + dir * 0.7;
    const zCenter = (zInner + zOuter) / 2;
    const zLen = Math.abs(zOuter - zInner);
    if (end === 0) {
      // Lower landing: 30 mm etched plate seated on the y = 0 lower slab.
      plateParts.push(box(plateW, 0.03, zLen, 0, yBot - 0.014, zCenter));
    } else {
      // Upper landing: 12 mm etched plate over the y = H upper slab.
      plateParts.push(box(plateW, 0.012, zLen, 0, H + 0.002, zCenter));
    }
  }

  const combGeo = mergeBoxes(combParts, new THREE.BoxGeometry(W + 0.1, 0.03, 0.11));
  const plateGeo = mergeBoxes(plateParts, new THREE.BoxGeometry(plateW, 0.02, 0.5));
  const plateTex = makeEtchedSteelTexture();
  const plateMat = new THREE.MeshStandardMaterial({
    color: plateTex ? '#e4e8ec' : '#c6cbd0',
    map: plateTex ?? undefined,
    metalness: 0.88,
    roughness: 0.3,
  });
  return { combGeo, plateGeo, plateMat, plateTex };
}

export const EscalatorSteps = memo(function EscalatorSteps(props: {
  layout: EscalatorLayout;
  running: boolean;
}): JSX.Element {
  const { layout, running } = props;
  const treadRef = useRef<THREE.InstancedMesh>(null);
  const cleatRef = useRef<THREE.InstancedMesh>(null);
  const phaseRef = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const sample = useMemo<EscalatorPathSample>(
    () => ({ z: 0, y: 0, tanZ: 0, tanY: 0, segment: 0 }),
    [],
  );

  const path = useMemo(() => createEscalatorStepPath(layout), [layout]);
  const loop = useMemo(() => {
    const fallbackPitch =
      layout.stepPitchM ||
      layout.stepRiseM / Math.sin(((layout.angleDeg ?? 30) * Math.PI) / 180);
    const count = Math.min(
      MAX_INSTANCES,
      Math.max(6, Math.round(layout.loopStepCount || path.length / fallbackPitch)),
    );
    return { count, spacing: path.length / count };
  }, [layout.loopStepCount, layout.stepPitchM, layout.stepRiseM, layout.angleDeg, path]);

  const assets = useMemo(() => {
    // Chain pitch keeps horizontal treads tightly shingled on the incline
    // (~30–40 mm overlap) and nearly gap-free on the landings.
    const depth = Math.max(0.16, loop.spacing * 0.96);
    const treadGeo = makeTreadGeometry(layout.stepWidthM, depth);
    const cleatGeo = makeCleatGeometry(layout.stepWidthM, depth);
    const treadMat = new THREE.MeshStandardMaterial({
      color: '#b9bec4',
      metalness: 0.85,
      roughness: 0.34,
    });
    const yellowMat = new THREE.MeshStandardMaterial({
      color: '#f5b301',
      metalness: 0.08,
      roughness: 0.48,
      emissive: '#5c4400',
      emissiveIntensity: 0.12,
    });
    const stationary = makeStationaryAssets(layout);
    return { treadGeo, cleatGeo, treadMat, yellowMat, stationary };
  }, [layout, loop.spacing]);

  useEffect(() => {
    return () => {
      assets.treadGeo.dispose();
      assets.cleatGeo.dispose();
      assets.treadMat.dispose();
      assets.yellowMat.dispose();
      assets.stationary.combGeo.dispose();
      assets.stationary.plateGeo.dispose();
      assets.stationary.plateMat.dispose();
      assets.stationary.plateTex?.dispose();
    };
  }, [assets]);

  const writeMatrices = useCallback(
    (phase: number) => {
      const treads = treadRef.current;
      const cleats = cleatRef.current;
      if (!treads || !cleats) return;
      for (let i = 0; i < loop.count; i++) {
        // Allocation-free sampling into the reusable `sample` scratch object.
        const p = path.sample(i * loop.spacing + phase, sample);
        dummy.position.set(0, p.y, p.z);
        // Steps stay strictly horizontal through arcs, incline and landings.
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        treads.setMatrixAt(i, dummy.matrix);
        cleats.setMatrixAt(i, dummy.matrix);
      }
      treads.instanceMatrix.needsUpdate = true;
      cleats.instanceMatrix.needsUpdate = true;
    },
    [loop, path, sample, dummy],
  );

  // Reposition instantly on any layout change; one-shot invalidate repaints
  // the demand loop once. No per-frame work while paused.
  useLayoutEffect(() => {
    phaseRef.current = 0;
    writeMatrices(0);
    if (treadRef.current) treadRef.current.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (cleatRef.current) cleatRef.current.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    invalidate();
  }, [writeMatrices, loop.count]);

  // Wake the demand loop only when running becomes true (never while paused).
  useEffect(() => {
    if (running) invalidate();
  }, [running]);

  useFrame((_, delta) => {
    if (!running) return; // paused → zero work, zero invalidations
    phaseRef.current =
      (phaseRef.current + Math.min(delta, 0.05) * RATED_SPEED_MS) % path.length;
    writeMatrices(phaseRef.current);
    invalidate();
  });

  const instanceKey = `${layout.modelId}:${layout.riseM}:${layout.stepWidthM}:${loop.count}`;

  return (
    <group>
      <instancedMesh
        key={`treads-${instanceKey}`}
        ref={treadRef}
        args={[assets.treadGeo, assets.treadMat, loop.count]}
        frustumCulled={false}
        castShadow={false}
        receiveShadow={false}
      />
      <instancedMesh
        key={`cleats-${instanceKey}`}
        ref={cleatRef}
        args={[assets.cleatGeo, assets.yellowMat, loop.count]}
        frustumCulled={false}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.stationary.combGeo}
        material={assets.yellowMat}
        castShadow={false}
        receiveShadow={false}
      />
      <mesh
        geometry={assets.stationary.plateGeo}
        material={assets.stationary.plateMat}
        castShadow={false}
        receiveShadow={false}
      />
    </group>
  );
});
