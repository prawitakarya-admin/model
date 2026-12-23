import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { useAppStore } from '../../store/useAppStore';
import { getCopSpec } from '../../data/catalog';
import { getPbrMaterial } from '../materials/pbrLibrary';
import { boxGeo, mergeBoxes, mergeGeometriesList, type BoxSpec } from '../utils/batch';

const PANEL_W = 0.30;
const PANEL_H = 1.32;
const BUTTON_COLS = [-0.065, 0.065];
const ROW_Y = [-0.34, -0.22, -0.1, 0.02, 0.14, 0.26];
const FLOOR_COUNT = 12;

// Bezel invariant: every button stays inside the local face plate.
// Max |x| = 0.065 + 0.039 = 0.104 < PANEL_W / 2 (0.15);
// y spans [-0.34 - 0.039, 0.26 + 0.039] = [-0.379, 0.299] inside ±PANEL_H / 2 (0.66).
const BUTTONS = Array.from({ length: FLOOR_COUNT }, (_, i) => {
  const floor = i + 1;
  return { floor, x: BUTTON_COLS[(floor - 1) % 2], y: ROW_Y[Math.floor((floor - 1) / 2)] };
});

const _o = new THREE.Object3D();
function place(g: THREE.BufferGeometry, p: [number, number, number], r: [number, number, number] = [0, 0, 0]): THREE.BufferGeometry {
  _o.position.set(p[0], p[1], p[2]);
  _o.rotation.set(r[0], r[1], r[2]);
  _o.scale.set(1, 1, 1);
  _o.updateMatrix();
  g.applyMatrix4(_o.matrix);
  return g;
}

const LED_ON = new THREE.Color('#9feaff');
const LED_OFF = new THREE.Color('#23343c');
const DOT_ON = new THREE.Color('#7fe3ff');
const DOT_OFF = new THREE.Color('#1c1e22');

