import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ActorSlot, WorldDef } from '../../worlds';
import { useShowroom } from '../../store';

interface ManifestActor {
  id: string;
  glbPath: string;
  role: string;
  clips: string[];
  walkSpeedMps: number;
  attachedProp?: { glbPath: string; offset: [number, number, number]; seatedCharacter?: { glbPath: string; offset: [number, number, number] } };
}
type Manifest = { scenes: Record<string, ManifestActor[]> };

let manifestPromise: Promise<Manifest> | null = null;
const loadManifest = () => (manifestPromise ??= fetch('/models/people/crowdManifest.json').then((r) => r.json()));

/** Local MeshoptDecoder (no CDN), identical to tools/crowd-gen/three-check.mjs. */
const withMeshopt = (loader: GLTFLoader) => { loader.setMeshoptDecoder(MeshoptDecoder); };
const useGlb = (url: string) => useLoader(GLTFLoader, url, withMeshopt) as GLTF;

/** Shared camera reading for yield logic (written by the camera system). */
export const crowdSense = { cam: new THREE.Vector3(), walking: false };

/** One draw per character: the Cloth/Accent split only differs in roughness; vertex colours carry the look. */
function prepare(obj: THREE.Object3D) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (Array.isArray(m.material)) m.material = m.material[0];
    const mat = m.material as THREE.MeshStandardMaterial;
    mat.roughness = 0.62;
    m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false;
  });
  return obj;
}

/** Props are static: bake every part into ONE vertex-coloured mesh (1 draw + 1 shadow draw). */
function mergeProp(src: THREE.Object3D) {
  src.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  src.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone());
    g.applyMatrix4(m.matrixWorld);
    const n = g.getAttribute('position').count;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const base = (mats[0] as THREE.MeshStandardMaterial).color ?? new THREE.Color('#888');
    const col = new Float32Array(n * 3);
    const vc = g.getAttribute('color');
    for (let i = 0; i < n; i++) {
      const r = vc ? vc.getX(i) : 1, gg = vc ? vc.getY(i) : 1, b = vc ? vc.getZ(i) : 1;
      col[i * 3] = r * base.r; col[i * 3 + 1] = gg * base.g; col[i * 3 + 2] = b * base.b;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', g.getAttribute('position'));
    out.setAttribute('normal', g.getAttribute('normal') ?? (g.computeVertexNormals(), g.getAttribute('normal')));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(out);
  });
  const geo = mergeGeometries(parts, false)!;
  const mesh = new THREE.Mesh(geo, PROP_MAT);
  mesh.castShadow = true;
  return mesh;
}
const PROP_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35 });

function Prop({ url, offset, seat }: { url: string; offset: [number, number, number]; seat?: { glbPath: string; offset: [number, number, number] } }) {
  const g = useGlb(url);
  const obj = useMemo(() => mergeProp(g.scene), [g]);
  return (
    <group position={offset}>
      <primitive object={obj} />
      {seat ? <Seated url={seat.glbPath} offset={seat.offset} /> : null}
    </group>
  );
}

function Seated({ url, offset }: { url: string; offset: [number, number, number] }) {
  const g = useGlb(url);
  const obj = useMemo(() => prepare(skeletonClone(g.scene)), [g]);
  const mixer = useMemo(() => { const m = new THREE.AnimationMixer(obj); obj.userData.mixer = m; return m; }, [obj]);
  useEffect(() => {
    const clip = g.animations.find((c) => c.name === 'Sitting_Idle') ?? g.animations[0];
    if (clip) mixer.clipAction(clip).play();
    return () => { mixer.stopAllAction(); };
  }, [g, mixer]);
  useFrame((_, dt) => mixer.update(Math.min(dt, 0.05)));
  return <primitive object={obj} position={offset} />;
}

