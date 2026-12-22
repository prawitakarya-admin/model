/**
 * escalatorMath — pure kinematic layout solver for the SJEC escalator rig.
 * No three.js imports. World frame per PASS2_5_CONTRACT §3:
 * centered x=0, truss along Z, bottom landing at +Z (y=0), top landing at −Z
 * (y=H).
 *
 * Pass 2.5 refinement: exact SJEC angles (FES-302 30°, FES-352 35°,
 * FEH302 30° heavy-duty), 200 mm step rise / 400 mm nominal 30° chain pitch
 * (≈23 steps at H = 4.5 m), 1500 / 2700 mm landing-to-incline transition
 * radii, and 180° newel turnaround loops. The full closed step band is a
 * continuous, arc-length-aware curve (`EscalatorCurvePath`) that the step
 * instancer samples with zero allocations per frame.
 */
import {
  computeEscalatorLengthMm,
  getEscalatorModel,
  outerWidthForStepWidth,
} from '../../data/catalog';
import type { EscalatorConfig, EscalatorHotspotId, EscalatorModelId } from '../../types/sjec';

export interface EscalatorLayout {
  modelId: EscalatorModelId;
  angleDeg: number;
  angleRad: number;
  riseM: number;
  stepWidthM: number;
  outerWidthM: number;
  trussLengthM: number;
  aaM: number;
  bbM: number;
  inclineRunM: number;
  topY: number;
  bottomEdgeZ: number;
  topEdgeZ: number;
  inclineBottomZ: number;
  inclineTopZ: number;
  stepRiseM: number;
  stepRunM: number;
  stepCount: number;
  hotspots: Record<EscalatorHotspotId, [number, number, number]>;

  /* ── Pass 2.5 additive fields (backwards-compatible) ── */
  /** 1.50 m lower landing → incline sag radius (clamped only if catalog landing is shorter). */
  transitionBottomRadiusM: number;
  /** 2.70 m upper incline → landing sag radius. */
  transitionTopRadiusM: number;
  /** 180° step-chain newel turnaround radius. */
  newelRadiusM: number;
  /** Chain pitch along the incline: 400 mm nominal at 30°, 200 mm rise. */
  stepPitchM: number;
  /** Closed upper + return step-band loop length in meters. */
  loopLengthM: number;
  /** Whole-loop step population (riding + return runs). */
  loopStepCount: number;
  /** Stationary comb-line inset from each truss edge. */
  combInsetM: number;
  /** Tread surface height above the lower architectural slab (0.03 m). */
  landingYM: number;
  heavyDuty: boolean;
}

/** SJEC step geometry: 200 mm rise with a 400 mm chain pitch on the 30° models. */
export const ESCALATOR_STEP_RISE_M = 0.2;
export const ESCALATOR_STEP_PITCH_M = 0.4;
/** Landing ↔ incline transition radii (mm → 1.5 m / 2.7 m). */
export const ESCALATOR_TRANSITION_BOTTOM_R_M = 1.5;
export const ESCALATOR_TRANSITION_TOP_R_M = 2.7;
/** Step-band turnaround radius at both newels. */
export const ESCALATOR_NEWEL_LOOP_R_M = 0.32;
/** Comb line inset from the truss ends. */
export const ESCALATOR_COMB_INSET_M = 0.28;
/** Tread top surface above the lower slab. */
export const ESCALATOR_LANDING_Y_M = 0.03;

/** Exact SJEC incline angles per model (catalog cross-checked). */
const ESCALATOR_ANGLE_DEG: Record<EscalatorModelId, number> = {
  'FES-302': 30,
  'FES-352': 35,
  FEH302: 30,
};

export const ESCALATOR_HOTSPOT_IDS: EscalatorHotspotId[] = [
  'comb-switch',
  'skirt-brushes',
  'anti-climb',
  'handrail-monitor',
  'step-chain-guard',
  'econ-aux-brake',
];

/* ───────────────────────────── Step-band curve ───────────────────────────── */

