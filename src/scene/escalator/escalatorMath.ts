import type { EscalatorConfig, EscalatorModelId } from '../../types/sjec';
import { computeEscalatorLengthMm, getEscalatorModel, outerWidthForStepWidth } from '../../data/catalog';
import type { EscalatorModelSpec } from '../../data/catalog';

export interface EscalatorLayout {
  config: EscalatorConfig;
  model: EscalatorModelSpec;
  riseM: number;
  lengthM: number;
  widthM: number;
  outerWidthM: number;
  angleDeg: number;
  stepCount: number;
  isConveyor: boolean;
  isHorizontalWalk: boolean;
  inclineBottomZ: number;
  inclineTopZ: number;
  lowerLandingZ: number;
  upperLandingZ: number;
  landingRunM: number;
  inclinedStepCount: number;
  baseDeckY: number;
}

export interface ReactionForces {
  R1: number;
  R2: number;
  R3: number;
  R4?: number;
  unit: 'kN';
  note: string;
}

export function computeEscalatorLayout(config: EscalatorConfig): EscalatorLayout {
  const model = getEscalatorModel(config.modelId);
  const isHorizontalWalk = model.id === 'FEW';
  const isConveyor = model.category === 'conveyor';
  const riseM = isHorizontalWalk ? 0 : Math.max(0, config.riseMm / 1000);
  // FEW interactive clamp 20–30 m: the enclosed studio room (camera bounds z ±16)
  // cannot fit the brochure's full 20–120 m range; store clamps riseMm to match.
  const lengthM = isHorizontalWalk
    ? Math.max(20, Math.min(30, config.riseMm / 1000))
    : Math.max(2.5, computeEscalatorLengthMm(model.id, config.riseMm) / 1000);
  const angleDeg = isHorizontalWalk ? 0 : model.angle_deg;
  const angleRad = (angleDeg * Math.PI) / 180;
  const widthM = config.stepWidthMm / 1000;
  const outerWidthM = outerWidthForStepWidth(model.id, config.stepWidthMm) / 1000;
  const lowerLandingZ = lengthM / 2;
  const upperLandingZ = -lengthM / 2;
  // Split the flat/transition allowance (AA + BB) evenly so the rendered incline
  // is exactly model.angle_deg: horizontal incline run = H / tan(angle).
  const exactInclineRun = angleDeg > 0 ? riseM / Math.tan(angleRad) : 0;
  const landingRunM = isHorizontalWalk
    ? 0.4
    : Math.max(0.4, (lengthM - exactInclineRun) / 2);
  const inclineBottomZ = lowerLandingZ - landingRunM;
  const inclineTopZ = upperLandingZ + landingRunM;
  const inclinedRun = Math.max(0.1, inclineBottomZ - inclineTopZ);
  const inclinedLength = angleDeg > 0 ? riseM / Math.sin(angleRad) : inclinedRun;
  const inclinedStepCount = isHorizontalWalk ? Math.round(lengthM / 0.4) : Math.max(1, Math.round(inclinedLength / 0.4));
  const baseDeckY = isConveyor ? 0.1 : 0.16;

  return {
    config,
    model,
    riseM,
    lengthM,
    widthM,
    outerWidthM,
    angleDeg,
    stepCount: inclinedStepCount,
    isConveyor,
    isHorizontalWalk,
    inclineBottomZ,
    inclineTopZ,
    lowerLandingZ,
    upperLandingZ,
    landingRunM,
    inclinedStepCount,
    baseDeckY,
  };
}

