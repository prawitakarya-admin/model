import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useShowroom } from '../../store';
import { Builder } from '../build/Builder';
import { clearColliders, setColliders, type Collider } from '../camera/collision';
import { makeProfile, zOf, type Profile } from './path';
import { stripeTexture } from '../build/textures';

const PITCH = 0.4; // step / pallet pitch along the working line (m)
const SPEED = 0.5; // m/s, handrail synchronised

interface UnitProps {
  id: string;
  rise: number;
  angleDeg: number;
  width: number;
  x: number;
  walkLength?: number;
  mats: Record<string, THREE.Material>;
  clad: string;
}

/** Local (u, y) → world (x, y, z) for a profile. */
const W = (p: Profile, x: number, u: number, y: number) => new THREE.Vector3(x, y, zOf(p, u));

/** Vertical band following the profile: x fixed, y from y(u)+lo to y(u)+hi, thickness t. */
function band(p: Profile, x: number, lo: number, hi: number, u0: number, u1: number, t: number) {
  const s = new THREE.Shape();
  const n = 80;
  for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n; const y = p.yAt(u) + lo; i === 0 ? s.moveTo(u, y) : s.lineTo(u, y); }
  for (let i = n; i >= 0; i--) { const u = u0 + ((u1 - u0) * i) / n; s.lineTo(u, p.yAt(u) + hi); }
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -t / 2);
  g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2)); // shape x(u) → −z, extrude → +x
  g.translate(x, 0, p.u3 / 2);
  return g;
}

