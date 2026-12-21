/**
 * EscalatorSteps — the full closed step-band loop in exactly 2 draw calls:
 * one InstancedMesh for grooved satin-aluminum treads, one for yellow
 * demarcation cleats. Paused (config.running=false) → matrices computed once
 * per layout change, zero per-frame work. Running → phase advances at the
 * rated 0.5 m/s and invalidate() keeps the demand frameloop alive.
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { invalidate, useFrame } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { EscalatorConfig } from '../../types/sjec';
import type { EscalatorLayout } from './escalatorMath';

const RATED_SPEED_MS = 0.5;
const MAX_INSTANCES = 140;
const LANDING_Y = 0.03; // tread surface height at the bottom landing
const TURN_R = 0.26; // newel turnaround radius (return run 0.52 m below treads)
const COMB_INSET = 0.28; // comb line inset from each truss edge

interface PathSample {
  z: number;
  y: number;
  /** Rotation about X so the tread's local −Z (nose) follows the travel direction. */
  theta: number;
}

interface StepLoop {
  length: number;
  count: number;
  spacing: number;
  sample: (s: number) => PathSample;
}

/** Length-parameterized closed loop: landings → incline → newel arcs → return run. */
function buildStepLoop(layout: EscalatorLayout): StepLoop {
  const yBot = LANDING_Y;
  const H = layout.topY;
  const r = TURN_R;
  const zBc = layout.bottomEdgeZ - COMB_INSET; // bottom comb line
  const zTc = layout.topEdgeZ + COMB_INSET; // top comb line
  const zBi = layout.inclineBottomZ;
  const zTi = layout.inclineTopZ;

  const flatBotLen = Math.max(0.05, zBc - zBi);
  const flatTopLen = Math.max(0.05, zTi - zTc);
  const inclineLen = Math.hypot(layout.inclineRunM, H - yBot);
  const arcLen = Math.PI * r;
  const thetaInc = Math.atan2(H - yBot, layout.inclineRunM);

  type Seg = { len: number; at: (t: number) => PathSample };
  const segs: Seg[] = [
    // 1 · bottom landing, flat toward −Z
    {
      len: flatBotLen,
      at: (t) => ({ z: zBc - t * flatBotLen, y: yBot, theta: 0 }),
    },
    // 2 · incline up to the top landing
    {
      len: inclineLen,
      at: (t) => ({
        z: zBi - t * layout.inclineRunM,
        y: yBot + t * (H - yBot),
        theta: thetaInc,
      }),
    },
    // 3 · top landing, flat toward −Z
    {
      len: flatTopLen,
      at: (t) => ({ z: zTi - t * flatTopLen, y: H, theta: 0 }),
    },
    // 4 · top newel arc (steps invert over the drive sprocket)
    {
      len: arcLen,
      at: (t) => {
        const phi = t * Math.PI;
        return {
          z: zTc - r * Math.sin(phi),
          y: H - r + r * Math.cos(phi),
          theta: -phi,
        };
      },
    },
    // 5 · return flat under the top landing, toward +Z
    {
      len: flatTopLen,
      at: (t) => ({ z: zTc + t * flatTopLen, y: H - 2 * r, theta: Math.PI }),
    },
    // 6 · return incline (inverted steps under the truss)
    {
      len: inclineLen,
      at: (t) => ({
        z: zTi + t * layout.inclineRunM,
        y: H - 2 * r - t * (H - yBot),
        theta: thetaInc - Math.PI,
      }),
    },
    // 7 · return flat under the bottom landing, toward +Z
    {
      len: flatBotLen,
      at: (t) => ({ z: zBi + t * flatBotLen, y: yBot - 2 * r, theta: Math.PI }),
    },
    // 8 · bottom newel arc (tension carriage end)
    {
      len: arcLen,
      at: (t) => {
        const phi = t * Math.PI;
        return {
          z: zBc + r * Math.sin(phi),
          y: yBot - r - r * Math.cos(phi),
          theta: Math.PI - phi,
        };
      },
    },
  ];

  const length = segs.reduce((acc, s) => acc + s.len, 0);
  const pitch = layout.stepRunM;
  const count = Math.min(MAX_INSTANCES, Math.max(6, Math.round(length / pitch)));
  const spacing = length / count;

  const sample = (sRaw: number): PathSample => {
    let s = sRaw % length;
    if (s < 0) s += length;
    for (const seg of segs) {
      if (s <= seg.len) return seg.at(seg.len > 0 ? s / seg.len : 0);
      s -= seg.len;
    }
    return segs[0].at(0);
  };

  return { length, count, spacing, sample };
}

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

