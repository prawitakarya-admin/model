/**
 * escalatorMath — pure layout math for the SJEC escalator rig (Q4, Pass 2).
 * No three.js imports. World frame per PASS2_LEAD_CONTRACT §4:
 * centered x=0, truss along Z, bottom landing at +Z (y=0), top landing at −Z (y=H).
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
}

export const ESCALATOR_HOTSPOT_IDS: EscalatorHotspotId[] = [
  'comb-switch',
  'skirt-brushes',
  'anti-climb',
  'handrail-monitor',
  'step-chain-guard',
  'econ-aux-brake',
];

/** Fixed 0.4 m step rise (SJEC nominal); run derives from the model incline angle. */
const STEP_RISE_M = 0.4;

function baseLayout(config: EscalatorConfig) {
  const model = getEscalatorModel(config.modelId);
  const angleDeg = model.angle_deg;
  const angleRad = (angleDeg * Math.PI) / 180;
  const tanA = Math.tan(angleRad);

  const riseM = config.riseMm / 1000;
  const trussLengthM = computeEscalatorLengthMm(config.modelId, config.riseMm) / 1000;
  const aaM = model.aa_mm / 1000;
  const bbM = model.bb_mm / 1000;
  const stepWidthM = config.stepWidthMm / 1000;
  const outerWidthM = outerWidthForStepWidth(config.stepWidthMm) / 1000;

  const bottomEdgeZ = trussLengthM / 2;
  const topEdgeZ = -trussLengthM / 2;
  const inclineBottomZ = bottomEdgeZ - aaM;
  const inclineTopZ = topEdgeZ + bbM;
  const inclineRunM = riseM / tanA;
  const topY = riseM;
  const stepRunM = STEP_RISE_M / tanA;
  const stepCount = Math.max(2, Math.round(riseM / STEP_RISE_M));

  return {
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
    stepRiseM: STEP_RISE_M,
    stepRunM,
    stepCount,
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
  };
}