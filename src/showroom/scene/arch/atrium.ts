import * as THREE from 'three';
import { Builder } from '../build/Builder';
import type { WorldDef } from '../../worlds';
import { aoFootprint, aoStrip } from './aoStrip';
import { makeProfile, zOf } from '../escalator/path';

/** Multi-level atrium (mall) and metro concourse (transit). Escalator rises toward −z, centred at x = 0. */
export function buildAtrium(world: WorldDef, mats: Record<string, THREE.Material>, uv: Record<string, number>) {
  const b = new Builder(mats, uv);
  const esc = world.escalator!;
  const X = 12, Z = 16, H = world.room.max[1];
  const rise = esc.riseM;
  const prof = makeProfile(rise, esc.angleDeg);
  const zEdge = zOf(prof, prof.u3 + 0.25); // mezzanine slab edge just past the upper transition
  const halfW = esc.stepWidthM / 2 + 0.42; // escalator outer half-width
  const transit = world.id === 'transit';

  // ground slab, ceiling, outer walls
  b.box('floor', [2 * X + 0.6, 0.2, 2 * Z + 0.6], [0, -0.1, 0]);
  if (transit) b.box('ceiling', [2 * X + 0.6, 0.15, 2 * Z + 0.6], [0, H + 0.075, 0]);
  else for (const s of [-1, 1]) b.box('ceiling', [X - 2.7, 0.15, 2 * Z + 0.6], [s * (X + 3) / 2 + s * 0.15, H + 0.075, 0]); // open skylight strip
  const sideH = transit ? 4.6 : H;
  for (const s of [-1, 1]) {
    b.box('wall', [0.3, sideH, 2 * Z], [s * (X + 0.15), sideH / 2, 0], { collide: 'both' });
    if (transit) { b.box('wall', [0.3, 1.9, 2 * Z], [s * (X + 0.15), H - 0.95, 0]); b.collider([s > 0 ? X : -X - 0.3, 0, -Z], [s > 0 ? X + 0.3 : -X, H, Z]); }
  }
  b.box('wall', [2 * X + 0.6, H, 0.3], [0, H / 2, -Z - 0.15], { collide: 'both' });
  b.box('wall', [2 * X + 0.6, H, 0.3], [0, H / 2, Z + 0.15], { collide: 'both' });
  for (const [p0, p1, s] of [[[-X, -Z], [-X, Z], -1], [[X, Z], [X, -Z], -1], [[X, Z], [-X, Z], -1]] as const) {
    aoStrip(b, p0 as [number, number], p1 as [number, number], 0.5, s as 1 | -1);
  }

  // mezzanine slab (upper level) with fascia, cove and glass balustrade
  const slabD = zEdge + Z;
  b.box('floor', [2 * X, 0.36, slabD], [0, rise - 0.18, (zEdge - Z) / 2], { collide: 'cam' });
  b.box('wall', [2 * X, 0.5, 0.06], [0, rise - 0.25, zEdge + 0.03], {});
  b.box('cove', [2 * X - 0.4, 0.02, 0.03], [0, rise - 0.5, zEdge + 0.05]);
  for (const s of [-1, 1]) {
    const inner = halfW + 0.1, outer = X - 0.2, w = outer - inner, cx = s * (inner + w / 2);
    b.box('glass', [w, 1.05, 0.02], [cx, rise + 0.55, zEdge - 0.05]);
    b.box('steel', [w, 0.05, 0.07], [cx, rise + 1.08, zEdge - 0.05], { cast: true });
    b.box('darkSteel', [w, 0.06, 0.05], [cx, rise + 0.03, zEdge - 0.05]);
    for (let x = inner; x < outer; x += 1.5) b.box('steel', [0.03, 1.05, 0.03], [s * x, rise + 0.55, zEdge - 0.05]);
  }

  // structural rhythm: columns + overhead steel beams
  const colX = transit ? 9.2 : 7.6;
  for (let z = -12; z <= 12.01; z += 6) {
    for (const s of [-1, 1]) {
      if (transit) {
        b.box('accent', [0.5, H, 0.5], [s * colX, H / 2, z], { cast: true, collide: 'walk' });
        b.box('reveal', [0.52, 0.08, 0.52], [s * colX, 0.04, z]);
      } else {
        b.cyl('accent', 0.32, H, [s * colX, H / 2, z], { seg: 28, cast: true, collide: 'walk' });
        b.cyl('darkSteel', 0.4, 0.12, [s * colX, 0.06, z], { seg: 28 });
      }
      aoFootprint(b, s * colX, z, 0.35, 0.35, 0.3);
    }
    b.box('darkSteel', [2 * X, 0.55, 0.32], [0, H - 0.3, z], { cast: false });
  }

  if (!transit) {
    // skylight strip + coves
    b.box('sky', [5.6, 0.02, 2 * Z], [0, H + 1.2, 0]);
    for (let z = -Z + 1; z < Z; z += 2) b.box('darkSteel', [5.6, 0.12, 0.08], [0, H + 0.1, z]); // skylight glazing bars
    for (const s of [-1, 1]) b.box('darkSteel', [0.2, 1.2, 2 * Z], [s * 2.8, H + 0.6, 0]);
    // retail storefront bays on both long walls (ground + mezzanine)
    for (const s of [-1, 1]) {
      for (let z = -13; z <= 13; z += 4.4) {
        for (const lvl of [0, rise]) {
          const x = s * (X - 0.08);
          b.box('glass', [0.02, 2.9, 3.8], [x, lvl + 1.6, z]);
          b.box('trim', [0.12, 3.4, 0.1], [x, lvl + 1.7, z - 1.95], { cast: true });
          b.box('trim', [0.12, 0.55, 4.0], [x, lvl + 3.35, z]);
          b.box('cove', [0.02, 0.06, 3.4], [x - s * 0.07, lvl + 3.15, z]);
          b.box('shop', [0.02, 2.8, 3.7], [s * (X - 0.01), lvl + 1.55, z]); // lit shop interior behind the glass
        }
      }
    }
    // atrium seating island + planters
    b.box('trim', [3.2, 0.44, 0.9], [-4.2, 0.22, 8.8], { cast: true, collide: 'both' });
    b.box('accent', [3.24, 0.04, 0.94], [-4.2, 0.46, 8.8], { cast: true });
    aoFootprint(b, -4.2, 8.8, 1.6, 0.45);
    for (const [x, z] of [[4.6, 4.4], [-4.6, 4.4]]) {
      b.cyl('reveal', 0.55, 0.7, [x, 0.35, z], { seg: 28, cast: true, collide: 'both' });
      for (let i = 0; i < 8; i++) b.add('leaf', new THREE.IcosahedronGeometry(0.32 + (i % 3) * 0.06, 1), [x + Math.cos(i * 2.3) * 0.28, 0.95 + (i % 4) * 0.22, z + Math.sin(i * 2.3) * 0.28], { cast: true });
      aoFootprint(b, x, z, 0.55, 0.55, 0.22);
    }
  } else {
    // concourse: luminous slatted baffles, steel ribs, signage pylon
    for (let x = -X + 1; x < X; x += 0.6) b.box('ceiling', [0.08, 0.5, 2 * Z - 2], [x, H - 0.4, 0]);
    for (let z = -14; z <= 14; z += 7) b.box('cove', [2 * X - 2, 0.02, 0.4], [0, H - 0.7, z]);
    for (const s of [-1, 1]) {
      // brushed steel structural ribs cradling the escalator (portal frames)
      for (const z of [-3, 1.5]) {
        b.box('accent', [0.22, H - 0.2, 0.36], [s * (halfW + 1.3), (H - 0.2) / 2, z], { cast: true, collide: 'walk' });
        if (s > 0) b.box('accent', [2 * (halfW + 1.3) + 0.22, 0.42, 0.36], [0, H - 2.4, z], { cast: true });
      }
      // glazed wall panels w/ daylight
      b.box('sky', [0.02, H, 2 * Z], [s * (X + 4), H / 2, 0]);
      b.box('glass', [0.02, H - 6.5, 2 * Z - 1], [s * (X + 0.02), 4.6 + (H - 6.5) / 2, 0]);
      for (let z = -15; z <= 15; z += 2) b.box('darkSteel', [0.08, H - 6.5, 0.08], [s * (X + 0.02), 4.6 + (H - 6.5) / 2, z]);
    }
    // signage pylon (dark with yellow wayfinding band)
    const px = -3.0, pz = 10.6;
    b.box('trim', [1.3, 3.2, 0.5], [px, 1.6, pz], { cast: true, collide: 'both' });
    b.box('yellow', [1.32, 0.42, 0.52], [px, 2.85, pz], {});
    for (let i = 0; i < 3; i++) b.box('cove', [0.8 - i * 0.18, 0.07, 0.01], [px - 0.1 + i * 0.09, 2.2 - i * 0.28, pz + 0.255]);
    b.box('yellow', [0.22, 0.22, 0.01], [px + 0.42, 2.2, pz + 0.255]);
    aoFootprint(b, px, pz, 0.65, 0.25);
    // tactile guide line toward escalator
    b.box('yellow', [0.3, 0.004, 6], [1.6, 0.002, 11.8]);
  }
  return b;
}