export interface EscalatorPathSample {
  z: number;
  y: number;
  /** Unit travel-direction tangent components in the Z/Y plane. */
  tanZ: number;
  tanY: number;
  /** Zero-based segment index (flat, arc, incline, newel loop, …). */
  segment: number;
}

export interface EscalatorCurvePath {
  /** Total closed-loop arc length (meters). */
  readonly length: number;
  readonly closed: true;
  readonly segmentCount: number;
  /**
   * Sample the closed loop at arc length `s`. Writes into `out` when provided
   * so the hot path allocates nothing; returns the filled sample object.
   */
  sample(s: number, out?: EscalatorPathSample): EscalatorPathSample;
}

interface PathInput {
  angleRad: number;
  topY: number;
  bottomEdgeZ: number;
  topEdgeZ: number;
  inclineBottomZ: number;
  transitionBottomRadiusM: number;
  transitionTopRadiusM: number;
  newelRadiusM: number;
  combInsetM: number;
  landingYM: number;
}

type SegmentWriter = (t: number, out: EscalatorPathSample) => void;

interface PathSegment {
  len: number;
  write: SegmentWriter;
}

/**
 * Continuous closed step-band loop:
 * bottom landing → lower sag arc → exact-angle incline → upper sag arc →
 * top landing → 180° top newel → return landing → return sag arcs/incline
 * → return landing → 180° bottom newel → closed.
 */
