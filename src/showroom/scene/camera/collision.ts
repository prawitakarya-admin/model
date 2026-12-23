/** Axis-aligned collision world shared by the orbit guard, walk mode and debug gates. */
export interface Collider {
  min: [number, number, number];
  max: [number, number, number];
  cam: boolean;
  walk: boolean;
}

const owners = new Map<string, Collider[]>();
type Box = { min: [number, number, number]; max: [number, number, number] };
const zones = new Map<string, Box[]>();
/** Extra walkable/viewable volumes beyond the room shell (lift car + doorway). */
export function setZones(owner: string, list: Box[]) { zones.set(owner, list); }
export function clearZones(owner: string) { zones.delete(owner); }
function allZones(): Box[] { const out: Box[] = []; zones.forEach((l) => out.push(...l)); return out; }
const inBox = (b: Box, p: { x: number; y: number; z: number }, pad: number) =>
  p.x > b.min[0] + pad && p.x < b.max[0] - pad && p.y > b.min[1] - 0.5 && p.y < b.max[1] - pad && p.z > b.min[2] + pad && p.z < b.max[2] - pad;
/** Box (room or zone) that contains p, used to clamp the orbit camera. */
export function containerOf(p: { x: number; y: number; z: number }): Box {
  return allZones().find((z) => inBox(z, p, 0)) ?? room;
}
let room = { min: [-7, 0, 0] as [number, number, number], max: [7, 4, 10] as [number, number, number] };

export function setColliders(owner: string, list: Collider[]) { owners.set(owner, list); }
export function clearColliders(owner: string) { owners.delete(owner); }
export function setRoom(min: [number, number, number], max: [number, number, number]) { room = { min, max }; }
export function getRoom() { return room; }
export function all(): Collider[] { const out: Collider[] = []; owners.forEach((l) => out.push(...l)); return out; }

export function inside(c: Collider, p: { x: number; y: number; z: number }, pad = 0) {
  return p.x > c.min[0] - pad && p.x < c.max[0] + pad && p.y > c.min[1] - pad && p.y < c.max[1] + pad && p.z > c.min[2] - pad && p.z < c.max[2] + pad;
}

export function insideRoom(p: { x: number; y: number; z: number }, pad = 0.02) {
  return inBox(room, p, pad) || allZones().some((z) => inBox(z, p, pad));
}

/** Slab test; returns entry distance along unit dir or Infinity. */
export function rayBox(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, c: Collider): number {
  let tmin = -Infinity, tmax = Infinity;
  const oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(dd[i]) < 1e-9) {
      if (oo[i] < c.min[i] || oo[i] > c.max[i]) return Infinity;
    } else {
      let t1 = (c.min[i] - oo[i]) / dd[i], t2 = (c.max[i] - oo[i]) / dd[i];
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return Infinity;
    }
  }
  return tmin >= 0 ? tmin : Infinity;
}

/** Nearest camera-blocking hit along a ray, ignoring boxes that contain the origin. */
export function castCam(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }): number {
  let best = Infinity;
  for (const c of all()) {
    if (!c.cam || inside(c, o)) continue;
    const t = rayBox(o, d, c);
    if (t < best) best = t;
  }
  return best;
}

/** Circle (xz) vs walk colliders that overlap the eye's height band. */
export function walkBlocked(x: number, z: number, r: number, yLo = 0.15, yHi = 1.9): boolean {
  if (!insideRoom({ x, y: 1, z }, 0)) return true;
  for (const c of all()) {
    if (!c.walk || c.max[1] < yLo || c.min[1] > yHi) continue;
    const cx = Math.max(c.min[0], Math.min(x, c.max[0]));
    const cz = Math.max(c.min[2], Math.min(z, c.max[2]));
    if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true;
  }
  return false;
}

export function insideAnyCollider(p: { x: number; y: number; z: number }) {
  return all().some((c) => c.cam && inside(c, p, -0.01));
}