/** Grooved tread: base plate + longitudinal satin ridges (grooves read as slots). */
function makeTreadGeometry(width: number, depth: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [box(width - 0.03, 0.04, depth, 0, -0.02, 0)];
  const ridges = 9;
  const inner = width - 0.1;
  for (let i = 0; i < ridges; i++) {
    const x = -inner / 2 + (inner * i) / (ridges - 1);
    parts.push(box(0.014, 0.014, depth * 0.96, x, 0.004, 0));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged ?? new THREE.BoxGeometry(width - 0.03, 0.04, depth);
}

/** Yellow demarcation: nose cleat + both side borders, in tread-local space. */
function makeCleatGeometry(width: number, depth: number): THREE.BufferGeometry {
  const parts = [
    box(width - 0.03, 0.05, 0.05, 0, 0.004, -depth / 2 + 0.028),
    box(0.032, 0.05, depth, -(width / 2 - 0.032), 0.004, 0),
    box(0.032, 0.05, depth, width / 2 - 0.032, 0.004, 0),
  ];
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged ?? new THREE.BoxGeometry(width - 0.03, 0.05, 0.05);
}

export const EscalatorSteps = memo(function EscalatorSteps(props: {
  layout: EscalatorLayout;
  config: EscalatorConfig;
}): JSX.Element {
  const { layout, config } = props;
  const treadRef = useRef<THREE.InstancedMesh>(null);
  const cleatRef = useRef<THREE.InstancedMesh>(null);
  const phaseRef = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const loop = useMemo(() => buildStepLoop(layout), [layout]);

  const assets = useMemo(() => {
    const treadGeo = makeTreadGeometry(layout.stepWidthM, loop.spacing * 0.94);
    const cleatGeo = makeCleatGeometry(layout.stepWidthM, loop.spacing * 0.94);
    const treadMat = new THREE.MeshStandardMaterial({
      color: '#b9bec4',
      metalness: 0.85,
      roughness: 0.35,
    });
    const cleatMat = new THREE.MeshStandardMaterial({
      color: '#f5b301',
      metalness: 0.1,
      roughness: 0.5,
      emissive: '#6e5200',
      emissiveIntensity: 0.14,
    });
    return { treadGeo, cleatGeo, treadMat, cleatMat };
  }, [layout.stepWidthM, loop.spacing]);

  useEffect(() => {
    return () => {
      assets.treadGeo.dispose();
      assets.cleatGeo.dispose();
      assets.treadMat.dispose();
      assets.cleatMat.dispose();
    };
  }, [assets]);

  const writeMatrices = useCallback(
    (phase: number) => {
      const treads = treadRef.current;
      const cleats = cleatRef.current;
      if (!treads || !cleats) return;
      for (let i = 0; i < loop.count; i++) {
        const p = loop.sample(i * loop.spacing + phase);
        dummy.position.set(0, p.y, p.z);
        dummy.rotation.set(p.theta, 0, 0);
        dummy.updateMatrix();
        treads.setMatrixAt(i, dummy.matrix);
        cleats.setMatrixAt(i, dummy.matrix);
      }
      treads.instanceMatrix.needsUpdate = true;
      cleats.instanceMatrix.needsUpdate = true;
    },
    [loop, dummy],
  );

  // Paused path: reposition instantly on any layout change; one-shot invalidate
  // so the demand loop repaints the new matrices exactly once. No per-frame work.
  useLayoutEffect(() => {
    phaseRef.current = 0;
    writeMatrices(0);
    if (treadRef.current) treadRef.current.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (cleatRef.current) cleatRef.current.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    invalidate();
  }, [writeMatrices]);

  // One-shot kick when the run state flips so the demand loop starts/stops cleanly.
  useEffect(() => {
    invalidate();
  }, [config.running]);

  useFrame((_, delta) => {
    if (!config.running) return; // paused → zero work, zero invalidations
    phaseRef.current = (phaseRef.current + Math.min(delta, 0.05) * RATED_SPEED_MS) % loop.length;
    writeMatrices(phaseRef.current);
    invalidate();
  });

  return (
    <group>
      <instancedMesh
        ref={treadRef}
        args={[assets.treadGeo, assets.treadMat, loop.count]}
        frustumCulled={false}
        castShadow={false}
        receiveShadow={false}
      />
      <instancedMesh
        ref={cleatRef}
        args={[assets.cleatGeo, assets.cleatMat, loop.count]}
        frustumCulled={false}
        castShadow={false}
        receiveShadow={false}
      />
    </group>
  );
});