function buildPath(input: PathInput): EscalatorCurvePath {
  const {
    angleRad: th,
    topY: H,
    bottomEdgeZ,
    topEdgeZ,
    inclineBottomZ: zBi,
    transitionBottomRadiusM: rB,
    transitionTopRadiusM: rT,
    newelRadiusM: r,
    combInsetM,
    landingYM: yBot,
  } = input;
  const sinT = Math.sin(th);
  const cosT = Math.cos(th);
  const tanT = Math.tan(th);
  const halfTan = Math.tan(th / 2);

  const zBc = bottomEdgeZ - combInsetM;
  const zTc = topEdgeZ + combInsetM;
  // Exact-angle upper corner at H (bottom corner is pinned at yBot, zBi).
  const zTopCorner = zBi - (H - yBot) / tanT;
  const Tb = rB * halfTan;
  const Tt = rT * halfTan;
  const zStartB = zBi + Tb;
  const zEndFlatTop = zTopCorner - Tt;
  const flatBotLen = Math.max(0.001, zBc - zStartB);
  const flatTopLen = Math.max(0.001, zEndFlatTop - zTc);
  const arcB = rB * th;
  const arcT = rT * th;
  const totalIncline = (H - yBot) / sinT;
  const lin = Math.max(0.001, totalIncline - Tb - Tt);
  const newelArc = Math.PI * r;
  const drop = 2 * r;

  // Precomputed anchors for continuity.
  const zIncStart = zStartB - rB * sinT;
  const yIncStart = yBot + rB * (1 - cosT);
  const topArcCenterZ = zEndFlatTop;
  const topArcCenterY = H - rT;

  const segs: PathSegment[] = [
    // 1 · bottom landing, flat toward −Z
    {
      len: flatBotLen,
      write: (t, o) => {
        o.z = zBc - t * flatBotLen;
        o.y = yBot;
        o.tanZ = -1;
        o.tanY = 0;
      },
    },
    // 2 · lower transition arc (0 → θ)
    {
      len: arcB,
      write: (t, o) => {
        const phi = t * th;
        o.z = zStartB - rB * Math.sin(phi);
        o.y = yBot + rB * (1 - Math.cos(phi));
        o.tanZ = -Math.cos(phi);
        o.tanY = Math.sin(phi);
      },
    },
    // 3 · straight incline at the exact SJEC angle
    {
      len: lin,
      write: (t, o) => {
        const s = t * lin;
        o.z = zIncStart - s * cosT;
        o.y = yIncStart + s * sinT;
        o.tanZ = -cosT;
        o.tanY = sinT;
      },
    },
    // 4 · upper transition arc (θ → 0)
    {
      len: arcT,
      write: (t, o) => {
        const u = t * th;
        const a = th - u;
        o.z = topArcCenterZ + rT * Math.sin(a);
        o.y = topArcCenterY + rT * Math.cos(a);
        o.tanZ = -Math.cos(a);
        o.tanY = Math.sin(a);
      },
    },
    // 5 · top landing, flat toward −Z
    {
      len: flatTopLen,
      write: (t, o) => {
        o.z = zEndFlatTop - t * flatTopLen;
        o.y = H;
        o.tanZ = -1;
        o.tanY = 0;
      },
    },
    // 6 · top newel 180° loop (drive sprocket turnaround)
    {
      len: newelArc,
      write: (t, o) => {
        const phi = t * Math.PI;
        o.z = zTc - r * Math.sin(phi);
        o.y = H - r + r * Math.cos(phi);
        o.tanZ = -Math.cos(phi);
        o.tanY = -Math.sin(phi);
      },
    },
    // 7 · return top landing, flat toward +Z
    {
      len: flatTopLen,
      write: (t, o) => {
        o.z = zTc + t * flatTopLen;
        o.y = H - drop;
        o.tanZ = 1;
        o.tanY = 0;
      },
    },
    // 8 · return upper transition arc (reverse of 4, offset 2r down)
    {
      len: arcT,
      write: (t, o) => {
        const u = t * th;
        o.z = topArcCenterZ + rT * Math.sin(u);
        o.y = topArcCenterY + rT * Math.cos(u) - drop;
        o.tanZ = Math.cos(u);
        o.tanY = -Math.sin(u);
      },
    },
    // 9 · return incline (inverted steps under the truss)
    {
      len: lin,
      write: (t, o) => {
        const s = t * lin;
        o.z = topArcCenterZ + rT * sinT + s * cosT;
        o.y = topArcCenterY + rT * cosT - drop - s * sinT;
        o.tanZ = cosT;
        o.tanY = -sinT;
      },
    },
    // 10 · return lower transition arc (reverse of 2, offset 2r down)
    {
      len: arcB,
      write: (t, o) => {
        const u = t * th;
        const a = th - u;
        o.z = zStartB - rB * Math.sin(a);
        o.y = yBot + rB * (1 - Math.cos(a)) - drop;
        o.tanZ = Math.cos(a);
        o.tanY = -Math.sin(a);
      },
    },
    // 11 · return bottom landing, flat toward +Z
    {
      len: flatBotLen,
      write: (t, o) => {
        o.z = zStartB + t * flatBotLen;
        o.y = yBot - drop;
        o.tanZ = 1;
        o.tanY = 0;
      },
    },
    // 12 · bottom newel 180° loop (tension sprocket turnaround)
    {
      len: newelArc,
      write: (t, o) => {
        const phi = t * Math.PI;
        o.z = zBc + r * Math.sin(phi);
        o.y = yBot - r - r * Math.cos(phi);
        o.tanZ = Math.cos(phi);
        o.tanY = Math.sin(phi);
      },
    },
  ];

  let total = 0;
  for (let i = 0; i < segs.length; i++) total += segs[i].len;

  const sample = (sRaw: number, out?: EscalatorPathSample): EscalatorPathSample => {
    const o: EscalatorPathSample =
      out ?? { z: 0, y: 0, tanZ: 0, tanY: 0, segment: 0 };
    let s = sRaw % total;
    if (s < 0) s += total;
    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      if (s <= seg.len || i === segs.length - 1) {
        seg.write(seg.len > 0 ? Math.min(1, s / seg.len) : 0, o);
        o.segment = i;
        return o;
      }
      s -= seg.len;
    }
    segs[0].write(0, o);
    o.segment = 0;
    return o;
  };

  return {
    length: total,
    closed: true,
    segmentCount: segs.length,
    sample,
  };
}

