import type { CabinConfig } from '../types/sjec';
import type { CabinDims } from './hooks';

export interface CopPlacement {
  /** Center of the COP body. */
  x: number;
  y: number;
  z: number;
  /** Y rotation so the faceplate normal points into the cabin. */
  rotY: number;
  width: number;
  height: number;
  /** Inward-facing unit normal of the faceplate. */
  normal: [number, number, number];
  wall: 'front-right' | 'right';
}

/**
 * COB050 lives on the front-right return panel facing -Z; if the return is
 * narrower than 0.24 m it relocates to the right side wall near the front.
 * COB070 is a full-height column centered on the right side wall facing -X.
 */
export function getCopPlacement(config: CabinConfig, dims: CabinDims): CopPlacement {
  const { W, D, H, doorW } = dims;
  const copH = H - 0.16;
  const y = 0.1 + copH / 2;
  const returnW = (W - doorW) / 2;

  if (config.cop === 'COB070') {
    return {
      x: W / 2 - 0.014,
      y,
      z: 0,
      rotY: -Math.PI / 2,
      width: 0.24,
      height: copH,
      normal: [-1, 0, 0],
      wall: 'right',
    };
  }
  if (returnW >= 0.24) {
    return {
      x: doorW / 2 + returnW / 2,
      y,
      z: D / 2 - 0.014,
      rotY: Math.PI,
      width: 0.22,
      height: copH,
      normal: [0, 0, -1],
      wall: 'front-right',
    };
  }
  return {
    x: W / 2 - 0.014,
    y,
    z: D / 2 - 0.35,
    rotY: -Math.PI / 2,
    width: 0.22,
    height: copH,
    normal: [-1, 0, 0],
    wall: 'right',
  };
}

/** Z ranges on the right side wall occupied by the COP (handrail must clear). */
export function rightWallExclusions(config: CabinConfig, dims: CabinDims): Array<[number, number]> {
  const cop = getCopPlacement(config, dims);
  if (cop.wall !== 'right') return [];
  const half = cop.width / 2 + 0.06;
  return [[cop.z - half, cop.z + half]];
}

/** Split a rail span into segments that avoid exclusion zones. */
export function railSegments(
  start: number,
  end: number,
  exclusions: Array<[number, number]>,
): Array<[number, number]> {
  let segments: Array<[number, number]> = [[start, end]];
  for (const [a, b] of exclusions) {
    const next: Array<[number, number]> = [];
    for (const [s, e] of segments) {
      if (b <= s || a >= e) {
        next.push([s, e]);
        continue;
      }
      if (a > s + 0.18) next.push([s, a]);
      if (b < e - 0.18) next.push([b, e]);
    }
    segments = next;
  }
  return segments.filter(([s, e]) => e - s > 0.22);
}
