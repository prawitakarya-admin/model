import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Box geometry with world-scaled UVs (1 texture tile = `tile` meters) so
 * brushed-metal streak density stays constant across every panel size.
 * `uv1` keeps the unscaled 0..1 per-face layout for the baked corner AO map.
 */
export function boxGeo(w: number, h: number, d: number, tile = 1): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const uv1 = new Float32Array(uv.count * 2);
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 verts each)
  const spans: Array<[number, number]> = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = spans[f];
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv1[idx * 2] = uv.getX(idx);
      uv1[idx * 2 + 1] = uv.getY(idx);
      uv.setXY(idx, (uv.getX(idx) * su) / tile, (uv.getY(idx) * sv) / tile);
    }
  }
  uv.needsUpdate = true;
  g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
  return g;
}

/** Plain box with default 0..1 UVs plus a uv1 copy (for AO on floors). */
export function plainBoxGeo(w: number, h: number, d: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  g.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(uv.array), 2));
  return g;
}

export function translate(g: THREE.BufferGeometry, x: number, y: number, z: number): THREE.BufferGeometry {
  g.translate(x, y, z);
  return g;
}

/** Merge a list of geometries into one draw call; disposes the inputs.
 *  Normalizes index mode + attribute sets so boxes, cylinders, tori and
 *  extrusions can always be merged safely. */
export function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const valid = parts.filter((p) => p.attributes.position.count > 0);
  if (valid.length === 0) return new THREE.BufferGeometry();
  const normalized = valid.map((g) => {
    let n = g.index ? g.toNonIndexed() : g;
    if (n !== g) g.dispose();
    if (!n.attributes.uv1 && n.attributes.uv) {
      n.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(n.attributes.uv.array), 2));
    }
    return n;
  });
  const merged = mergeGeometries(normalized, false);
  for (const p of normalized) p.dispose();
  return merged ?? new THREE.BufferGeometry();
}

/**
 * Splayed (45°) architectural jamb: trapezoid cross-section extruded vertically.
 * `side` = -1 for the left jamb, +1 for the right jamb. The narrow edge sits at
 * the door opening; the face widens outward toward the lobby at 45 degrees.
 */
export function splayJambGeo(
  openingHalf: number,
  height: number,
  faceDepth: number,
  splayWidth: number,
  side: -1 | 1,
): THREE.BufferGeometry {
  // Shape lives in (x, y) where y becomes -z after rotateX(-PI/2).
  const s = new THREE.Shape();
  const x0 = side * openingHalf; // narrow inner edge (cabin face, z = 0)
  const x1 = x0 + side * 0.045; // flat jamb land
  const x2 = x1 + side * splayWidth; // wide outer edge (lobby face)
  // z coordinates: cabin face at z=0, lobby face at z=faceDepth
  s.moveTo(x0, 0);
  s.lineTo(x1, 0);
  s.lineTo(x2, -faceDepth);
  s.lineTo(x0, -faceDepth);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); // extrusion +Z -> +Y ; shape y -> -z
  return g;
}

/** Quarter-torus return end (EN 81-70 anti-snag handrail returns). */
export function quarterReturnGeo(radius: number, tube: number): THREE.BufferGeometry {
  return new THREE.TorusGeometry(radius, tube, 10, 14, Math.PI / 2);
}

export function disposeAll(items: Array<{ dispose: () => void } | null | undefined>): void {
  for (const it of items) it?.dispose();
}

/** Deterministic PRNG so procedural textures are identical across sessions. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