/** Build the continuous closed step-band curve for a solved layout. */
export function createEscalatorStepPath(layout: EscalatorLayout): EscalatorCurvePath {
  // Defensive defaults keep Pass-2-only layout fixtures usable.
  return buildPath({
    angleRad:
      layout.angleRad ?? ((layout.angleDeg ?? 30) * Math.PI) / 180,
    topY: layout.topY,
    bottomEdgeZ: layout.bottomEdgeZ,
    topEdgeZ: layout.topEdgeZ,
    inclineBottomZ: layout.inclineBottomZ,
    transitionBottomRadiusM:
      layout.transitionBottomRadiusM ?? ESCALATOR_TRANSITION_BOTTOM_R_M,
    transitionTopRadiusM:
      layout.transitionTopRadiusM ?? ESCALATOR_TRANSITION_TOP_R_M,
    newelRadiusM: layout.newelRadiusM ?? ESCALATOR_NEWEL_LOOP_R_M,
    combInsetM: layout.combInsetM ?? ESCALATOR_COMB_INSET_M,
    landingYM: layout.landingYM ?? ESCALATOR_LANDING_Y_M,
  });
}

/** Alias matching the "continuous CurvePath" terminology. */
export const createEscalatorCurvePath = createEscalatorStepPath;

/* ───────────────────────────── Layout solver ───────────────────────────── */

function baseLayout(config: EscalatorConfig) {
  const model = getEscalatorModel(config.modelId);
  const angleDeg = ESCALATOR_ANGLE_DEG[config.modelId] ?? model.angle_deg;
  const angleRad = (angleDeg * Math.PI) / 180;
  const tanA = Math.tan(angleRad);
  const halfTan = Math.tan(angleRad / 2);
  const sinA = Math.sin(angleRad);

  const riseM = config.riseMm / 1000;
  const trussLengthM = computeEscalatorLengthMm(config.modelId, config.riseMm) / 1000;
  const aaM = model.aa_mm / 1000;
  const bbM = model.bb_mm / 1000;
  const stepWidthM = config.stepWidthMm / 1000;
  const outerWidthM = outerWidthForStepWidth(config.stepWidthMm) / 1000;
  const heavyDuty = config.modelId === 'FEH302';

  const bottomEdgeZ = trussLengthM / 2;
  const topEdgeZ = -trussLengthM / 2;
  const inclineBottomZ = bottomEdgeZ - aaM;
  const inclineTopZ = topEdgeZ + bbM;
  const inclineRunM = riseM / tanA;
  const topY = riseM;
  const landingYM = ESCALATOR_LANDING_Y_M;
  const combInsetM = ESCALATOR_COMB_INSET_M;

  const stepRiseM = ESCALATOR_STEP_RISE_M;
  const stepRunM = stepRiseM / tanA;
  const stepPitchM = stepRiseM / sinA;
  // ~23 inclined steps at H = 4.5 m (200 mm rise)
  const stepCount = Math.max(2, Math.round(riseM / stepRiseM));

  // Fit the 1.5 m / 2.7 m transition radii inside the catalog landing flats.
  const zBc = bottomEdgeZ - combInsetM;
  const zTc = topEdgeZ + combInsetM;
  const zTopCorner = inclineBottomZ - (topY - landingYM) / tanA;
  const flatBotAvail = Math.max(0.05, zBc - inclineBottomZ);
  const flatTopAvail = Math.max(0.05, zTopCorner - zTc);
  let transitionBottomRadiusM = Math.min(
    ESCALATOR_TRANSITION_BOTTOM_R_M,
    (flatBotAvail * 0.92) / halfTan,
  );
  let transitionTopRadiusM = Math.min(
    ESCALATOR_TRANSITION_TOP_R_M,
    (flatTopAvail * 0.92) / halfTan,
  );
  const inclineLen = (topY - landingYM) / sinA;
  const tangentSum = (transitionBottomRadiusM + transitionTopRadiusM) * halfTan;
  const straightBudget = Math.max(0.2, inclineLen - 0.35);
  if (tangentSum > straightBudget && tangentSum > 0) {
    const k = Math.max(0.15, straightBudget / tangentSum);
    transitionBottomRadiusM *= k;
    transitionTopRadiusM *= k;
  }
  const newelRadiusM = ESCALATOR_NEWEL_LOOP_R_M;

  const core = {
    modelId: config.modelId,
    angleDeg,
    angleRad,
    tanA,
    riseM,
    stepWidthM,
    outerWidthM,
    trussLengthM,
    aaM,
    bbM,
    inclineRunM,
    topY,
    bottomEdgeZ,
    topEdgeZ,
    inclineBottomZ,
    inclineTopZ,
    stepRiseM,
    stepRunM,
    stepCount,
    transitionBottomRadiusM,
    transitionTopRadiusM,
    newelRadiusM,
    stepPitchM,
    combInsetM,
    landingYM,
    heavyDuty,
  };

  const path = buildPath(core);
  const loopLengthM = path.length;
  const loopStepCount = Math.max(8, Math.round(loopLengthM / stepPitchM));

  return {
    ...core,
    loopLengthM,
    loopStepCount,
  };
}