function Actor({ spec, slot, index }: { spec: ManifestActor; slot: ActorSlot; index: number }) {
  const g = useGlb(spec.glbPath);
  const obj = useMemo(() => prepare(skeletonClone(g.scene)), [g]);
  const mixer = useMemo(() => { const m = new THREE.AnimationMixer(obj); obj.userData.mixer = m; return m; }, [obj]);
  const group = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const seated = spec.walkSpeedMps === 0;
  const moveClip = spec.clips.includes('Pushing') ? 'Pushing' : 'Walking';
  const stationary = seated || (slot.a[0] === slot.b[0] && slot.a[1] === slot.b[1]);
  const st = useRef({ t: (index * 0.37) % 1, dir: 1, wait: index * 0.9, cur: '' });
  const actions = useMemo(() => {
    const out: Record<string, THREE.AnimationAction> = {};
    for (const c of g.animations) out[c.name] = mixer.clipAction(c);
    return out;
  }, [g, mixer]);

  const play = (name: string) => {
    const s = st.current;
    if (s.cur === name) return;
    const next = actions[name] ?? actions.Idle ?? Object.values(actions)[0];
    if (!next) return;
    const prev = actions[s.cur];
    if (!s.cur) { next.reset().setEffectiveWeight(1).play(); s.cur = name; return; } // first pose: no fade
    next.reset().setEffectiveWeight(1).fadeIn(0.35).play();
    if (prev && prev !== next) prev.fadeOut(0.35);
    s.cur = name;
  };

  useEffect(() => {
    play(seated ? 'Sitting_Idle' : stationary ? 'Idle' : moveClip);
    // de-synchronise identical clips
    Object.values(actions).forEach((a) => { a.time = (index * 1.7) % Math.max(0.1, a.getClip().duration); });
    return () => { mixer.stopAllAction(); st.current.cur = ''; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const a = useMemo(() => new THREE.Vector2(...slot.a), [slot]);
  const b = useMemo(() => new THREE.Vector2(...slot.b), [slot]);
  const len = a.distanceTo(b);

  useFrame((_, dtIn) => {
    const dt = Math.min(dtIn, 0.05);
    const gr = group.current;
    if (!gr) return;
    mixer.update(dt);
    const s = st.current;
    if (stationary) {
      const f = slot.face ?? [0, 0];
      gr.position.set(slot.a[0], 0, slot.a[1]);
      gr.rotation.y = Math.atan2(f[0] - slot.a[0], f[1] - slot.a[1]);
      invalidate();
      return;
    }
    const pos = new THREE.Vector2().lerpVectors(a, b, s.t);
    // yield: stop and wait while the visitor walks close by
    const near = crowdSense.walking && Math.hypot(crowdSense.cam.x - pos.x, crowdSense.cam.z - pos.y) < 1.5;
    if (s.wait > 0 || near) {
      s.wait = Math.max(0, s.wait - dt);
      play('Idle');
      const face = slot.face ?? [0, 0];
      const target = Math.atan2(face[0] - pos.x, face[1] - pos.y);
      gr.rotation.y += shortest(gr.rotation.y, near ? Math.atan2(crowdSense.cam.x - pos.x, crowdSense.cam.z - pos.y) : target) * Math.min(1, dt * 3);
    } else {
      play(moveClip);
      s.t += (s.dir * spec.walkSpeedMps * dt) / Math.max(0.01, len);
      if (s.t >= 1 || s.t <= 0) { s.t = Math.max(0, Math.min(1, s.t)); s.dir *= -1; s.wait = 2.5 + (index % 3); }
      const heading = s.dir > 0 ? Math.atan2(b.x - a.x, b.y - a.y) : Math.atan2(a.x - b.x, a.y - b.y);
      gr.rotation.y += shortest(gr.rotation.y, heading) * Math.min(1, dt * 6);
    }
    gr.position.set(pos.x, 0, pos.y);
    invalidate();
  });

  return (
    <group ref={group} position={[slot.a[0], 0, slot.a[1]]}>
      <primitive object={obj} />
      {spec.attachedProp ? (
        <Suspense fallback={null}>
          <Prop url={spec.attachedProp.glbPath} offset={spec.attachedProp.offset} seat={spec.attachedProp.seatedCharacter} />
        </Suspense>
      ) : null}
    </group>
  );
}

function shortest(from: number, to: number) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function Crowd({ world }: { world: WorldDef }) {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const xray = useShowroom((s) => s.xray);
  const focus = useShowroom((s) => s.focus);
  const story = useShowroom((s) => s.story);
  const size = useThree((s) => s.size);
  useEffect(() => { loadManifest().then(setManifest).catch(() => setManifest(null)); }, []);
  if (!manifest) return null;
  if (xray || focus === 'cop' || story === 'ard' || story === 'seismic') return null;
  const all = manifest.scenes[world.id] ?? [];
  const mobile = size.width < 768;
  const list = mobile ? all.filter((a) => a.walkSpeedMps > 0).slice(0, 2) : all.slice(0, 5);
  return (
    <group>
      {list.map((spec, i) => (
        <Suspense key={`${world.id}-${spec.id}-${i}`} fallback={null}>
          <Actor spec={spec} slot={world.slots[all.indexOf(spec)] ?? world.slots[i]} index={i} />
        </Suspense>
      ))}
    </group>
  );
}

/** Warm the GLB cache for a world (called before stills / kiosk switches). */
export function preloadCrowd(world: WorldDef) {
  loadManifest().then((m) => (m.scenes[world.id] ?? []).forEach((a: ManifestActor) => {
    useLoader.preload(GLTFLoader, a.glbPath, withMeshopt);
    if (a.attachedProp) useLoader.preload(GLTFLoader, a.attachedProp.glbPath, withMeshopt);
  })).catch(() => undefined);
}
