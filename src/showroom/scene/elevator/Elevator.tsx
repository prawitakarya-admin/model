import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { WorldDef } from '../../worlds';
import { useShowroom } from '../../store';
import { Builder } from '../build/Builder';
import { DOOR_H } from '../arch/lobby';
import { clearColliders, clearZones, setColliders, setZones, type Collider } from '../camera/collision';
import { elevatorSim } from './sim';
import { COP_BUTTONS, DisplayAtlas, FACE_COLS, atlasPlane, faceRowY } from './displays';

export const CAR_FRONT = -0.4; // car front face (z); landing doors at −0.32, car doors at −0.37

/** Car geometry helpers shared with crowd / camera code. */
export function carBox(w: WorldDef) {
  const c = w.elevator!.car;
  return { minX: -c.w / 2, maxX: c.w / 2, minZ: CAR_FRONT - c.d, maxZ: CAR_FRONT, h: c.h };
}
export function copAnchor(w: WorldDef): { pos: THREE.Vector3; normal: THREE.Vector3 } {
  const c = w.elevator!.car;
  const ret = (c.w - c.doorW) / 2;
  if (ret < 0.3) return { pos: new THREE.Vector3(c.w / 2 - 0.03, 1.15, CAR_FRONT - 0.55), normal: new THREE.Vector3(-1, 0, 0) };
  return { pos: new THREE.Vector3(c.doorW / 2 + ret / 2, 1.15, CAR_FRONT - 0.03), normal: new THREE.Vector3(0, 0, -1) };
}

function helix(radius: number, height: number, turns: number) {
  const pts: THREE.Vector3[] = [];
  const n = Math.round(turns * 64);
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * radius, t * height, Math.sin(a) * radius)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, 0.012, 8, false);
}