export function CopAssembly3D({ interactive = true }: { interactive?: boolean }) {
  const cop = useAppStore((s) => s.config.cop);
  const display = useAppStore((s) => s.config.display);
  const button = useAppStore((s) => s.config.button);
  const auxiliary = useAppStore((s) => s.config.auxiliaryDisabilityCop);
  const pressedFloor = useAppStore((s) => s.pressedFloor);
  const setPressedFloor = useAppStore((s) => s.setPressedFloor);
  const spec = getCopSpec(cop);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textureRef = useRef<THREE.CanvasTexture | null>(null);
  if (!canvasRef.current && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    canvasRef.current = c;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    textureRef.current = t;
  }

  useEffect(() => {
    const c = canvasRef.current;
    const tex = textureRef.current;
    if (!c || !tex) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    const bg = display === 'lcd-10' || display === 'lcd-8' || display === 'lcd-7' ? '#07141d' : '#090c0e';
    const ink = display === 'dot-matrix' ? '#ffb347' : '#78e4ff';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(120,228,255,0.18)';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    if (display === 'dot-matrix') {
      ctx.fillStyle = 'rgba(255,179,71,0.07)';
      for (let y = 16; y < h; y += 12) for (let x = 16; x < w; x += 12) ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 150px "JetBrains Mono Variable", monospace';
    ctx.fillText(String(pressedFloor), w * 0.5, h * 0.55);
    ctx.font = 'bold 30px "Inter Variable", sans-serif';
    ctx.fillText('▲', w * 0.82, h * 0.36);
    ctx.font = '500 24px "Inter Variable", sans-serif';
    ctx.fillStyle = 'rgba(200,235,245,0.72)';
    ctx.fillText(spec.code.replace('COB', 'COB '), w * 0.76, h * 0.74);
    ctx.fillStyle = 'rgba(120,228,255,0.8)';
    ctx.fillRect(28, h - 36, 132, 10);
    ctx.fillStyle = 'rgba(120,228,255,0.22)';
    ctx.fillRect(28, h - 56, 88, 8);
    tex.needsUpdate = true;
  }, [pressedFloor, display, spec.code]);

  const mats = useMemo(
    () => ({
      body: getPbrMaterial('dark'),
      face: getPbrMaterial('hairline'),
      mirror: getPbrMaterial('mirror'),
      steel: getPbrMaterial('steel'),
      ledOn: new THREE.MeshStandardMaterial({ color: '#eafaff', emissive: '#5fd8ff', emissiveIntensity: 2.0, roughness: 0.3 }),
      red: new THREE.MeshStandardMaterial({ color: '#b31922', emissive: '#4d0509', emissiveIntensity: 0.55, roughness: 0.35 }),
      amber: new THREE.MeshStandardMaterial({ color: '#ffca6a', emissive: '#ffa72c', emissiveIntensity: 1.5, roughness: 0.35 }),
      glass: new THREE.MeshStandardMaterial({ color: '#bfe8f7', transparent: true, opacity: 0.16, roughness: 0.06, metalness: 0.1, depthWrite: false }),
      // Per-instance colored LED backplates: unlit basic material reads as emissive,
      // instanceColor switches selected/unselected without extra draw calls.
      ledPlate: new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
      dot: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, metalness: 0.2 }),
    }),
    [],
  );
  useEffect(
    () => () => {
      mats.ledOn.dispose();
      mats.red.dispose();
      mats.amber.dispose();
      mats.glass.dispose();
      mats.ledPlate.dispose();
      mats.dot.dispose();
      textureRef.current?.dispose();
    },
    [mats],
  );

  // Static chassis merged per material (bezel, trims, display housing, louvers,
  // emergency/key/door controls, optional CD-400 auxiliary panel).
  const geos = useMemo(() => {
    const darkBoxes: BoxSpec[] = [
      { size: [PANEL_W + 0.034, PANEL_H + 0.034, 0.03], pos: [0, 0, 0] },
      { size: [0.248, 0.16, 0.012], pos: [0, 0.51, 0.025] },
      { size: [0.11, 0.008, 0.004], pos: [0, 0.3906, 0.027] },
      { size: [0.11, 0.008, 0.004], pos: [0, 0.405, 0.027] },
      { size: [0.11, 0.008, 0.004], pos: [0, 0.4194, 0.027] },
      { size: [0.006, 0.018, 0.004], pos: [0.06, -0.455, 0.05], rot: [0, 0, 0.5] },
    ];
    const darkParts = darkBoxes.map((b) => boxGeo(b.size, b.pos, b.rot));
    darkParts.push(place(new THREE.RingGeometry(0.023, 0.03, 24), [-0.055, -0.455, 0.032]));
    darkParts.push(place(new THREE.RingGeometry(0.018, 0.025, 20), [0.06, -0.455, 0.032]));
    if (auxiliary) {
      darkParts.push(boxGeo([0.21, 0.2, 0.026], [0, -0.79, 0]));
      darkParts.push(boxGeo([0.12, 0.012, 0.004], [0, -0.785, 0.022]));
    }
    const dark = mergeGeometriesList(darkParts);
    darkParts.forEach((g) => g.dispose());

    const faceBoxes: BoxSpec[] = [{ size: [PANEL_W, PANEL_H, 0.012], pos: [0, 0, 0.017] }];
    if (auxiliary) faceBoxes.push({ size: [0.19, 0.18, 0.01], pos: [0, -0.79, 0.015] });
    const face = mergeBoxes(faceBoxes);

    const mirrorParts = [
      boxGeo([0.012, PANEL_H, 0.008], [-(PANEL_W / 2 + 0.005), 0, 0.027]),
      boxGeo([0.012, PANEL_H, 0.008], [PANEL_W / 2 + 0.005, 0, 0.027]),
      boxGeo([PANEL_W + 0.022, 0.012, 0.008], [0, PANEL_H / 2 + 0.004, 0.027]),
      boxGeo([PANEL_W + 0.022, 0.012, 0.008], [0, -PANEL_H / 2 - 0.004, 0.027]),
      boxGeo([0.17, 0.016, 0.004], [0, -0.615, 0.025]),
      place(new THREE.CylinderGeometry(0.013, 0.013, 0.01, 18), [0.06, -0.455, 0.042], [Math.PI / 2, 0, 0]),
    ];
    const mirror = mergeGeometriesList(mirrorParts);
    mirrorParts.forEach((g) => g.dispose());

    const steelParts = [
      place(new THREE.CylinderGeometry(0.014, 0.015, 0.012, 18), [-0.045, -0.555, 0.032], [Math.PI / 2, 0, 0]),
      place(new THREE.CylinderGeometry(0.014, 0.015, 0.012, 18), [0.045, -0.555, 0.032], [Math.PI / 2, 0, 0]),
    ];
    if (auxiliary) {
      for (const dy of [-0.05, 0, 0.05]) {
        steelParts.push(place(new THREE.CylinderGeometry(0.022, 0.024, 0.01, 20), [0, -0.79 + dy, 0.022], [Math.PI / 2, 0, 0]));
      }
    }
    const steel = mergeGeometriesList(steelParts);
    steelParts.forEach((g) => g.dispose());

    const redParts = [
      place(new THREE.CylinderGeometry(0.021, 0.018, 0.02, 24), [-0.055, -0.455, 0.044], [Math.PI / 2, 0, 0]),
      place(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 20), [-0.055, -0.455, 0.056], [Math.PI / 2, 0, 0]),
    ];
    const red = mergeGeometriesList(redParts);
    redParts.forEach((g) => g.dispose());

    const amberParts = [
      place(new THREE.RingGeometry(0.007, 0.011, 14), [-0.045, -0.555, 0.039]),
      place(new THREE.RingGeometry(0.007, 0.011, 14), [0.045, -0.555, 0.039]),
    ];
    const amber = mergeGeometriesList(amberParts);
    amberParts.forEach((g) => g.dispose());

    const auxRing = auxiliary ? place(new THREE.RingGeometry(0.025, 0.029, 18), [-0.058, -0.848, 0.024]) : null;
    return { dark, face, mirror, steel, red, amber, auxRing };
  }, [auxiliary]);
  useEffect(
    () => () => {
      geos.dark.dispose();
      geos.face.dispose();
      geos.mirror.dispose();
      geos.steel.dispose();
      geos.red.dispose();
      geos.amber.dispose();
      geos.auxRing?.dispose();
    },
    [geos],
  );

  // Floor-button geometries: one InstancedMesh each for bodies, LED backplates, dots.
  const btnGeos = useMemo(() => {
    const body =
      button === 'BC001'
        ? new THREE.CylinderGeometry(0.031, 0.033, 0.012, 24)
        : new THREE.BoxGeometry(0.064, 0.064, 0.012);
    const led = button === 'BC001' ? new THREE.RingGeometry(0.03, 0.039, 28) : new THREE.PlaneGeometry(0.078, 0.078);
    const dot = new THREE.CircleGeometry(0.007, 12);
    return { body, led, dot };
  }, [button]);
  useEffect(
    () => () => {
      btnGeos.body.dispose();
      btnGeos.led.dispose();
      btnGeos.dot.dispose();
    },
    [btnGeos],
  );

  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const ledRef = useRef<THREE.InstancedMesh>(null);
  const dotRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const s = new THREE.Vector3(1, 1, 1);
    const round = button === 'BC001';
    BUTTONS.forEach((b, i) => {
      e.set(round ? Math.PI / 2 : 0, 0, 0);
      q.setFromEuler(e);
      v.set(b.x, b.y, 0.042);
      m.compose(v, q, s);
      bodyRef.current?.setMatrixAt(i, m);
      q.identity();
      v.set(b.x, b.y, 0.031);
      m.compose(v, q, s);
      ledRef.current?.setMatrixAt(i, m);
      v.set(b.x, b.y, 0.049);
      m.compose(v, q, s);
      dotRef.current?.setMatrixAt(i, m);
    });
    for (const ref of [bodyRef, ledRef, dotRef]) {
      if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
    }
  }, [btnGeos, button]);

  useEffect(() => {
    const led = ledRef.current;
    const dot = dotRef.current;
    if (!led || !dot) return;
    BUTTONS.forEach((b, i) => {
      const on = b.floor === pressedFloor;
      led.setColorAt(i, on ? LED_ON : LED_OFF);
      dot.setColorAt(i, on ? DOT_ON : DOT_OFF);
    });
    if (led.instanceColor) led.instanceColor.needsUpdate = true;
    if (dot.instanceColor) dot.instanceColor.needsUpdate = true;
  }, [pressedFloor, btnGeos]);

  const handleButton = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!interactive || e.instanceId === undefined) return;
    const floor = e.instanceId + 1; // instanceId 0..11 → floors 1..12
    if (floor >= 1 && floor <= FLOOR_COUNT) setPressedFloor(floor);
  };
  const pointerProps = interactive ? { onPointerDown: handleButton } : {};

  const selected = pressedFloor >= 1 && pressedFloor <= FLOOR_COUNT ? BUTTONS[pressedFloor - 1] : null;

  return (
    <group>
      {/* merged chassis: bezel + display housing + louvers + emergency/key rings */}
      <mesh geometry={geos.dark} material={mats.body} castShadow />
      <mesh geometry={geos.face} material={mats.face} />
      <mesh geometry={geos.mirror} material={mats.mirror} />

      {/* display window texture + glass, inside bezel top */}
      {textureRef.current ? (
        <mesh position={[0, 0.51, 0.0315]}>
          <planeGeometry args={[0.226, 0.136]} />
          <meshBasicMaterial map={textureRef.current} toneMapped={false} />
        </mesh>
      ) : null}
      <mesh position={[0, 0.51, 0.034]} material={mats.glass}>
        <planeGeometry args={[0.228, 0.138]} />
      </mesh>

      {/* 12 floor buttons: 3 instanced draw calls, instanceId → floor */}
      <instancedMesh ref={ledRef} args={[btnGeos.led, mats.ledPlate, FLOOR_COUNT]} frustumCulled={false} {...pointerProps} />
      <instancedMesh ref={bodyRef} args={[btnGeos.body, mats.steel, FLOOR_COUNT]} frustumCulled={false} {...pointerProps} />
      <instancedMesh ref={dotRef} args={[btnGeos.dot, mats.dot, FLOOR_COUNT]} frustumCulled={false} {...pointerProps} />
      {selected ? (
        <mesh position={[selected.x, selected.y, 0.051]} material={mats.ledOn}>
          <ringGeometry args={[0.011, 0.014, 16]} />
        </mesh>
      ) : null}

      {/* emergency mushroom, door buttons/LEDs, auxiliary ring — merged statics */}
      <mesh geometry={geos.red} material={mats.red} />
      <mesh geometry={geos.steel} material={mats.steel} />
      <mesh geometry={geos.amber} material={mats.amber} />
      {geos.auxRing ? <mesh geometry={geos.auxRing} material={mats.ledOn} /> : null}
    </group>
  );
}