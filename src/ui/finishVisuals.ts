import type { CSSProperties } from 'react';
import type {
  ButtonCode,
  CopCode,
  DisplayCode,
  DoorTypeCode,
} from '../types/sjec';

/**
 * Presentation palettes for the 3D finishes. These are UI-only swatch
 * renderings aligned with the official SJEC finish codes, labels and
 * generators; the Three.js scene renders the full procedural PBR materials
 * independently.
 */

const WALL_BG: Record<string, string> = {
  'HS-001':
    'repeating-linear-gradient(90deg, rgba(255,255,255,.22) 0 2px, rgba(0,0,0,.05) 2px 4px), linear-gradient(135deg, #aeb5bc 0%, #eef0f2 45%, #b8bfc6 100%)',
  'HS-002':
    'linear-gradient(120deg, #9fa7ae 0%, #f8f9fa 30%, #c2c8ce 55%, #ffffff 78%, #aab1b8 100%)',
  'ES-002':
    'repeating-linear-gradient(60deg, rgba(255,255,255,.28) 0 2px, transparent 2px 7px), linear-gradient(135deg, #9ba3ac 0%, #d3d8dd 50%, #a6aeb6 100%)',
  'ES-003':
    'repeating-linear-gradient(90deg, rgba(255,255,255,.25) 0 2px, rgba(0,0,0,.06) 2px 7px), linear-gradient(135deg, #98a1aa 0%, #c7cdd3 50%, #a3abb3 100%)',
  'TI-DARK':
    'linear-gradient(135deg, #1e2227 0%, #4a5058 45%, #252a30 100%)',
  'TI-BRONZE':
    'linear-gradient(120deg, #5a3f2d 0%, #b98c66 35%, #7b583f 58%, #d2a67c 80%, #654630 100%)',
  'TI-GOLD':
    'linear-gradient(120deg, #8f6a2c 0%, #e0bd70 35%, #a47d3a 58%, #f0d391 80%, #96702f 100%)',
  'TI-GOLD-ET':
    'repeating-linear-gradient(60deg, rgba(255,255,255,.22) 0 2px, transparent 2px 7px), linear-gradient(120deg, #b08a42 0%, #f2d899 40%, #c6a257 65%, #f4dfa8 100%)',
  FM088:
    'repeating-linear-gradient(90deg, rgba(0,0,0,.12) 0 1px, transparent 1px 6px), linear-gradient(120deg, #5f3b24 0%, #966437 45%, #6e472b 70%, #a47243 100%)',
  FM102:
    'repeating-linear-gradient(90deg, rgba(0,0,0,.12) 0 1px, rgba(255,255,255,.65) 1px 4px, rgba(0,0,0,.09) 4px 5px), linear-gradient(135deg, #ecebe6 0%, #faf9f5 55%, #dedcd6 100%)',
  RAL7035:
    'linear-gradient(135deg, #b9bec2 0%, #dfe2e4 52%, #c2c7ca 100%)',
};

const CEILING_BG: Record<string, string> = {
  'SC-101':
    'linear-gradient(135deg, #a9b0b7 0%, #d9dde1 45%, #9ba2a9 100%)',
  'SC-104':
    'linear-gradient(135deg, #b9c0c6 0%, #e2e6e9 45%, #a9b1b8 100%)',
  'SC-112':
    'linear-gradient(135deg, #b5bcc3 0%, #dde1e5 45%, #a5adb5 100%)',
  'SC-202':
    'linear-gradient(135deg, #24292f 0%, #4b535c 48%, #1e2227 100%)',
  'SC-203':
    'linear-gradient(135deg, #b0b8c0 0%, #eef1f4 42%, #c4cbd2 68%, #9ca4ad 100%)',
  'SC-503':
    'linear-gradient(135deg, #22262b 0%, #454c54 48%, #1b1f24 100%)',
};

const FLOOR_BG: Record<string, string> = {
  BN2031:
    'repeating-linear-gradient(90deg, rgba(0,0,0,.11) 0 1px, transparent 1px 25%), repeating-linear-gradient(0deg, rgba(0,0,0,.11) 0 1px, transparent 1px 50%), linear-gradient(135deg, #b4b7b3 0%, #cdd0cc 55%, #aeb2ae 100%)',
  BN2038:
    'repeating-linear-gradient(90deg, rgba(255,255,255,.12) 0 1px, transparent 1px 25%), repeating-linear-gradient(0deg, rgba(255,255,255,.12) 0 1px, transparent 1px 50%), linear-gradient(135deg, #565b60 0%, #70767c 55%, #4c5156 100%)',
  'DP-001':
    'linear-gradient(135deg, #d8ccb2 0%, #e8dfc9 50%, #d2c4a8 100%)',
  'DP-004':
    'repeating-linear-gradient(115deg, rgba(120,126,132,.16) 0 2px, transparent 2px 13px), linear-gradient(135deg, #dfe2e1 0%, #f5f6f5 48%, #d6d9d8 100%)',
  'DS-007':
    'linear-gradient(135deg, #d3d3cf 0%, #eeeeea 50%, #cdcdc8 100%)',
  'DS-010':
    'linear-gradient(135deg, #d9d8d4 0%, #f1f0ec 50%, #d2d1cd 100%)',
  'FL-103':
    'repeating-linear-gradient(115deg, rgba(120,85,55,.12) 0 2px, transparent 2px 15px), linear-gradient(135deg, #bfa57c 0%, #ddc9a4 50%, #b79c72 100%)',
};