export function Elevator({ world, mats }: { world: WorldDef; mats: Record<string, THREE.Material> }) {
  const el = world.elevator!;
  const car = el.car;
  const H = world.room.max[1];
  const doorH = DOOR_H(world);
  const invalidate = useThree((s) => s.invalidate);
  const xray = useShowroom((s) => s.xray);
  const story = useShowroom((s) => s.story);
  const machine = useShowroom((s) => s.machine);
  const blackout = useShowroom((s) => s.blackout);
  const pWave = useShowroom((s) => s.pWave);
  const doorOpen = useShowroom((s) => s.doorOpen);
  const topY = H + 1.45;
  const shaftHalf = car.w / 2 + 0.75;
  const shaftBack = CAR_FRONT - car.d - 0.35;
  const sheaveR = el.machine === 'MRL' ? 0.16 : 0.22;

  useEffect(() => { elevatorSim.reset(el.floors, el.model === 'A100' ? 0.5 : el.model === 'M670' ? 1.75 : 1.75, sheaveR); }, [el, sheaveR]);
  useEffect(() => { elevatorSim.setDoor(doorOpen); invalidate(); }, [doorOpen, invalidate]);

  // ── materials local to the lift ──
  const lm = useMemo(() => {
    const wallMat = el.finish === 'walnut' ? mats.core : el.finish === 'cargo' ? new THREE.MeshStandardMaterial({ color: '#8d9399', metalness: 0.7, roughness: 0.45 }) : mats.steel;
    return {
      wall: wallMat,
      rear: el.finish === 'cargo' ? wallMat : new THREE.MeshStandardMaterial({ color: el.finish === 'walnut' ? '#a8865e' : '#7a7d83', metalness: 1, roughness: 0.07 }),
      floor: new THREE.MeshStandardMaterial({ color: el.finish === 'cargo' ? '#5d6166' : el.finish === 'walnut' ? '#2f2722' : '#33363a', metalness: el.finish === 'cargo' ? 0.6 : 0.1, roughness: el.finish === 'cargo' ? 0.5 : 0.22 }),
      light: new THREE.MeshStandardMaterial({ color: '#fff4e2', emissive: '#fff1da', emissiveIntensity: 1.7, roughness: 1 }),
      door: el.finish === 'walnut' ? mats.accent : el.finish === 'cargo' ? mats.darkSteel : mats.steel,
      display: new THREE.MeshBasicMaterial({ toneMapped: false }),
      halo: new THREE.MeshBasicMaterial({ toneMapped: false }),
      emergency: new THREE.MeshStandardMaterial({ color: '#330707', emissive: '#ff2a1a', emissiveIntensity: 0, roughness: 1 }),
      regen: new THREE.MeshStandardMaterial({ color: '#103b22', emissive: '#29e07a', emissiveIntensity: 0, roughness: 0.6 }),
      sensorLed: new THREE.MeshStandardMaterial({ color: '#2a0a0a', emissive: '#ff3322', emissiveIntensity: 0.2, roughness: 0.6 }),
      rope: new THREE.MeshStandardMaterial({ color: '#9da3a8', metalness: 0.85, roughness: 0.35 }),
      sheave: new THREE.MeshStandardMaterial({ color: '#e3b313', metalness: 0.3, roughness: 0.42 }),
    };
  }, [el.finish, mats]);

  const atlas = useMemo(() => new DisplayAtlas(), []);
  useEffect(() => { lm.display.map = atlas.texture; lm.display.needsUpdate = true; }, [atlas, lm]);
  useEffect(() => () => { atlas.dispose(); Object.entries(lm).forEach(([k, m]) => { if (!['wall', 'door'].includes(k) && m !== mats.core && m !== mats.steel && m !== mats.darkSteel && m !== mats.accent) (m as THREE.Material).dispose(); }); }, [atlas, lm, mats]);

  const selected = useRef<number | null>(null);
  useEffect(() => {
    const draw = () => atlas.draw(elevatorSim.floor, elevatorSim.direction, { emergency: useShowroom.getState().blackout, standby: elevatorSim.standby });
    draw();
    const un = elevatorSim.subscribe(() => { draw(); invalidate(); });
    return () => { un(); };
  }, [atlas, invalidate, blackout]);

  // ── static car shell (merged) ──
  const shell = useMemo(() => {
    const b = new Builder({ ...mats, carWall: lm.wall, carRear: lm.rear, carFloor: lm.floor, carLight: lm.light, emergency: lm.emergency });
    const zc = CAR_FRONT - car.d / 2;
    const t = 0.04;
    b.box('carFloor', [car.w + 0.08, 0.12, car.d + 0.08], [0, -0.06, zc], {});
    for (const s of [-1, 1]) {
      b.box('carWall', [t, car.h, car.d], [s * (car.w / 2 + t / 2), car.h / 2, zc], { cast: true });
      for (const f of [-1 / 6, 1 / 6]) b.box('reveal', [0.006, car.h - 0.3, 0.008], [s * (car.w / 2 - 0.002), car.h / 2 + 0.05, zc + f * car.d * 1.5]);
      b.box('darkSteel', [0.012, 0.14, car.d], [s * (car.w / 2 - 0.006), 0.07, zc]);
      b.box('carWall', [(car.w - car.doorW) / 2, car.h, t], [s * (car.doorW / 2 + (car.w - car.doorW) / 4), car.h / 2, CAR_FRONT + t / 2], { cast: true });
    }
    b.box('carRear', [car.w, car.h - 0.16, t], [0, car.h / 2 + 0.08, CAR_FRONT - car.d - t / 2], { cast: true });
    b.box('darkSteel', [car.w, 0.16, t], [0, 0.08, CAR_FRONT - car.d - t / 2]);
    b.box('carWall', [car.doorW, car.h - doorH, t], [0, (car.h + doorH) / 2, CAR_FRONT + t / 2]);
    // ceiling: perimeter frame + luminous panel + emergency LED
    b.box('darkSteel', [car.w + 0.08, 0.06, car.d + 0.08], [0, car.h + 0.03, zc]);
    b.box('carLight', [car.w - 0.32, 0.01, car.d - 0.32], [0, car.h - 0.008, zc]);
    b.box('steel', [car.w - 0.24, 0.02, 0.04], [0, car.h - 0.01, zc - (car.d - 0.28) / 2]);
    b.box('steel', [car.w - 0.24, 0.02, 0.04], [0, car.h - 0.01, zc + (car.d - 0.28) / 2]);
    b.box('emergency', [0.14, 0.012, 0.04], [car.w / 2 - 0.2, car.h - 0.015, CAR_FRONT - 0.12]);
    // full-width handrails (rear; hospital & cargo also both sides)
    const railY = el.finish === 'cargo' ? 0.75 : 0.9;
    const rail = (len: number, pos: [number, number, number], alongZ: boolean) => {
      b.cyl('steel', 0.02, len, pos, { seg: 16, rot: alongZ ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2] });
      for (const f of [-0.42, 0, 0.42]) {
        const p: [number, number, number] = alongZ ? [pos[0] - Math.sign(pos[0]) * 0.035, pos[1], pos[2] + f * len] : [pos[0] + f * len, pos[1], pos[2] - 0.035];
        b.cyl('steel', 0.01, 0.07, p, { seg: 10, rot: alongZ ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0] });
      }
    };
    rail(car.w - 0.12, [0, railY, CAR_FRONT - car.d + 0.07], false);
    if (el.finish === 'cargo' || world.id === 'hospital') for (const s of [-1, 1]) rail(car.d - 0.3, [s * (car.w / 2 - 0.07), railY, zc], true);
    if (el.finish === 'cargo') for (const s of [-1, 1]) b.box('darkSteel', [0.03, 0.16, car.d - 0.2], [s * (car.w / 2 - 0.02), 0.35, zc]);
    // car sill
    b.box('steel', [car.doorW + 0.1, 0.012, 0.1], [0, 0.006, CAR_FRONT + 0.04]);
    // car sling (visible in X-ray): stiles, crosshead, plank, top inspection balustrade
    for (const s of [-1, 1]) b.box('darkSteel', [0.08, car.h + 0.7, 0.12], [s * (car.w / 2 + 0.07), car.h / 2 + 0.05, zc], { cast: true });
    b.box('darkSteel', [car.w + 0.24, 0.16, 0.14], [0, car.h + 0.38, zc]);
    b.box('darkSteel', [car.w + 0.24, 0.14, 0.2], [0, -0.22, zc]);
    b.box('yellow', [car.w, 0.035, 0.035], [0, car.h + 0.7, CAR_FRONT - car.d + 0.05]);
    for (const s of [-1, 1]) b.box('yellow', [0.035, 0.7, 0.035], [s * (car.w / 2 - 0.02), car.h + 0.37, CAR_FRONT - car.d + 0.05]);
    const group = b.build('car');
    // interior colliders (car origin)
    const cols: Collider[] = [
      { min: [-car.w / 2 - 0.06, 0, CAR_FRONT - car.d - 0.06], max: [car.w / 2 + 0.06, car.h, CAR_FRONT - car.d], cam: true, walk: true },
      { min: [-car.w / 2 - 0.06, 0, CAR_FRONT - car.d], max: [-car.w / 2, car.h, CAR_FRONT], cam: true, walk: true },
      { min: [car.w / 2, 0, CAR_FRONT - car.d], max: [car.w / 2 + 0.06, car.h, CAR_FRONT], cam: true, walk: true },
      { min: [-car.w / 2, 0, CAR_FRONT - 0.02], max: [-car.doorW / 2, car.h, CAR_FRONT + 0.06], cam: true, walk: true },
      { min: [car.doorW / 2, 0, CAR_FRONT - 0.02], max: [car.w / 2, car.h, CAR_FRONT + 0.06], cam: true, walk: true },
      { min: [-car.w / 2, car.h, CAR_FRONT - car.d], max: [car.w / 2, car.h + 0.4, CAR_FRONT], cam: true, walk: false },
    ];
    return { group, cols };
  }, [car, doorH, el.finish, lm, mats, world.id]);
  useEffect(() => {
    setColliders('car', shell.cols);
    setZones('car', [
      { min: [-car.w / 2, 0, CAR_FRONT - car.d], max: [car.w / 2, car.h, CAR_FRONT + 0.02] },
      { min: [-car.doorW / 2, 0, CAR_FRONT - 0.05], max: [car.doorW / 2, doorH, 0.4] },
    ]);
    return () => { clearColliders('car'); clearZones('car'); };
  }, [shell, car, doorH]);
  useEffect(() => () => shell.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()), [shell]);

  // ── COP (car operating panel) ──
  const cop = useMemo(() => copAnchor(world), [world]);
  const copRot = cop.normal.x < 0 ? -Math.PI / 2 : Math.PI;
  const faceW = 0.16, faceH = 0.24;
  const buttons = useMemo(() => {
    const list = COP_BUTTONS.map((f, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      return { floor: f, x: (FACE_COLS[col] - 0.5) * faceW, y: -0.04 + (0.5 - faceRowY(row)) * faceH };
    });
    return list;
  }, []);
  const btnRef = useRef<THREE.InstancedMesh>(null);
  const haloRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    buttons.forEach((bt, i) => {
      m.compose(new THREE.Vector3(bt.x, bt.y, 0.0105), q, new THREE.Vector3(1, 1, 1));
      btnRef.current?.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(bt.x, bt.y, 0.0095), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      haloRef.current?.setMatrixAt(i, m);
      haloRef.current?.setColorAt(i, new THREE.Color('#3a3f45'));
    });
    if (btnRef.current) btnRef.current.instanceMatrix.needsUpdate = true;
    if (haloRef.current) { haloRef.current.instanceMatrix.needsUpdate = true; if (haloRef.current.instanceColor) haloRef.current.instanceColor.needsUpdate = true; }
    invalidate();
  }, [buttons, invalidate]);
  const lightButton = (floor: number | null) => {
    selected.current = floor;
    buttons.forEach((bt, i) => haloRef.current?.setColorAt(i, new THREE.Color(bt.floor === floor ? '#ff9d3a' : '#3a3f45')));
    if (haloRef.current?.instanceColor) haloRef.current.instanceColor.needsUpdate = true;
    invalidate();
  };
  useEffect(() => { const un = elevatorSim.subscribe(() => { if (!elevatorSim.moving && selected.current === elevatorSim.floor) lightButton(null); }); return () => { un(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onPress = (e: Event) => { const f = (e as CustomEvent<number>).detail; lightButton(f); elevatorSim.call(f); invalidate(); };
    window.addEventListener('sjec:cop-press', onPress);
    return () => window.removeEventListener('sjec:cop-press', onPress);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const onButton = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.instanceId == null) return;
    const f = buttons[e.instanceId].floor;
    window.dispatchEvent(new CustomEvent('sjec:cop-press', { detail: f }));
  };

  const copGeo = useMemo(() => ({
    cop: (() => {
      const d = atlasPlane(0.13, 0.065, atlas.uv('cop')); d.translate(0, 0.22, 0.0085);
      const f = atlasPlane(faceW, faceH, atlas.uv('face')); f.translate(0, -0.04, 0.0085);
      return mergeUV([d, f]);
    })(),
    halls: (() => {
      const fob = atlasPlane(0.09, 0.045, atlas.uv('fob'));
      fob.translate(car.doorW / 2 + 0.42, 1.32, 0.018);
      const lan = atlasPlane(0.24, 0.12, atlas.uv('lantern'));
      lan.translate(0, doorH + 0.34, 0.014);
      return mergeUV([fob, lan]);
    })(),
  }), [atlas, car.doorW, doorH]);

  // ── doors ──
  const landing = useRef<THREE.Group>(null);
  const panelW = car.doorW / 2 + 0.02;
  const doorGeo = useMemo(() => new THREE.BoxGeometry(panelW, doorH - 0.01, 0.03), [panelW, doorH]);
  const carGroup = useRef<THREE.Group>(null);

  // ── shaft / machinery (X-ray) ──
  const showShaft = xray || story === 'ard' || story === 'seismic';
  const shaftStatic = useMemo(() => {
    const b = new Builder({ ...mats });
    const zc = CAR_FRONT - car.d / 2;
    // hoistway walls (fade with "shaft")
    b.box('shaft', [0.2, topY + 1.5, -shaftBack], [-shaftHalf - 0.1, (topY - 1.5) / 2, shaftBack / 2], {});
    b.box('shaft', [0.2, topY + 1.5, -shaftBack], [shaftHalf + 0.1, (topY - 1.5) / 2, shaftBack / 2], {});
    b.box('shaft', [2 * shaftHalf + 0.4, topY + 1.5, 0.2], [0, (topY - 1.5) / 2, shaftBack - 0.1], {});
    b.box('shaft', [2 * shaftHalf, 0.2, -shaftBack], [0, -1.6, shaftBack / 2], {});
    // guide rails (car + counterweight), brackets
    for (const s of [-1, 1]) {
      b.box('darkSteel', [0.05, topY + 1.4, 0.09], [s * (car.w / 2 + 0.16), (topY - 1.4) / 2, zc], { cast: true });
      for (let y = -1; y < topY; y += 2.5) b.box('darkSteel', [0.24, 0.06, 0.1], [s * (car.w / 2 + 0.28), y, zc]);
    }
    const cwX = -car.w / 2 - 0.46;
    for (const dz of [-0.36, 0.36]) b.box('darkSteel', [0.06, topY + 1.4, 0.04], [cwX, (topY - 1.4) / 2, zc + dz]);
    // pit: spring buffers with bolted baseplates
    const spring = helix(0.085, 0.42, 7);
    for (const x of [-0.32, 0.32]) {
      b.add('yellow', spring.clone(), [x, -1.48, zc]);
      b.box('darkSteel', [0.26, 0.03, 0.26], [x, -1.49, zc]);
      for (const [dx, dz] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]]) b.cyl('steel', 0.012, 0.03, [x + dx, -1.465, zc + dz], { seg: 6 });
      b.cyl('rubber', 0.06, 0.05, [x, -1.03, zc], { seg: 16 });
    }
    b.add('yellow', spring, [cwX, -1.48, zc]);
    b.box('darkSteel', [0.22, 0.03, 0.22], [cwX, -1.49, zc]);
    // seismic P/S-wave sensor junction box on the pit wall with conduit
    b.box('trim', [0.1, 0.3, 0.24], [shaftHalf - 0.05, -0.9, zc + 0.4], { cast: true });
    b.box('steel', [0.11, 0.04, 0.2], [shaftHalf - 0.05, -0.74, zc + 0.4]);
    b.cyl('darkSteel', 0.014, 1.6, [shaftHalf - 0.04, 0.05, zc + 0.48], { seg: 8 });
    return b.build('shaft');
  }, [car, mats, shaftBack, shaftHalf, topY]);

  const cwRef = useRef<THREE.Mesh>(null);
  const sheaveRef = useRef<THREE.Group>(null);
  const machineRef = useRef<THREE.Group>(null);
  const roomRef = useRef<THREE.Group>(null);
  const ropeCar = useRef<THREE.Mesh>(null);
  const ropeCw = useRef<THREE.Mesh>(null);
  const ledRef = useRef<THREE.Mesh>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const morph = useRef(machine === 'MRA' ? 1 : 0);
  const ropeGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.006, 0.006, 1, 6);
    g.translate(0, -0.5, 0);
    const parts: THREE.BufferGeometry[] = [];
    for (const dz of [-0.03, 0, 0.03, 0.06]) parts.push(g.clone().translate(0, 0, dz));
    const out = parts[0];
    return { car: mergeSimple(parts), cw: mergeSimple(parts.map((p) => p.clone())), dispose: () => out.dispose() };
  }, []);

  useFrame((_, dt) => {
    const sim = elevatorSim;
    const p = sim.doorProgress;
    const ease = p * p * (3 - 2 * p);
    const slide = ease * (car.doorW / 2 + 0.01);
    if (landing.current) { landing.current.children[0].position.x = -car.doorW / 4 - slide; landing.current.children[1].position.x = car.doorW / 4 + slide; }
    const cy = sim.carY;
    if (carGroup.current) carGroup.current.position.y = cy;
    // cabin light: blackout & standby hibernation
    const lightK = blackout ? 0 : 1 - sim.standby * 0.75;
    lm.light.emissiveIntensity = 1.7 * lightK + (blackout ? 0.02 : 0);
    if (spot.current) spot.current.intensity = 9 * lightK;
    lm.emergency.emissiveIntensity = blackout ? 3.5 : 0;
    lm.regen.emissiveIntensity = sim.regen * 4;
    lm.sensorLed.emissiveIntensity = pWave ? 2 + Math.sin(performance.now() / 90) * 1.5 : 0.25;
    // machinery
    const target = machine === 'MRA' ? 1 : 0;
    morph.current += (target - morph.current) * Math.min(1, dt * 3);
    const m = morph.current;
    const sheaveY = THREE.MathUtils.lerp(topY - 0.55, topY + 0.75, m);
    if (machineRef.current) machineRef.current.position.y = sheaveY;
    if (roomRef.current) { roomRef.current.scale.y = Math.max(0.001, m); roomRef.current.visible = m > 0.02; }
    if (sheaveRef.current) sheaveRef.current.rotation.z = -sim.sheaveAngle;
    const cwTop = topY - 1.0 - cy;
    if (cwRef.current) cwRef.current.position.y = cwTop - 0.7;
    const carTop = cy + car.h + 0.46;
    if (ropeCar.current) { ropeCar.current.position.y = sheaveY; ropeCar.current.scale.y = Math.max(0.01, sheaveY - carTop); }
    if (ropeCw.current) { ropeCw.current.position.y = sheaveY; ropeCw.current.scale.y = Math.max(0.01, sheaveY - cwTop); }
    // door colliders: closed doors block walking / camera
    const open = p > 0.85;
    setColliders('doors', open ? [] : [{ min: [-car.doorW / 2, 0, -0.36], max: [car.doorW / 2, doorH, -0.28], cam: true, walk: true }]);
    if (sim.active || Math.abs(morph.current - target) > 0.002 || pWave) invalidate();
  });
  useEffect(() => () => clearColliders('doors'), []);

  const zc = CAR_FRONT - car.d / 2;
  const cwX = -car.w / 2 - 0.46;
  const sheaveX = -car.w / 2 - 0.12;
  return (
    <group>
      <mesh geometry={copGeo.halls} material={lm.display} />
      {/* landing doors (shaft side of the portal wall) */}
      <group ref={landing} position={[0, doorH / 2, -0.32]}>
        <mesh geometry={doorGeo} material={lm.door} position={[-car.doorW / 4, 0, 0]} castShadow />
        <mesh geometry={doorGeo} material={lm.door} position={[car.doorW / 4, 0, 0.012]} castShadow />
      </group>
      <group ref={carGroup}>
        <primitive object={shell.group} />
        <spotLight ref={spot} position={[0, car.h - 0.06, zc]} angle={1.15} penumbra={0.7} distance={4.5} decay={1.6} intensity={9} color="#ffe6c4" target-position={[0, 0, zc]} />
        <group position={cop.pos} rotation={[0, copRot, 0]}>
          <mesh material={mats.steel}>
            <boxGeometry args={[0.2, 0.62, 0.016]} />
          </mesh>
          <mesh geometry={copGeo.cop} material={lm.display} />
          <instancedMesh ref={haloRef} args={[undefined, lm.halo, buttons.length]}>
            <torusGeometry args={[0.0158, 0.0022, 4, 24]} />
          </instancedMesh>
          <instancedMesh ref={btnRef} args={[undefined, mats.steel, buttons.length]} onClick={onButton} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
            <cylinderGeometry args={[0.0135, 0.0135, 0.005, 24]} />
          </instancedMesh>
        </group>
      </group>
      {showShaft ? (
        <group>
          <primitive object={shaftStatic} />
          <mesh ref={cwRef} position={[cwX, topY - 1.7, zc]} material={mats.darkSteel} castShadow>
            <boxGeometry args={[0.16, 1.4, 0.62]} />
          </mesh>
          <mesh ref={ledRef} position={[shaftHalf - 0.105, -0.82, zc + 0.4]} material={lm.sensorLed}>
            <boxGeometry args={[0.01, 0.03, 0.03]} />
          </mesh>
          <group ref={machineRef} position={[sheaveX, topY - 0.55, zc]}>
            <mesh material={mats.darkSteel} position={[0, 0, -0.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[sheaveR + 0.14, sheaveR + 0.14, 0.24, 32]} />
            </mesh>
            <mesh material={lm.regen} position={[0, 0, -0.33]}>
              <torusGeometry args={[sheaveR + 0.15, 0.018, 8, 48]} />
            </mesh>
            <mesh material={mats.darkSteel} position={[0, -sheaveR - 0.2, -0.05]}>
              <boxGeometry args={[0.9, 0.08, 0.7]} />
            </mesh>
            <group ref={sheaveRef}>
              <mesh material={lm.sheave} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[sheaveR, sheaveR, 0.14, 40]} />
              </mesh>
              <mesh material={mats.darkSteel} position={[sheaveR * 0.6, 0, 0.075]}>
                <boxGeometry args={[0.05, 0.05, 0.01]} />
              </mesh>
            </group>
          </group>
          {/* ropes: left of sheave to counterweight, right of sheave to car crosshead (2:1) */}
          <mesh ref={ropeCw} geometry={ropeGeo.cw} material={lm.rope} position={[sheaveX - sheaveR, topY, zc - 0.02]} />
          <mesh ref={ropeCar} geometry={ropeGeo.car} material={lm.rope} position={[sheaveX + sheaveR, topY, zc - 0.02]} />
          {/* MRA machine room (morphs in) */}
          <group ref={roomRef} position={[0, topY + 0.1, 0]}>
            <mesh material={mats.shaft} position={[0, 1.2, shaftBack / 2]}>
              <boxGeometry args={[2 * shaftHalf + 0.6, 2.4, -shaftBack + 0.4]} />
            </mesh>
          </group>
        </group>
      ) : null}
    </group>
  );
}

function mergeUV(list: THREE.BufferGeometry[]) {
  const parts = list.map((g) => g.toNonIndexed());
  const pos = new Float32Array(parts.reduce((n, g) => n + g.attributes.position.array.length, 0));
  const uv = new Float32Array(parts.reduce((n, g) => n + g.attributes.uv.array.length, 0));
  let o = 0, ou = 0;
  for (const g of parts) { pos.set(g.attributes.position.array as Float32Array, o); uv.set(g.attributes.uv.array as Float32Array, ou); o += g.attributes.position.array.length; ou += g.attributes.uv.array.length; }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return merged;
}

function mergeSimple(parts: THREE.BufferGeometry[]) {
  const ni = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const count = ni.reduce((n, g) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3);
  let o = 0;
  for (const g of ni) { pos.set(g.attributes.position.array as Float32Array, o * 3); nor.set(g.attributes.normal.array as Float32Array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}