/**
 * Live hotspot anchors in world meters, adaptive to model / rise / step width.
 * Semantics match the nominal FES-302 @ H=4500 anchors in catalog.hotspots
 * (contract §4): comb line at the lower landing, right skirt near the lower
 * incline, outer right anti-climb guard, top newel handrail monitor, mid-incline
 * left chain guard, and the drive-space E-CON / aux brake under the top landing.
 */
export function escalatorHotspotAnchors(
  config: EscalatorConfig,
): Record<EscalatorHotspotId, [number, number, number]> {
  const b = baseLayout(config);
  const W = b.stepWidthM;
  const Wo = b.outerWidthM;
  const H = b.riseM;
  return {
    'comb-switch': [0.32 * W, 0.06, b.bottomEdgeZ - 0.28],
    'skirt-brushes': [Wo / 2 - 0.045, 0.82, b.inclineBottomZ - 0.82 / b.tanA],
    'anti-climb': [Wo / 2, 0.66, b.bottomEdgeZ - 0.9],
    'handrail-monitor': [-Wo / 2 + 0.06, H + 0.82, b.topEdgeZ + 0.22],
    'step-chain-guard': [
      -W / 2 - 0.07,
      Math.max(0.6, H * 0.45),
      (b.inclineBottomZ + b.inclineTopZ) / 2,
    ],
    'econ-aux-brake': [0, Math.max(0.5, H - 0.78), b.inclineTopZ - 0.35],
  };
}

/** Full frozen layout (contract §5) — deterministic, pure, cheap to memoize. */
export function computeEscalatorLayout(config: EscalatorConfig): EscalatorLayout {
  const b = baseLayout(config);
  return {
    modelId: b.modelId,
    angleDeg: b.angleDeg,
    angleRad: b.angleRad,
    riseM: b.riseM,
    stepWidthM: b.stepWidthM,
    outerWidthM: b.outerWidthM,
    trussLengthM: b.trussLengthM,
    aaM: b.aaM,
    bbM: b.bbM,
    inclineRunM: b.inclineRunM,
    topY: b.topY,
    bottomEdgeZ: b.bottomEdgeZ,
    topEdgeZ: b.topEdgeZ,
    inclineBottomZ: b.inclineBottomZ,
    inclineTopZ: b.inclineTopZ,
    stepRiseM: b.stepRiseM,
    stepRunM: b.stepRunM,
    stepCount: b.stepCount,
    hotspots: escalatorHotspotAnchors(config),
    transitionBottomRadiusM: b.transitionBottomRadiusM,
    transitionTopRadiusM: b.transitionTopRadiusM,
    newelRadiusM: b.newelRadiusM,
    stepPitchM: b.stepPitchM,
    loopLengthM: b.loopLengthM,
    loopStepCount: b.loopStepCount,
    combInsetM: b.combInsetM,
    landingYM: b.landingYM,
    heavyDuty: b.heavyDuty,
  };
}
