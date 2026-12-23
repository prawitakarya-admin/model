import * as THREE from 'three';
import type { Builder } from '../build/Builder';

/**
 * Floor contact-shadow strip from p0→p1 (xz). The strip is dark along the line and fades over `w` metres
 * toward `side` (+1 = left of the p0→p1 direction, -1 = right). Baked AO without post-processing.
 */
export function aoStrip(b: Builder, p0: [number, number], p1: [number, number], w: number, side: 1 | -1, y = 0.003) {
  const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
  const l = Math.hypot(dx, dz) || 1;
  const nx = (-dz / l) * side * w, nz = (dx / l) * side * w;
  const pos = new Float32Array([
    p0[0], y, p0[1], p1[0], y, p1[1], p1[0] + nx, y, p1[1] + nz,
    p0[0], y, p0[1], p1[0] + nx, y, p1[1] + nz, p0[0] + nx, y, p0[1] + nz,
  ]);
  const uv = new Float32Array(12);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  // RGBA vertex colours: black, opaque along the contact line, transparent at the far edge (no texture needed)
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0]), 4));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
  b.add('ao', g);
}

/** Contact shadow ring around a rectangular footprint (centre xz, half sizes). */
export function aoFootprint(b: Builder, cx: number, cz: number, hx: number, hz: number, w = 0.28) {
  aoStrip(b, [cx - hx, cz + hz], [cx + hx, cz + hz], w, 1);
  aoStrip(b, [cx + hx, cz - hz], [cx - hx, cz - hz], w, 1);
  aoStrip(b, [cx - hx, cz - hz], [cx - hx, cz + hz], w, 1);
  aoStrip(b, [cx + hx, cz + hz], [cx + hx, cz - hz], w, 1);
}