/** Horizontal ribbon following the profile between x0 and x1 at y(u)+dy. */
function ribbon(p: Profile, x0: number, x1: number, dy: number, u0: number, u1: number, up = true) {
  const n = 80, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = u0 + ((u1 - u0) * i) / n, y = p.yAt(u) + dy, z = zOf(p, u);
    pos.push(x0, y, z, x1, y, z);
    if (i < n) { const a = i * 2; up ? idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Glass balustrade outline with 180° newel ends (radius r) around (uA, top-r) and (uB, rise+top-r). */
function balustradeShape(p: Profile, uA: number, uB: number, base: number, top: number, r: number) {
  const s = new THREE.Shape();
  const n = 90;
  for (let i = 0; i <= n; i++) { const u = uA + ((uB - uA) * i) / n; i === 0 ? s.moveTo(u, p.yAt(u) + base) : s.lineTo(u, p.yAt(u) + base); }
  const cyB = p.yAt(uB) + top - r;
  for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 16; s.lineTo(uB + Math.cos(a) * r, cyB + Math.sin(a) * r); }
  for (let i = n; i >= 0; i--) { const u = uA + ((uB - uA) * i) / n; s.lineTo(u, p.yAt(u) + top); }
  const cyA = p.yAt(uA) + top - r;
  for (let i = 0; i <= 16; i++) { const a = Math.PI / 2 + (Math.PI * i) / 16; s.lineTo(uA + Math.cos(a) * r, cyA + Math.sin(a) * r); }
  return s;
}

function handrailCurve(p: Profile, x: number, uA: number, uB: number, top: number, r: number) {
  const pts: THREE.Vector3[] = [];
  const cyA = p.yAt(uA) + top - r, cyB = p.yAt(uB) + top - r;
  for (let i = 0; i <= 20; i++) { const a = -Math.PI / 2 - (Math.PI * i) / 20; pts.push(W(p, x, uA + Math.cos(a) * r, cyA + Math.sin(a) * r)); }
  const n = 160;
  for (let i = 1; i < n; i++) { const u = uA + ((uB - uA) * i) / n; pts.push(W(p, x, u, p.yAt(u) + top)); }
  for (let i = 0; i <= 20; i++) { const a = Math.PI / 2 - (Math.PI * i) / 20; pts.push(W(p, x, uB + Math.cos(a) * r, cyB + Math.sin(a) * r)); }
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}

let stripe: THREE.CanvasTexture | null = null;
let railMat: THREE.MeshStandardMaterial | null = null;
let railDriver: string | null = null; // only one unit advances the shared stripe

function EscalatorUnit({ id, rise, angleDeg, width, x, walkLength, mats, clad }: UnitProps) {
  const invalidate = useThree((s) => s.invalidate);
  const running = useShowroom((s) => s.running);
  const walk = angleDeg === 0;
  const prof = useMemo(() => makeProfile(rise, angleDeg, 1.5, 2.7, walk ? 1.0 : 1.2, walkLength ?? 18), [rise, angleDeg, walk, walkLength]);
  const half = width / 2;
  const uA = -prof.flat - 0.15, uB = prof.u3 + prof.flat + 0.15;
  const sLo = prof.flat * 0.4, sHi = prof.length - prof.flat * 0.4;
  const count = Math.ceil((sHi - sLo) / PITCH) + 3;

  const local = useMemo(() => {
    stripe ??= stripeTexture();
    railMat ??= new THREE.MeshStandardMaterial({ color: '#ffffff', map: stripe, roughness: 0.55, metalness: 0 });
    return {
      step: new THREE.MeshStandardMaterial({ color: walk ? '#9aa0a6' : '#7d8389', metalness: 0.85, roughness: 0.42 }),
      edge: new THREE.MeshStandardMaterial({ color: '#f0c21a', roughness: 0.5 }),
      rail: railMat,
      tex: stripe,
    };
  }, [walk]);
  useEffect(() => () => { local.step.dispose(); local.edge.dispose(); }, [local]);

  // instanced step/pallet geometry: tread (+ cleated riser for escalators), yellow demarcation edges
  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    const tread = new THREE.BoxGeometry(width, 0.03, PITCH - (walk ? 0.006 : 0.004));
    tread.translate(0, -0.015, (PITCH) / 2);
    parts.push(tread);
    if (!walk) {
      const riser = new THREE.BoxGeometry(width, 0.24, 0.02);
      riser.translate(0, -0.135, PITCH - 0.03);
      parts.push(riser);
      // cleats on the tread (grooves read as ribs)
      for (let i = -half + 0.03; i < half; i += 0.05) { const c = new THREE.BoxGeometry(0.012, 0.006, PITCH - 0.02); c.translate(i, 0.002, PITCH / 2); parts.push(c); }
    }
    const steps = mergeGeometries(parts.map((g) => g.toNonIndexed()), false)!;
    const e: THREE.BufferGeometry[] = [];
    if (!walk) {
      const front = new THREE.BoxGeometry(width, 0.008, 0.04); front.translate(0, 0.004, 0.02); e.push(front);
      for (const s of [-1, 1]) { const side = new THREE.BoxGeometry(0.035, 0.008, PITCH - 0.02); side.translate(s * (half - 0.018), 0.004, PITCH / 2); e.push(side); }
    } else {
      const strip = new THREE.BoxGeometry(width, 0.004, 0.01); strip.translate(0, 0.001, 0.005); e.push(strip);
    }
    const edges = mergeGeometries(e.map((g) => g.toNonIndexed()), false)!;
    return { steps, edges };
  }, [width, half, walk]);

  // static merged body: cladding, skirt, decking, glass balustrade, combs, landing plates
  const body = useMemo(() => {
    const b = new Builder({ ...mats });
    for (const s of [-1, 1]) {
      const xs = x + s * (half + 0.02), xo = x + s * (half + 0.42), xg = x + s * (half + 0.15);
      b.add('steel', band(prof, xs, -0.3, 0.1, uA + 0.1, uB - 0.1, 0.012));
      b.add(clad, band(prof, xo, walk ? -0.35 : -1.05, 0.14, uA, uB, 0.04), [0, 0, 0], { cast: true });
      b.add('steel', ribbon(prof, Math.min(xs, xo), Math.max(xs, xo), 0.1, uA, uB, s > 0));
      b.add('darkSteel', ribbon(prof, Math.min(xo, xo + s * 0.02), Math.max(xo, xo + s * 0.02), 0.14, uA, uB, s > 0));
      const shape = balustradeShape(prof, uA, uB, 0.12, 0.98, 0.3);
      const glass = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 4 });
      glass.translate(0, 0, -0.006);
      glass.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2));
      glass.translate(xg, 0, prof.u3 / 2);
      b.add('glass', glass);
      b.add('steel', band(prof, xg, 0.1, 0.16, uA, uB, 0.05));
    }
    if (!walk) b.add(clad, ribbon(prof, x - half - 0.42, x + half + 0.42, -1.05, uA, uB, false), [0, 0, 0], { cast: true });
    // comb plates (yellow) with teeth meshing into the cleats, and floor plates
    const combs: Array<[number, number, 1 | -1]> = [[-prof.flat * 0.6, 0, 1], [prof.u3 + prof.flat * 0.6, prof.rise, -1]];
    for (const [u, y, dir] of combs) {
      const z = zOf(prof, u);
      b.box('yellow', [width + 0.02, 0.022, 0.16], [x, y + 0.011, z + dir * 0.08]);
      for (let i = -half + 0.03; i < half; i += 0.05) b.box('yellow', [0.008, 0.012, 0.07], [x + i, y + 0.004, z - dir * 0.03]);
      const len = 1.5;
      b.box('steel', [width + 0.86, 0.016, len], [x, y + 0.008, z + dir * (0.16 + len / 2)]);
      for (let k = 0; k < 6; k++) b.box('reveal', [width + 0.8, 0.003, 0.006], [x, y + 0.017, z + dir * (0.25 + k * 0.24)]);
    }
    const group = b.build(`esc-${id}`);
    // colliders: stair-stepped chunks of the unit body
    const cols: Collider[] = [];
    const chunks = walk ? 1 : 7;
    for (let i = 0; i < chunks; i++) {
      const u0 = uA - 0.3 + ((uB - uA + 0.6) * i) / chunks, u1 = uA - 0.3 + ((uB - uA + 0.6) * (i + 1)) / chunks;
      const z0 = zOf(prof, u1), z1 = zOf(prof, u0);
      cols.push({ min: [x - half - 0.45, Math.min(prof.yAt(u0), prof.yAt(u1)) - 1.1, z0], max: [x + half + 0.45, Math.max(prof.yAt(u0), prof.yAt(u1)) + 1.1, z1], cam: false, walk: true });
    }
    return { group, cols };
  }, [mats, prof, half, x, uA, uB, walk, width, id, clad]);
  useEffect(() => { setColliders(`esc-${id}`, body.cols); return () => clearColliders(`esc-${id}`); }, [body, id]);

  const rail = useMemo(() => {
    const parts = [-1, 1].map((s) => new THREE.TubeGeometry(handrailCurve(prof, x + s * (half + 0.15), uA, uB, 1.02, 0.3), 320, 0.035, 10, false));
    const len = handrailCurve(prof, x + half + 0.15, uA, uB, 1.02, 0.3).getLength();
    local.tex.repeat.set(Math.round(len / 0.18), 1);
    return { geo: mergeGeometries(parts, false)!, len };
  }, [prof, half, x, uA, uB, local]);

  const stepsRef = useRef<THREE.InstancedMesh>(null);
  const edgesRef = useRef<THREE.InstancedMesh>(null);
  const offset = useRef(0);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const place = () => {
    const loop = count * PITCH;
    for (let i = 0; i < count; i++) {
      let s = sLo - PITCH + (((i * PITCH + offset.current) % loop) + loop) % loop;
      const pt = prof.at(s);
      let y = pt.y;
      // steps dive under the comb plates at both landings
      if (s < sLo) y -= (sLo - s) * 0.9;
      if (s > sHi) y -= (s - sHi) * 0.9;
      m.makeTranslation(x, y, zOf(prof, pt.u)); // treads stay strictly horizontal (no rotation)
      stepsRef.current?.setMatrixAt(i, m);
      edgesRef.current?.setMatrixAt(i, m);
    }
    if (stepsRef.current) stepsRef.current.instanceMatrix.needsUpdate = true;
    if (edgesRef.current) edgesRef.current.instanceMatrix.needsUpdate = true;
  };
  useEffect(() => { place(); invalidate(); }); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, dt) => {
    if (!running) return;
    const d = Math.min(dt, 0.05) * SPEED;
    offset.current += d;
    railDriver ??= id;
    if (railDriver === id) local.tex.offset.x -= d / 0.18;
    place();
    invalidate();
  });

  return (
    <group>
      <primitive object={body.group} />
      <instancedMesh ref={stepsRef} args={[geo.steps, local.step, count]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={edgesRef} args={[geo.edges, local.edge, count]} frustumCulled={false} />
      <mesh geometry={rail.geo} material={local.rail} castShadow />
    </group>
  );
}

export function Escalators({ world, mats }: { world: import('../../worlds').WorldDef; mats: Record<string, THREE.Material> }) {
  const esc = world.escalator!;
  return (
    <group>
      <EscalatorUnit id="main" rise={esc.riseM} angleDeg={esc.angleDeg} width={esc.stepWidthM} x={0} mats={mats} clad={world.id === 'transit' ? 'accent' : 'steel'} />
      {esc.walk ? <EscalatorUnit id="walk" rise={0} angleDeg={0} width={1.2} x={esc.walk.x} walkLength={esc.walk.lengthM} mats={mats} clad="steel" /> : null}
    </group>
  );
}