const STAINLESS =
  'linear-gradient(180deg, #f5f6f7 0%, #b2b9c0 52%, #e3e6e9 100%)';

const HANDRAIL_BG: Record<string, string> = {
  'HC-001': STAINLESS,
  'HC-002': STAINLESS,
  'HC-003':
    'linear-gradient(180deg, #eef0f2 0%, #a2aab2 52%, #dadde0 100%)',
  'HC-102': STAINLESS,
  'HC-104': STAINLESS,
};

const COP_BG: Record<CopCode, string> = {
  COB050: 'linear-gradient(135deg, #16191e 0%, #3f4650 55%, #22262c 100%)',
  COB070: 'linear-gradient(135deg, #181b20 0%, #4a525d 55%, #22262c 100%)',
};

const DISPLAY_BG: Record<DisplayCode, string> = {
  'segment-led':
    'linear-gradient(135deg, #1b1d20 0%, #2a2d31 55%, #15171a 100%)',
  'dot-matrix':
    'linear-gradient(135deg, #20262a 0%, #171b1e 55%, #0f1214 100%)',
  'lcd-10':
    'linear-gradient(135deg, #1f2933 0%, #324150 55%, #17202a 100%)',
};

/** Short human labels shown instead of raw display slugs in the UI. */
export const DISPLAY_CODES: Record<DisplayCode, string> = {
  'segment-led': 'SEG-LED',
  'dot-matrix': 'DOT-MX',
  'lcd-10': '10″ TFT',
};

const BUTTON_BG: Record<ButtonCode, string> = {
  BC001:
    'linear-gradient(135deg, #f2f4f5 0%, #c1c7cd 55%, #e8ebee 100%)',
  BS001:
    'linear-gradient(135deg, #dfe3e6 0%, #a8b0b8 55%, #eef0f2 100%)',
};

const DOOR_BG: Record<DoorTypeCode, string> = {
  'CO-NARROW':
    'linear-gradient(135deg, #b9bec4 0%, #f0f1f2 45%, #9ca3aa 100%)',
  'CO-SPLAY':
    'linear-gradient(135deg, #b9bec4 0%, #f0f1f2 45%, #9ca3aa 100%)',
  'SO-NARROW':
    'linear-gradient(135deg, #b9bec4 0%, #f0f1f2 45%, #9ca3aa 100%)',
};

const FALLBACK = 'linear-gradient(135deg, #c7cbd0 0%, #f1f2f3 100%)';

function looksLikeCssColor(value: string | undefined): value is string {
  if (!value) return false;
  const v = value.trim();
  return (
    v.startsWith('#') ||
    v.startsWith('rgb') ||
    v.startsWith('hsl') ||
    v.startsWith('linear-gradient') ||
    v.startsWith('radial-gradient') ||
    v.startsWith('repeating-linear-gradient')
  );
}

export type FinishKind =
  | 'wall'
  | 'ceiling'
  | 'floor'
  | 'handrail'
  | 'cop'
  | 'display'
  | 'button'
  | 'door';

export function finishBg(
  kind: FinishKind,
  code: string,
  fallbackColor?: string,
): string {
  let table: Record<string, string> = WALL_BG;
  switch (kind) {
    case 'wall':
      table = WALL_BG;
      break;
    case 'ceiling':
      table = CEILING_BG;
      break;
    case 'floor':
      table = FLOOR_BG;
      break;
    case 'handrail':
      table = HANDRAIL_BG;
      break;
    case 'cop':
      table = COP_BG;
      break;
    case 'display':
      table = DISPLAY_BG;
      break;
    case 'button':
      table = BUTTON_BG;
      break;
    case 'door':
      table = DOOR_BG;
      break;
  }
  const mapped = table[code];
  if (mapped) return mapped;
  if (looksLikeCssColor(fallbackColor)) return fallbackColor;
  return FALLBACK;
}

export function swatchStyle(
  kind: FinishKind,
  code: string,
  fallbackColor?: string,
): CSSProperties {
  return { background: finishBg(kind, code, fallbackColor) };
}
