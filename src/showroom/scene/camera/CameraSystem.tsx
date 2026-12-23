import { useEffect, useMemo, useRef } from 'react';
import { CameraControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type CameraControlsImpl from 'camera-controls';
import { useShowroom, type Focus } from '../../store';
import { WORLDS, type WorldDef } from '../../worlds';
import { castCam, containerOf, insideAnyCollider, insideRoom, walkBlocked } from './collision';
import { CAR_FRONT, copAnchor } from '../elevator/Elevator';
import { makeProfile, zOf } from '../escalator/path';
import { crowdSense } from '../crowd/Crowd';

type V3 = [number, number, number];
export interface Shot { pos: V3; target: V3 }

/** Framed shots per world and focus. */
export function shotFor(world: WorldDef, focus: Focus): Shot {
  if (focus === 'home') return world.home;
  if (world.product === 'elevator') {
    const car = world.elevator!.car;
    if (focus === 'cop') {
      const a = copAnchor(world);
      const p = a.pos.clone().addScaledVector(a.normal, 0.62).add(new THREE.Vector3(a.normal.x === 0 ? -0.18 : 0, 0.12, a.normal.x === 0 ? 0 : 0.12));
      return { pos: [p.x, p.y, p.z], target: [a.pos.x, a.pos.y + 0.02, a.pos.z] };
    }
    if (focus === 'interior') return { pos: [-car.w * 0.18, 1.62, CAR_FRONT - car.d * 0.78], target: [0, 1.3, 2.4] };
    if (focus === 'xray') return { pos: [4.6, 3.1, 6.4], target: [-0.4, 2.0 + 0.3, CAR_FRONT - car.d / 2] };
  } else {
    const esc = world.escalator!;
    const p = makeProfile(esc.riseM, esc.angleDeg);
    const zc = zOf(p, -p.flat * 0.6);
    if (focus === 'comb') return { pos: [1.5, 1.15, zc + 2.4], target: [0, 0.15, zc - 0.2] };
    if (focus === 'walkway' && esc.walk) return { pos: [esc.walk.x + 3.4, 2.4, 10.5], target: [esc.walk.x, 0.6, 2] };
    if (focus === 'xray') return { pos: [7.2, 3.2, 6.8], target: [0, 2.0, 0] };
  }
  return world.home;
}

/** Imperative camera API used by stories, kiosk and the debug bridge. */
export const cameraApi = {
  controls: null as CameraControlsImpl | null,
  camera: null as THREE.Camera | null,
  walk: { yaw: 0, pitch: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), glide: null as THREE.Vector3 | null },
  async lookAt(shot: Shot, smooth = true) {
    const c = this.controls;
    if (!c) return;
    await c.setLookAt(...shot.pos, ...shot.target, smooth);
  },
};

const tmpT = new THREE.Vector3(), tmpD = new THREE.Vector3(), tmpR = new THREE.Vector3(), tmpU = new THREE.Vector3(), tmpP = new THREE.Vector3();

/** Multi-ray near-plane sweep: returns the max collision-free distance from target toward the camera. */
function clearDistance(target: THREE.Vector3, cam: THREE.Vector3, camera: THREE.Camera): number {
  tmpD.subVectors(cam, target);
  const dist = tmpD.length();
  if (dist < 1e-4) return dist;
  tmpD.divideScalar(dist);
  tmpR.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(0.12);
  tmpU.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(0.08);
  let best = castCam(target, tmpD);
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    tmpP.copy(cam).addScaledVector(tmpR, sx).addScaledVector(tmpU, sy).sub(target);
    const l = tmpP.length();
    tmpP.divideScalar(l);
    const hit = castCam(target, tmpP);
    if (hit < Infinity) best = Math.min(best, hit * (dist / l));
  }
  // stay inside the shell (room, or the lift car when the target is inside it)
  const r = containerOf(target);
  for (let i = 0; i < 3; i++) {
    const d = tmpD.getComponent(i), o = target.getComponent(i);
    if (d > 1e-6) best = Math.min(best, (r.max[i] - 0.12 - o) / d);
    if (d < -1e-6) best = Math.min(best, ((i === 1 ? 0.3 : r.min[i] + 0.12) - o) / d);
  }
  return best;
}

