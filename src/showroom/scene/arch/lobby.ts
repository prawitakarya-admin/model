import * as THREE from 'three';
import { Builder } from '../build/Builder';
import type { WorldDef } from '../../worlds';
import { aoFootprint, aoStrip } from './aoStrip';

export const DOOR_H = (w: WorldDef) => (w.id === 'cargo' ? 2.4 : w.id === 'hospital' ? 2.2 : 2.1);
export const DUMMY_X = (w: WorldDef) => (w.id === 'cargo' ? 0 : 3.25);

/**
 * Elevator lobby architecture for office / hospital / hotel / cargo.
 * Portal wall face is z = 0, lobby spans z 0…10.5, x −7…7. Everything static is merged by material.
 */
export function buildLobby(world: WorldDef, mats: Record<string, THREE.Material>, uv: Record<string, number>) {
  const b = new Builder(mats, uv);
  const el = world.elevator!;
  const H = world.room.max[1];
  const X = 7, Z = 10.5;
  const doorW = el.car.doorW;
  const doorH = DOOR_H(world);
  const dummies = world.id === 'cargo' ? [] : [-DUMMY_X(world), DUMMY_X(world)];
  const id = world.id;

  // ── slab & ceiling (never cast shadows; ceiling only receives) ──
  b.box('floor', [2 * X + 0.6, 0.2, Z + 0.6], [0, -0.1, Z / 2], {});
  b.box('ceiling', [2 * X + 0.6, 0.12, Z + 0.6], [0, H + 0.06, Z / 2]);

  // ── portal wall with openings (material "core" fades in X-ray) ──
  const openings = [{ x: 0, w: doorW }, ...dummies.map((x) => ({ x, w: 0.9 }))].sort((a, b2) => a.x - b2.x);
  let cursor = -X;
  for (const o of openings) {
    const l = o.x - o.w / 2;
    if (l > cursor) b.box('core', [l - cursor, H, 0.3], [(cursor + l) / 2, H / 2, -0.15], { collide: 'both' });
    b.box('core', [o.w, H - doorH, 0.3], [o.x, (H + doorH) / 2, -0.15], { collide: 'cam' });
    cursor = o.x + o.w / 2;
  }
  b.box('core', [X - cursor, H, 0.3], [(cursor + X) / 2, H / 2, -0.15], { collide: 'both' });

  // ── architraves: two-step bevelled frames grounded at y = 0, plus extruded multi-groove sills ──
  const portalMat = id === 'cargo' ? 'darkSteel' : id === 'hotel' ? 'accent' : 'steel';
  for (const o of openings) {
    const w = o.w;
    for (const s of [-1, 1]) {
      b.bevel(portalMat, [0.16, doorH + 0.16, 0.06], [o.x + s * (w / 2 + 0.08), (doorH + 0.16) / 2, 0.03], 0.012, { cast: true });
      b.bevel(portalMat, [0.07, doorH + 0.07, 0.05], [o.x + s * (w / 2 + 0.035), (doorH + 0.07) / 2, 0.075], 0.01, {});
      aoStrip(b, [o.x + s * (w / 2 + 0.16) + (s > 0 ? 0 : 0), 0.0], [o.x + s * (w / 2 + 0.16), 0.11], 0.16, s > 0 ? 1 : -1);
    }
    b.bevel(portalMat, [w + 0.32, 0.16, 0.06], [o.x, doorH + 0.08, 0.03], 0.012, { cast: true });
    b.bevel(portalMat, [w + 0.14, 0.07, 0.05], [o.x, doorH + 0.035, 0.075], 0.01, {});
    // sill: aluminium plate with 4 machined grooves, flush with floor
    b.box('steel', [w + 0.3, 0.014, 0.14], [o.x, 0.007, 0.05]);
    for (let g = 0; g < 4; g++) b.box('reveal', [w + 0.26, 0.004, 0.008], [o.x, 0.0145, 0.0 + 0.018 + g * 0.028]);
    aoStrip(b, [o.x + w / 2 + 0.16, 0.12], [o.x - w / 2 - 0.16, 0.12], 0.32, -1);
  }
  // closed landing doors of the neighbouring cars (static)
  for (const x of dummies) {
    b.box('steel', [0.448, doorH - 0.01, 0.035], [x - 0.226, doorH / 2, -0.04]);
    b.box('steel', [0.448, doorH - 0.01, 0.035], [x + 0.226, doorH / 2, -0.04]);
    b.box('reveal', [0.006, doorH - 0.02, 0.04], [x, doorH / 2, -0.035]);
    b.box('reveal', [0.9, 0.24, 0.12], [x, doorH + 0.12, -0.12]);
  }

  // hall fixtures on the portal wall: FOB340 hall station (right of the live car) + DZD-1 lantern above it
  const fx = doorW / 2 + 0.42;
  b.bevel('steel', [0.13, 0.32, 0.016], [fx, 1.22, 0.008], 0.012, {});
  b.box('reveal', [0.1, 0.056, 0.004], [fx, 1.32, 0.016]);
  for (const y of [1.2, 1.14]) b.cyl('darkSteel', 0.016, 0.01, [fx, y, 0.017], { rot: [Math.PI / 2, 0, 0], seg: 20 });
  b.bevel('steel', [0.3, 0.15, 0.012], [0, doorH + 0.34, 0.006], 0.01, {});

  // ── side & front walls ──
  const glazedRight = id === 'office' || id === 'hospital' || id === 'hotel';
  b.box('wall', [0.3, H, Z], [-X - 0.15, H / 2, Z / 2], { collide: 'both' });
  b.box('wall', [2 * X + 0.6, H, 0.3], [0, H / 2, Z + 0.15], { collide: 'both' });
  if (!glazedRight) b.box('wall', [0.3, H, Z], [X + 0.15, H / 2, Z / 2], { collide: 'both' });

  // 10 mm recessed shadow-gap skirting + floor AO on every wall base
  const skirt = (p0: [number, number], p1: [number, number], side: 1 | -1) => aoStrip(b, p0, p1, 0.42, side);
  b.box('reveal', [0.012, 0.07, Z], [-X + 0.006, 0.035, Z / 2]);
  b.box('reveal', [2 * X, 0.07, 0.012], [0, 0.035, Z - 0.006]);
  b.box('reveal', [2 * X, 0.07, 0.012], [0, 0.035, 0.006]);
  skirt([-X, 0], [-X, Z], -1);
  skirt([X, Z], [-X, Z], -1);
  skirt([-X, 0.0], [X, 0.0], -1);

  // ── curtain wall with daylight backdrop ──
  if (glazedRight) {
    const mull = id === 'hotel' ? 'accent' : id === 'hospital' ? 'darkSteel' : 'accent';
    const sillH = id === 'hospital' ? 0.9 : 0;
    b.box('sky', [0.02, H + 6, Z + 18], [X + 6, H / 2 + 1, Z / 2], {});
    b.box('glass', [0.02, H - sillH, Z], [X + 0.02, sillH + (H - sillH) / 2, Z / 2]);
    b.collider([X, 0, 0], [X + 0.3, H, Z]);
    if (sillH) b.box('wall', [0.3, sillH, Z], [X + 0.15, sillH / 2, Z / 2]);
    for (let z = 0; z <= Z + 0.01; z += 1.5) b.box(mull, [0.08, H, 0.06], [X + 0.02, H / 2, z], { cast: true });
    b.box(mull, [0.08, 0.06, Z], [X + 0.02, 2.75, Z / 2], { cast: true });
    b.box(mull, [0.14, 0.1, Z], [X - 0.02, H - 0.05, Z / 2]);
    skirt([X, 0], [X, Z], 1);
  }

  // ── per-world identity ──
  if (id === 'office') {
    // fluted limestone columns half-engaged in the west wall
    for (const z of [2.6, 5.6, 8.6]) {
      b.cyl('wall', 0.34, H, [-X + 0.12, H / 2, z], { seg: 28, cast: true, collide: 'both' });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        b.box('reveal', [0.012, H - 0.3, 0.012], [-X + 0.12 + Math.cos(a) * 0.338, H / 2, z + Math.sin(a) * 0.338]);
      }
      b.cyl('accent', 0.37, 0.06, [-X + 0.12, 0.03, z], { seg: 28 });
      aoFootprint(b, -X + 0.12, z, 0.37, 0.37, 0.22);
    }
    // limestone panel joints on west wall
    for (let z = 1.2; z < Z; z += 1.2) b.box('reveal', [0.006, H - 0.2, 0.008], [-X + 0.003, H / 2, z]);
    // linear cove troughs
    for (let z = 1.1; z < Z; z += 1.35) {
      b.box('reveal', [2 * X - 1.4, 0.02, 0.2], [0, H - 0.01, z]);
      b.box('cove', [2 * X - 1.6, 0.01, 0.06], [0, H - 0.025, z]);
    }
    // stone reception desk with bronze band
    b.box('core', [2.8, 1.05, 0.8], [-4.4, 0.525, 6.6], { cast: true, collide: 'both' });
    b.box('accent', [2.84, 0.06, 0.84], [-4.4, 1.08, 6.6], { cast: true });
    b.box('reveal', [2.82, 0.04, 0.82], [-4.4, 0.03, 6.6]);
    aoFootprint(b, -4.4, 6.6, 1.4, 0.4);
    // walnut bench by the glass
    bench(b, 5.2, 5.0, 'trim');
    planter(b, 5.6, 8.6, 0.5);
    planter(b, -5.9, 0.9, 0.42);
  }

  if (id === 'hospital') {
    // continuous stainless bumper rails (both long walls)
    for (const x of [-X + 0.07, X - 0.07]) {
      b.box('steel', [0.05, 0.14, Z - 0.4], [x, 0.95, Z / 2], { cast: false });
      b.box('trim', [0.03, 0.2, Z - 0.4], [x * 0.999, 0.25, Z / 2]);
    }
    // wipe-clean HPL wall protection panels (lower 1.2 m) with joints, west wall + front wall
    b.box('panel', [0.02, 1.15, Z - 0.3], [-X + 0.01, 0.7, Z / 2]);
    for (let z = 1.2; z < Z; z += 1.2) b.box('reveal', [0.024, 1.15, 0.006], [-X + 0.012, 0.7, z]);
    b.box('panel', [2 * X - 0.3, 1.15, 0.02], [0, 0.7, Z - 0.01]);
    // double-leaf glazed corridor doors in the front wall with push plates
    b.box('darkSteel', [2.0, 2.3, 0.08], [-3.6, 1.15, Z - 0.04]);
    b.box('glass', [0.86, 1.9, 0.02], [-4.07, 1.2, Z - 0.09]);
    b.box('glass', [0.86, 1.9, 0.02], [-3.13, 1.2, Z - 0.09]);
    b.box('accent', [1.9, 0.22, 0.02], [-3.6, 2.6, Z - 0.09]);
    // ward signage above the lift lobby
    b.box('accent', [2.4, 0.32, 0.03], [-3.6, 3.1, -0.02 + 0.04]);
    // floor wayfinding strip toward the bed lift
    b.box('accent', [0.16, 0.004, Z - 1.4], [-0.9, 0.002, Z / 2 + 0.6]);
    b.box('accent', [0.9, 0.004, 0.16], [-0.45, 0.002, 1.2]);
    // recessed wide-corridor troffers
    for (let z = 1.6; z < Z; z += 2.0) for (const x of [-3.2, 0, 3.2]) {
      b.box('reveal', [1.32, 0.02, 0.72], [x, H - 0.01, z]);
      b.box('cove', [1.2, 0.01, 0.6], [x, H - 0.022, z]);
    }
    // waiting seats along the west wall
    for (let i = 0; i < 4; i++) {
      b.box('accent', [0.5, 0.06, 0.5], [-X + 0.5, 0.46, 3.2 + i * 0.6], { cast: true });
      b.box('accent', [0.5, 0.5, 0.05], [-X + 0.26, 0.72, 3.2 + i * 0.6], { cast: true });
    }
    b.box('darkSteel', [0.04, 0.44, 2.4], [-X + 0.5, 0.22, 4.1], { cast: true });
    b.collider([-X, 0, 2.8], [-X + 0.8, 1.0, 5.4]);
    aoFootprint(b, -X + 0.5, 4.1, 0.28, 1.25);
    planter(b, 5.8, 1.0, 0.36);
  }

  if (id === 'hotel') {
    // vertical walnut slats on the west wall over warm stone, grazed by a cove
    for (let z = 0.4; z < Z; z += 0.18) b.box('core', [0.05, H - 0.5, 0.09], [-X + 0.03, (H - 0.5) / 2 + 0.12, z], { cast: false });
    b.box('cove', [0.02, 0.02, Z], [-X + 0.12, H - 0.32, Z / 2]);
    // dark ceiling with perimeter cove
    b.box('cove', [2 * X - 0.6, 0.01, 0.05], [0, H - 0.08, 0.5]);
    b.box('cove', [2 * X - 0.6, 0.01, 0.05], [0, H - 0.08, Z - 0.5]);
    b.box('trim', [2 * X - 0.4, 0.14, 0.3], [0, H - 0.07, 0.25]);
    // console + vase, two lounge chairs
    b.box('accent', [2.0, 0.05, 0.5], [-4.8, 0.82, 4.6], { cast: true });
    b.box('core', [1.9, 0.78, 0.4], [-4.8, 0.4, 4.6], { cast: true, collide: 'both' });
    aoFootprint(b, -4.8, 4.6, 0.95, 0.2);
    b.cyl('trim', 0.14, 0.5, [-4.3, 1.1, 4.6], { seg: 20, rTop: 0.07, cast: true });
    for (const z of [6.4, 8.0]) {
      b.box('trim', [0.8, 0.42, 0.8], [5.0, 0.21, z], { cast: true, collide: 'both' });
      b.box('trim', [0.8, 0.5, 0.14], [5.33, 0.62, z], { rot: [0, Math.PI / 2, 0], cast: true });
      aoFootprint(b, 5.0, z, 0.4, 0.4, 0.2);
    }
    planter(b, 5.8, 1.1, 0.42);
  }

  if (id === 'cargo') {
    // roller shutter dock door in the east wall, half open
    for (let y = 2.6; y < 4.6; y += 0.08) b.box('darkSteel', [0.06, 0.07, 3.6], [X - 0.05, y, 5.6]);
    b.box('sky', [0.02, 2.6, 3.6], [X + 3, 1.3, 5.6]);
    b.box('yellow', [0.1, 0.12, 3.8], [X - 0.08, 0.06, 5.6]);
    // reinforced concrete beams and high-bay fixtures
    for (let z = 1.5; z < Z; z += 3) {
      b.box('shaft', [2 * X, 0.5, 0.35], [0, H - 0.25, z], { cast: false });
      for (const x of [-3.5, 3.5]) {
        b.cyl('darkSteel', 0.28, 0.24, [x, H - 0.72, z + 1.5], { seg: 24, rTop: 0.12 });
        b.cyl('cove', 0.26, 0.01, [x, H - 0.845, z + 1.5], { seg: 24 });
      }
    }
    for (let x = -X + 1.2; x < X; x += 2.4) b.box('reveal', [0.006, H - 0.6, 0.008], [x, H / 2, -0.001]);
    // epoxy markings: hatched no-park zone in front of the car + walkway lines
    b.box('yellow', [3.2, 0.003, 0.1], [0, 0.0015, 2.3]);
    b.box('yellow', [0.1, 0.003, 2.3], [-1.6, 0.0015, 1.15]);
    b.box('yellow', [0.1, 0.003, 2.3], [1.6, 0.0015, 1.15]);
    for (let i = 0; i < 8; i++) b.box('yellow', [0.08, 0.003, 0.7], [-1.3 + i * 0.37, 0.0016, 1.2], { rot: [0, 0.6, 0] });
    for (const x of [-X + 1.6, X - 1.6]) b.box('yellow', [0.1, 0.003, Z - 1], [x, 0.0015, Z / 2 + 0.5]);
    // painted steel safety bollards
    for (const x of [-2.2, 2.2, -3.6, 3.6]) {
      b.cyl('yellow', 0.1, 1.0, [x, 0.5, 1.9], { seg: 18, cast: true, collide: 'both' });
      b.cyl('rubber', 0.101, 0.06, [x, 0.8, 1.9], { seg: 18 });
      aoFootprint(b, x, 1.9, 0.1, 0.1, 0.16);
    }
    // pallet stack
    for (let i = 0; i < 3; i++) b.box('trim', [1.2, 0.14, 1.0], [-5.2, 0.07 + i * 0.15, 8.6], { cast: true });
    b.box('accent', [1.1, 0.8, 0.9], [-5.2, 0.85, 8.6], { cast: true, collide: 'both' });
    aoFootprint(b, -5.2, 8.6, 0.6, 0.5);
  }

  return b;
}

function bench(b: Builder, x: number, z: number, mat: string) {
  b.box(mat, [0.55, 0.08, 2.0], [x, 0.42, z], { cast: true, collide: 'both' });
  b.box('reveal', [0.4, 0.36, 1.8], [x, 0.19, z], { cast: true });
  aoFootprint(b, x, z, 0.27, 1.0, 0.2);
}

function planter(b: Builder, x: number, z: number, r: number) {
  b.cyl('reveal', r, 0.62, [x, 0.31, z], { seg: 24, cast: true, collide: 'both' });
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const g = new THREE.IcosahedronGeometry(r * (0.55 + (i % 3) * 0.12), 1);
    b.add('leaf', g, [x + Math.cos(a) * r * 0.45, 0.85 + (i % 4) * 0.18, z + Math.sin(a) * r * 0.45], { cast: true });
  }
  aoFootprint(b, x, z, r, r, 0.2);
}