export function computeReactionForces(config: EscalatorConfig): ReactionForces {
  const layout = computeEscalatorLayout(config);
  const model = layout.model;
  const L = Math.max(1, layout.lengthM);
  const L1 = L / 2;
  const L2 = L / 2;
  const w = config.stepWidthMm;
  const fmt = (n: number) => Math.round(n * 10) / 10;

  if (model.id === 'FEW') {
    const idx = w >= 1400 ? 2 : w >= 1200 ? 1 : 0;
    const vals = [
      { R1: 55, R2: 53, R3: 90, R4: 5 },
      { R1: 64, R2: 61, R3: 110, R4: 5 },
      { R1: 73, R2: 69, R3: 125, R4: 5 },
    ][idx];
    return {
      ...vals,
      unit: 'kN',
      note: `FEW static reactions for ${w} mm pallet: R1 ${vals.R1}, R2 ${vals.R2}, R3 ${vals.R3}, R4 ${vals.R4} kN (SJEC p. 17).`,
    };
  }

  if (model.family === 'FET' || model.family === 'FEF') {
    const is1000 = w >= 1000;
    const coef = is1000 ? 3.85 : 3.45;
    const supA = is1000 ? 14 : 12.5;
    const supB = is1000 ? 4.5 : 4;
    const r3Coef = is1000 ? 4.5 : 4;
    const r3Off = is1000 ? 15.5 : 14.5;
    const R1 = coef * L2 + supA;
    const R2 = coef * L1 + supB;
    const R3 = r3Coef * L + r3Off;
    const spanWarn = L1 > 10 ? ' Warning: L1/L2 exceeds the 10 m single-support limit; additional intermediate supports are required (consult SJEC).' : '';
    return {
      R1: fmt(R1),
      R2: fmt(R2),
      R3: fmt(R3),
      unit: 'kN',
      note: `${model.family} one-support formula with L=${fmt(L)} m, assumed L1=L2=${fmt(L1)} m (L1/L2 ≤ 10 m limit). R1=${coef}×L2+${supA}; R2=${coef}×L1+${supB}; R3=${r3Coef}×L+${r3Off}.${spanWarn}`,
    };
  }

  if (model.family === 'FES' || model.family === 'FEB') {
    const table: Record<number, { c: number; noA: number; noB: number; supA: number; supB: number; supC: number }> = {
      600: { c: 3.35, noA: 15.5, noB: 10, supA: 11.5, supB: 4.5, supC: 3.5 },
      800: { c: 3.7, noA: 17, noB: 11, supA: 12, supB: 4.7, supC: 4 },
      1000: { c: 4.15, noA: 18.5, noB: 11.5, supA: 12.5, supB: 4.9, supC: 4.5 },
    };
    const t = table[w] ?? table[1000];
    if (L > 15) {
      const R1 = t.c * L2 + t.supA;
      const R2 = t.c * L1 + t.supB;
      const R3 = t.c * L + t.supC;
      return {
        R1: fmt(R1),
        R2: fmt(R2),
        R3: fmt(R3),
        unit: 'kN',
        note: `${model.family} one-support formula (L > 15 m) with L=${fmt(L)} m, assumed L1=L2=${fmt(L1)} m. R1=${t.c}×L2+${t.supA}; R2=${t.c}×L1+${t.supB}; R3=${t.c}×L+${t.supC}.${model.family === 'FEB' ? ' FEB is outside EN 115 scope.' : ''}`,
      };
    }
    const R1 = t.c * L + t.noA;
    const R2 = t.c * L + t.noB;
    return {
      R1: fmt(R1),
      R2: fmt(R2),
      R3: 0,
      unit: 'kN',
      note: `${model.family} no-support formula (L ≤ 15 m) with L=${fmt(L)} m: R1=${t.c}×L+${t.noA}; R2=${t.c}×L+${t.noB}. R3 applies only when an intermediate support is present.${model.family === 'FEB' ? ' FEB is outside EN 115 scope.' : ''}`,
    };
  }

  // FEH / FEH20
  const table: Record<number, { c: number; noA: number; noB: number; supA: number; supB: number; supC: number; supCOff: number }> = {
    600: { c: 4.05, noA: 16.3, noB: 8.5, supA: 14, supB: 7, supC: 4.2, supCOff: 10 },
    800: { c: 4.45, noA: 17, noB: 9.5, supA: 16, supB: 7.5, supC: 4.7, supCOff: 11 },
    1000: { c: 4.95, noA: 19.5, noB: 10.5, supA: 17.2, supB: 8.3, supC: 5.2, supCOff: 11.3 },
  };
  const t = table[w] ?? table[1000];
  if (model.family === 'FEH20') {
    if (w === 1000) {
      const R1 = 5.5 * L2 + 17.2;
      const R2 = 5.5 * L1 + 8.3;
      const R3 = 7.5 * L + 11.3;
      const spanWarn = L1 > 15 ? ' Warning: support spacing exceeds the 15 m limit; additional intermediate supports are required (consult SJEC).' : '';
      return {
        R1: fmt(R1),
        R2: fmt(R2),
        R3: fmt(R3),
        unit: 'kN',
        note: `FEH20 one-support (1000 mm) with L=${fmt(L)} m, assumed L1=L2=${fmt(L1)} m: R1=5.5×L2+17.2; R2=5.5×L1+8.3; R3=7.5×L+11.3. Support spacing must be < 15 m.${spanWarn}`,
      };
    }
    const R1 = t.c * L2 + t.supA;
    const R2 = t.c * L1 + t.supB;
    const R3 = t.supC * L + t.supCOff;
    return {
      R1: fmt(R1), R2: fmt(R2), R3: fmt(R3), unit: 'kN',
      note: `FEH20 600/800 mm: brochure says contact SJEC R&D for reaction forces. Indicative FEH-scaled values shown for L=${fmt(L)} m (L1=L2=${fmt(L1)} m).`,
    };
  }
  if (model.family === 'FEH') {
    if (L > 15) {
      const R1 = t.c * L2 + t.supA;
      const R2 = t.c * L1 + t.supB;
      const R3 = t.supC * L + t.supCOff;
      return {
        R1: fmt(R1), R2: fmt(R2), R3: fmt(R3), unit: 'kN',
        note: `FEH one-support (L > 15 m) with L=${fmt(L)} m, assumed L1=L2=${fmt(L1)} m: R1=${t.c}×L2+${t.supA}; R2=${t.c}×L1+${t.supB}; R3=${t.supC}×L+${t.supCOff}.`,
      };
    }
    const R1 = t.c * L + t.noA;
    const R2 = t.c * L + t.noB;
    const R3 = t.supC * L + t.supCOff;
    return {
      R1: fmt(R1), R2: fmt(R2), R3: fmt(R3), unit: 'kN',
      note: `FEH with one intermediate support reference (L=${fmt(L)} m): R1=${t.c}×L+${t.noA}; R2=${t.c}×L+${t.noB}; R3=${t.supC}×L+${t.supCOff}.`,
    };
  }

  return { R1: 0, R2: 0, R3: 0, unit: 'kN', note: 'No reaction table for this model.' };
}

export function stepPitchM(): number {
  return 0.4;
}

export function getModelIdFromConfig(config: EscalatorConfig): EscalatorModelId {
  return config.modelId;
}