export function CameraSystem() {
  const ref = useRef<CameraControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const worldId = useShowroom((s) => s.world);
  const focus = useShowroom((s) => s.focus);
  const focusNonce = useShowroom((s) => s.focusNonce);
  const mode = useShowroom((s) => s.cameraMode);
  const world = WORLDS[worldId];
  const first = useRef(true);
  const guarding = useRef(false);
  const keys = useRef(new Set<string>());

  useEffect(() => { cameraApi.camera = camera; }, [camera]);

  // frame the requested shot (world switch / focus / mode change)
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    cameraApi.controls = c;
    const esc = world.product === 'escalator';
    c.minDistance = 0.25;
    c.maxDistance = esc ? 19 : 9.5;
    c.minPolarAngle = 0.2;
    c.maxPolarAngle = Math.PI * 0.495;
    c.smoothTime = 0.45;
    c.dollyToCursor = true;
    c.dollySpeed = 0.6;
    const r = world.room;
    c.setBoundary(new THREE.Box3(new THREE.Vector3(r.min[0] + 0.6, 0.2, Math.min(r.min[2], esc ? r.min[2] : -3.2) + 0.4), new THREE.Vector3(r.max[0] - 0.6, r.max[1] - 0.4, r.max[2] - 0.6)));
    c.boundaryEnclosesCamera = false;
    const m = useShowroom.getState().cameraMode;
    if (m === 'walk' || m === 'tour') return; // walk drives the camera itself; tour shots come from the director
    const shot = shotFor(world, focus);
    void c.setLookAt(...shot.pos, ...shot.target, !first.current);
    first.current = false;
    invalidate();
  }, [world, focus, focusNonce, invalidate]);

  // orbit collision guard: runs after every controls update
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const onUpdate = () => {
      const ss = useShowroom.getState();
      // X-ray: the target sits inside the shaft behind the (now translucent) core wall, so the wall must not push the camera in
      if (guarding.current || ss.cameraMode !== 'orbit' || ss.xray) return;
      c.getTarget(tmpT);
      const allowed = clearDistance(tmpT, camera.position, camera);
      const dist = camera.position.distanceTo(tmpT);
      if (allowed < dist - 0.005) {
        guarding.current = true;
        void c.dollyTo(Math.max(0.2, allowed - 0.3), false);
        guarding.current = false;
      }
    };
    c.addEventListener('update', onUpdate);
    return () => c.removeEventListener('update', onUpdate);
  }, [camera]);

  // walk mode: WASD / arrows, drag look, tap floor to glide
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    if (mode !== 'walk') { c.enabled = mode === 'orbit'; crowdSense.walking = false; return; }
    c.enabled = false;
    const w = cameraApi.walk;
    const start = world.walkStart;
    const fromCam = insideRoom(camera.position) && camera.position.y < 2.6;
    w.pos.set(fromCam ? camera.position.x : start[0], 1.68, fromCam ? camera.position.z : start[2]);
    if (walkBlocked(w.pos.x, w.pos.z, 0.35)) w.pos.set(start[0], 1.68, start[2]);
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    w.yaw = Math.atan2(-dir.x, -dir.z);
    w.pitch = -0.05;
    w.vel.set(0, 0, 0);
    w.glide = null;
    crowdSense.walking = true;
    const el = gl.domElement;
    let down: { x: number; y: number; moved: number } | null = null;
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, moved: 0 }; };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      down.moved += Math.abs(dx) + Math.abs(dy);
      down.x = e.clientX; down.y = e.clientY;
      w.yaw -= dx * 0.0042;
      w.pitch = THREE.MathUtils.clamp(w.pitch - dy * 0.0035, -0.9, 0.7);
      w.glide = null;
      invalidate();
    };
    const onUp = (e: PointerEvent) => {
      if (down && down.moved < 6) {
        // tap-to-walk: glide toward the tapped floor point
        const rect = el.getBoundingClientRect();
        const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
        const ray = new THREE.Raycaster();
        ray.setFromCamera(ndc, camera);
        const hit = ray.intersectObjects(scene.children, true).find((h) => h.face && h.face.normal.y > 0.7 && h.point.y < 0.25 && (h.object as THREE.Mesh).isMesh);
        if (hit) { w.glide = new THREE.Vector3(hit.point.x, 1.68, hit.point.z); invalidate(); }
      }
      down = null;
    };
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    invalidate();
    return () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      crowdSense.walking = false;
      // hand the current eye back to orbit controls
      const fwd = new THREE.Vector3(-Math.sin(w.yaw), 0, -Math.cos(w.yaw));
      void c.setLookAt(w.pos.x, w.pos.y, w.pos.z, w.pos.x + fwd.x * 2.5, 1.4, w.pos.z + fwd.z * 2.5, false);
    };
  }, [mode, world, camera, gl, scene, invalidate]);

  useEffect(() => {
    const isText = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;
    const down = (e: KeyboardEvent) => { if (isText(e.target)) return; if (/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)) { keys.current.add(e.code); if (useShowroom.getState().cameraMode === 'walk') e.preventDefault(); invalidate(); } };
    const up = (e: KeyboardEvent) => { keys.current.delete(e.code); };
    const blur = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, [invalidate]);

  const fwd = useMemo(() => new THREE.Vector3(), []);
  const side = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dtIn) => {
    const dt = Math.min(dtIn, 0.05);
    crowdSense.cam.copy(camera.position);
    const m = useShowroom.getState().cameraMode;
    // tour mode: user input is off (controls.enabled = false), but scripted transitions must still advance
    if (m === 'tour' && ref.current) { if (ref.current.update(dt)) invalidate(); return; }
    if (m !== 'walk') return;
    const w = cameraApi.walk;
    const k = keys.current;
    fwd.set(-Math.sin(w.yaw), 0, -Math.cos(w.yaw));
    side.set(Math.cos(w.yaw), 0, -Math.sin(w.yaw));
    const want = new THREE.Vector3();
    if (k.has('KeyW') || k.has('ArrowUp')) want.add(fwd);
    if (k.has('KeyS') || k.has('ArrowDown')) want.sub(fwd);
    if (k.has('KeyD')) want.add(side);
    if (k.has('KeyA')) want.sub(side);
    if (k.has('ArrowLeft')) w.yaw += dt * 1.6;
    if (k.has('ArrowRight')) w.yaw -= dt * 1.6;
    if (w.glide) {
      const to = new THREE.Vector3(w.glide.x - w.pos.x, 0, w.glide.z - w.pos.z);
      const d = to.length();
      if (d < 0.08 || k.size) w.glide = null;
      else { want.copy(to.normalize()).multiplyScalar(Math.min(1, d / 0.6)); w.yaw += shortest(w.yaw, Math.atan2(-to.x, -to.z)) * Math.min(1, dt * 2.5); }
    }
    if (want.lengthSq() > 1) want.normalize();
    // damped velocity toward 2.4 m/s
    w.vel.lerp(want.multiplyScalar(2.4), 1 - Math.exp(-dt * 8));
    const nx = w.pos.x + w.vel.x * dt, nz = w.pos.z + w.vel.z * dt;
    // sliding cylinder collision (r = 0.35 m)
    if (!walkBlocked(nx, nz, 0.35)) { w.pos.x = nx; w.pos.z = nz; }
    else if (!walkBlocked(nx, w.pos.z, 0.35)) { w.pos.x = nx; w.vel.z = 0; }
    else if (!walkBlocked(w.pos.x, nz, 0.35)) { w.pos.z = nz; w.vel.x = 0; }
    else { w.vel.set(0, 0, 0); w.glide = null; }
    camera.position.set(w.pos.x, 1.68, w.pos.z);
    camera.rotation.set(w.pitch, w.yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
    if (w.vel.lengthSq() > 1e-5 || k.size || w.glide) invalidate();
  });

  return <CameraControls ref={ref} makeDefault onChange={() => invalidate()} />;
}

function shortest(from: number, to: number) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function cameraState() {
  const cam = cameraApi.camera;
  const c = cameraApi.controls;
  const mode = useShowroom.getState().cameraMode;
  if (!cam) return null;
  const target = new THREE.Vector3();
  if (mode === 'walk') target.copy(cam.position).add(new THREE.Vector3(-Math.sin(cameraApi.walk.yaw), 0, -Math.cos(cameraApi.walk.yaw)));
  else c?.getTarget(target);
  const d = new THREE.Vector3().subVectors(cam.position, target);
  const dist = d.length();
  const occl = dist > 1e-3 ? castCam(target, d.normalize()) < dist - 0.01 : false;
  return {
    position: cam.position.toArray().map((v) => +v.toFixed(3)),
    target: target.toArray().map((v) => +v.toFixed(3)),
    mode,
    insideRoomBounds: insideRoom(cam.position) && !insideAnyCollider(cam.position),
    wallOccluded: mode === 'walk' ? false : occl,
  };
}
