import { useEffect, useMemo, useRef } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useAppStore } from '../../store/useAppStore';
import type { CabinConfig } from '../../types/sjec';
import { getWallFinish } from '../../data/catalog';
import { boxGeo, mergeParts, plainBoxGeo, quarterReturnGeo, translate } from '../geometry';
import { easeInOutCubic, useCabinDims, useDisposableList } from '../hooks';
import type { CabinDims } from '../hooks';
import {
  getCornerAO,
  getFloorMaterial,
  getKickplateMaterial,
  getShellMaterial,
  getWallMaterial,
  getWoodGripMaterial,
  sharedMaterials,
} from '../materials/pbrLibrary';
import { railSegments, rightWallExclusions } from '../placement';
import { CopHardware3D } from './CopHardware3D';

const PANEL_T = 0.03; // interior cassette panel thickness
const REVEAL_W = 0.008; // 8 mm crisp reveal channel
const CORNER_REVEAL = 0.008; // 8 mm dark corner reveal
const SHELL_T = 0.055; // 55 mm exterior structural shell

type WallStyle = 'mirror' | 'slat' | 'panel';

interface WallParts {
  panels: THREE.BufferGeometry[];
  dark: THREE.BufferGeometry[];
  kick: THREE.BufferGeometry[];
}

/** Classify catalog wall finishes into crisp architectural families. */
function classifyWall(code: string): WallStyle {
  const meta = getWallFinish(code);
  const desc = `${meta.code} ${meta.label_en} ${meta.generator}`.toLowerCase();
  if (/mirror|etch|reflect/.test(desc) || (meta.metalness >= 0.82 && meta.roughness <= 0.22)) return 'mirror';
  if (/slat|flute|wood|walnut|timber|grain|groove|linear/.test(desc)) return 'slat';
  return 'panel';
}

/** Multi-panel cassette wall in local frame: inner face at z=0, outward = -Z. */
function cassetteWall(span: number, height: number, style: WallStyle): WallParts {
  const panels: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const kick: THREE.BufferGeometry[] = [];
  const gap = REVEAL_W;

  if (style === 'slat') {
    const n = Math.max(5, Math.round(span / 0.078));
    const slatGap = 0.006;
    const slatW = (span - (n - 1) * slatGap) / n;
    for (let i = 0; i < n; i++) {
      const cx = -span / 2 + slatW / 2 + i * (slatW + slatGap);
      panels.push(translate(boxGeo(slatW, height, PANEL_T, 0.75), cx, height / 2, -PANEL_T / 2));
      // crisp raised face chamfer strip (same finish, no extra draw call)
      panels.push(
        translate(boxGeo(Math.max(0.008, slatW - 0.008), height, 0.004, 0.75), cx, height / 2, 0.001),
      );
    }
    // dark recessed backing behind slat gaps
    dark.push(translate(boxGeo(span, height, 0.006, 0.6), 0, height / 2, -PANEL_T + 0.008));
  } else if (style === 'mirror') {
    const n = Math.max(2, Math.round(span / 0.62));
    const pw = (span - (n - 1) * gap) / n;
    for (let i = 0; i < n; i++) {
      const cx = -span / 2 + pw / 2 + i * (pw + gap);
      panels.push(translate(boxGeo(pw, height, PANEL_T, 0.85), cx, height / 2, -PANEL_T / 2));
      // fine beveled mirror cassette face frame
      panels.push(
        translate(boxGeo(Math.max(0.01, pw - 0.016), height - 0.03, 0.003, 0.85), cx, height / 2, 0.002),
      );
      if (i < n - 1) {
        const gx = cx + pw / 2 + gap / 2;
        dark.push(translate(boxGeo(gap, height, 0.024, 0.75), gx, height / 2, -0.006));
        // slim brushed stainless reveal trims flanking the 8 mm shadow channel
        kick.push(translate(boxGeo(0.004, height - 0.12, 0.006, 0.6), gx - gap * 0.5 - 0.002, height / 2, 0.002));
        kick.push(translate(boxGeo(0.004, height - 0.12, 0.006, 0.6), gx + gap * 0.5 + 0.002, height / 2, 0.002));
      }
    }
  } else {
    const n = Math.max(3, Math.round(span / 0.42));
    const pw = (span - (n - 1) * gap) / n;
    for (let i = 0; i < n; i++) {
      const cx = -span / 2 + pw / 2 + i * (pw + gap);
      panels.push(translate(boxGeo(pw, height, PANEL_T, 0.75), cx, height / 2, -PANEL_T / 2));
      panels.push(
        translate(boxGeo(Math.max(0.01, pw - 0.014), height - 0.024, 0.004, 0.75), cx, height / 2, 0.002),
      );
      if (i < n - 1) {
        const gx = cx + pw / 2 + gap / 2;
        dark.push(translate(boxGeo(gap, height, 0.024, 0.75), gx, height / 2, -0.004));
      }
    }
  }

  // 6 mm top shadow trim + 9 mm floor shadow reveal + 100 mm brushed kickplate
  dark.push(translate(boxGeo(span, 0.006, 0.02, 0.75), 0, height - 0.003, -0.004));
  dark.push(translate(boxGeo(span, 0.009, 0.02, 0.75), 0, 0.0045, -0.004));
  kick.push(translate(boxGeo(span, 0.1, 0.012, 0.5), 0, 0.062, 0.006));
  return { panels, dark, kick };
}

function orient(parts: THREE.BufferGeometry[], rotY: number, x: number, y: number, z: number): THREE.BufferGeometry[] {
  for (const g of parts) {
    if (rotY !== 0) g.rotateY(rotY);
    g.translate(x, y, z);
  }
  return parts;
}

interface CabinGeos {
  rear: THREE.BufferGeometry;
  left: THREE.BufferGeometry;
  right: THREE.BufferGeometry;
  dark: THREE.BufferGeometry;
  kick: THREE.BufferGeometry;
  shell: THREE.BufferGeometry;
  floor: THREE.BufferGeometry;
  cove: THREE.BufferGeometry;
}

function buildCabinGeometries(
  W: number,
  D: number,
  H: number,
  sideStyle: WallStyle,
  rearStyle: WallStyle,
): CabinGeos {
  const sideSpan = D - PANEL_T;
  const sideCenterZ = PANEL_T / 2;
  const rear = cassetteWall(W, H, rearStyle);
  const left = cassetteWall(sideSpan, H, sideStyle);
  const right = cassetteWall(sideSpan, H, sideStyle);
  orient(rear.panels, 0, 0, 0, -D / 2);
  orient(rear.dark, 0, 0, 0, -D / 2);
  orient(rear.kick, 0, 0, 0, -D / 2);
  orient(left.panels, Math.PI / 2, -W / 2, 0, sideCenterZ);
  orient(left.dark, Math.PI / 2, -W / 2, 0, sideCenterZ);
  orient(left.kick, Math.PI / 2, -W / 2, 0, sideCenterZ);
  orient(right.panels, -Math.PI / 2, W / 2, 0, sideCenterZ);
  orient(right.dark, -Math.PI / 2, W / 2, 0, sideCenterZ);
  orient(right.kick, -Math.PI / 2, W / 2, 0, sideCenterZ);

  // recessed 8 mm dark corner reveals at rear/side intersections
  const darkParts = [...rear.dark, ...left.dark, ...right.dark];
  for (const sx of [-1, 1]) {
    darkParts.push(
      translate(
        boxGeo(CORNER_REVEAL, H, CORNER_REVEAL, 0.75),
        sx * (W / 2 - CORNER_REVEAL / 2),
        H / 2,
        -D / 2 + CORNER_REVEAL / 2,
      ),
    );
  }

  // Exterior structural graphite shell (55 mm) + header ring + plinth
  const shellParts: THREE.BufferGeometry[] = [];
  const shellH = H + 0.12;
  const shellY = (H - 0.12) / 2;
  const sx = W / 2 + PANEL_T + SHELL_T / 2;
  shellParts.push(translate(boxGeo(SHELL_T, shellH, D, 1.2), -sx, shellY, 0));
  shellParts.push(translate(boxGeo(SHELL_T, shellH, D, 1.2), sx, shellY, 0));
  shellParts.push(translate(boxGeo(W + 2 * PANEL_T + 2 * SHELL_T, shellH, SHELL_T, 1.2), 0, shellY, -D / 2 - PANEL_T - SHELL_T / 2));
  const beamY = H + 0.06;
  const outerW = W + 2 * PANEL_T + 2 * SHELL_T;
  shellParts.push(translate(boxGeo(outerW, 0.12, SHELL_T, 1.2), 0, beamY, D / 2 + SHELL_T / 2));
  shellParts.push(translate(boxGeo(outerW, 0.12, SHELL_T, 1.2), 0, beamY, -D / 2 - PANEL_T - SHELL_T / 2));
  shellParts.push(translate(boxGeo(SHELL_T, 0.12, D, 1.2), -sx, beamY, 0));
  shellParts.push(translate(boxGeo(SHELL_T, 0.12, D, 1.2), sx, beamY, 0));
  shellParts.push(translate(boxGeo(W + 0.22, 0.12, D + 0.22, 1.2), 0, -0.08, 0));

  // recessed ceiling cove LED fixture lines (architectural wall-wash source)
  const coveParts: THREE.BufferGeometry[] = [
    translate(boxGeo(W - 0.16, 0.012, 0.022, 0.5), 0, H - 0.032, -D / 2 + 0.038),
    translate(boxGeo(0.022, 0.012, D - 0.2, 0.5), -W / 2 + 0.038, H - 0.032, -0.02),
    translate(boxGeo(0.022, 0.012, D - 0.2, 0.5), W / 2 - 0.038, H - 0.032, -0.02),
  ];

  return {
    rear: mergeParts(rear.panels),
    left: mergeParts(left.panels),
    right: mergeParts(right.panels),
    dark: mergeParts(darkParts),
    kick: mergeParts([...rear.kick, ...left.kick, ...right.kick]),
    shell: mergeParts(shellParts),
    floor: translate(plainBoxGeo(W, 0.02, D), 0, -0.01, 0),
    cove: mergeParts(coveParts),
  };
}

/* ------------------------------------------------------------------ */
/* Real interior architectural wall-wash lighting                      */
/* ------------------------------------------------------------------ */

function WallWashLights({ W, D, H }: { W: number; D: number; H: number }): JSX.Element {
  const targets = useMemo(
    () => ({
      rear: new THREE.Object3D(),
      left: new THREE.Object3D(),
      right: new THREE.Object3D(),
    }),
    [],
  );
  const yTop = H - 0.105;
  return (
    <>
      <primitive object={targets.rear} position={[0, H * 0.42, -D / 2 + 0.015]} />
      <primitive object={targets.left} position={[-W / 2 + 0.015, H * 0.42, 0]} />
      <primitive object={targets.right} position={[W / 2 - 0.015, H * 0.42, 0]} />
      {/* soft grazing washes down the rear + side wall finishes */}
      <spotLight
        position={[0, yTop, -D / 2 + 0.42]}
        target={targets.rear}
        color="#fff0d6"
        intensity={7.5}
        distance={5.5}
        decay={1.5}
        angle={0.95}
        penumbra={0.9}
      />
      <spotLight
        position={[-W / 2 + 0.34, yTop, 0]}
        target={targets.left}
        color="#eaf1ff"
        intensity={6}
        distance={5}
        decay={1.5}
        angle={1.0}
        penumbra={0.9}
      />
      <spotLight
        position={[W / 2 - 0.34, yTop, 0]}
        target={targets.right}
        color="#eaf1ff"
        intensity={6}
        distance={5}
        decay={1.5}
        angle={1.0}
        penumbra={0.9}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Handrails                                                           */
/* ------------------------------------------------------------------ */

const RAIL_STANDOFF = 0.055;

/** Rail geometry in local frame: wall face z=0, rail runs along X at y=0.9. */
function buildRailLocal(code: string, length: number): { rail: THREE.BufferGeometry[]; sleeve: THREE.BufferGeometry[] } {
  const rail: THREE.BufferGeometry[] = [];
  const sleeve: THREE.BufferGeometry[] = [];
  const z = RAIL_STANDOFF;
  const brackets = (y: number, r: number): void => {
    const n = length > 0.9 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const x = -length / 2 + (length * (i + 0.5)) / n;
      const b = new THREE.CylinderGeometry(r, r, z, 10);
      b.rotateX(Math.PI / 2);
      rail.push(translate(b, x, y, z / 2));
    }
  };
  const bar = (y: number, r: number, len: number, cx = 0): THREE.BufferGeometry => {
    const g = new THREE.CylinderGeometry(r, r, len, 14);
    g.rotateZ(Math.PI / 2);
    return translate(g, cx, y, z);
  };
  switch (code) {
    case 'HC-002': {
      rail.push(bar(0.84, 0.016, length), bar(0.96, 0.016, length));
      const n = Math.max(2, Math.round(length / 0.45));
      for (let i = 0; i <= n; i++) {
        const x = -length / 2 + (length * i) / n;
        const st = new THREE.CylinderGeometry(0.011, 0.011, 0.16, 10);
        rail.push(translate(st, x, 0.9, z));
        const foot = new THREE.CylinderGeometry(0.014, 0.014, z, 10);
        foot.rotateX(Math.PI / 2);
        rail.push(translate(foot, x, 0.9, z / 2));
      }
      break;
    }
    case 'HC-003': {
      rail.push(translate(boxGeo(length, 0.08, 0.014, 0.5), 0, 0.9, z));
      const n = length > 0.9 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const x = -length / 2 + (length * (i + 0.5)) / n;
        rail.push(translate(boxGeo(0.05, 0.05, z, 0.5), x, 0.9, z / 2));
      }
      break;
    }
    case 'HC-102': {
      rail.push(bar(0.9, 0.019, length));
      brackets(0.9, 0.012);
      sleeve.push(bar(0.9, 0.0215, length * 0.6));
      break;
    }
    case 'HC-104': {
      const R = 0.05;
      const straight = Math.max(0.1, length - 2 * R);
      rail.push(bar(0.9, 0.019, straight));
      brackets(0.9, 0.012);
      const xe = straight / 2;
      const right = quarterReturnGeo(R, 0.019);
      right.rotateX(Math.PI / 2);
      rail.push(translate(right, xe, 0.9, z - R));
      const left = quarterReturnGeo(R, 0.019);
      left.rotateZ(Math.PI);
      left.rotateX(-Math.PI / 2);
      rail.push(translate(left, -xe, 0.9, z - R));
      break;
    }
    default: {
      // HC-001 round bar with machined brackets + end caps
      rail.push(bar(0.9, 0.019, length));
      brackets(0.9, 0.012);
      for (const s of [-1, 1]) {
        const cap = new THREE.SphereGeometry(0.019, 12, 8);
        rail.push(translate(cap, (s * length) / 2, 0.9, z));
      }
      break;
    }
  }
  return { rail, sleeve };
}

function Handrails({ config, dims }: { config: CabinConfig; dims: CabinDims }): JSX.Element {
  const { W, D } = dims;
  const placement = config.handrailPlacement;
  const code = config.handrail;
  const railMat = getKickplateMaterial();
  const woodMat = code === 'HC-102' ? getWoodGripMaterial() : null;

  const { railGeos, sleeveGeos } = useMemo(() => {
    const railGeos: THREE.BufferGeometry[] = [];
    const sleeveGeos: THREE.BufferGeometry[] = [];
    const addWall = (
      segments: Array<[number, number]>,
      rotY: number,
      tx: number,
      tz: number,
      mapX: (worldZ: number) => number,
    ): void => {
      for (const [a, b] of segments) {
        const la = mapX(a);
        const lb = mapX(b);
        const lo = Math.min(la, lb);
        const hi = Math.max(la, lb);
        const len = hi - lo;
        if (len < 0.22) continue;
        const { rail, sleeve } = buildRailLocal(code, len);
        for (const g of rail) {
          g.translate((lo + hi) / 2, 0, 0);
          if (rotY !== 0) g.rotateY(rotY);
          g.translate(tx, 0, tz);
          railGeos.push(g);
        }
        for (const g of sleeve) {
          g.translate((lo + hi) / 2, 0, 0);
          if (rotY !== 0) g.rotateY(rotY);
          g.translate(tx, 0, tz);
          sleeveGeos.push(g);
        }
      }
    };
    const inset = 0.14;
    if (placement === 'rear' || placement === 'three-sides') {
      addWall([[-W / 2 + inset, W / 2 - inset]], 0, 0, -D / 2, (x) => x);
    }
    if (placement === 'sides' || placement === 'three-sides') {
      const excl = rightWallExclusions(config, dims);
      const zStart = -D / 2 + PANEL_T + inset;
      const zEnd = D / 2 - inset;
      // left wall: local X -> world -Z
      addWall([[zStart, zEnd]], Math.PI / 2, -W / 2, 0, (worldZ) => -worldZ);
      // right wall: local X -> world +Z, clear the COP
      addWall(railSegments(zStart, zEnd, excl), -Math.PI / 2, W / 2, 0, (worldZ) => worldZ);
    }
    return { railGeos, sleeveGeos };
  }, [W, D, placement, code, config, dims]);

  const railGeo = useDisposableList(() => [mergeParts(railGeos)], [railGeos]);
  const sleeveGeo = useDisposableList(() => (sleeveGeos.length ? [mergeParts(sleeveGeos)] : []), [sleeveGeos]);

  return (
    <group>
      {railGeo[0] && railGeo[0].attributes.position && railGeo[0].attributes.position.count > 0 && (
        <mesh geometry={railGeo[0]} material={railMat} dispose={null} />
      )}
      {sleeveGeo[0] && <mesh geometry={sleeveGeo[0]} material={woodMat ?? undefined} dispose={null} />}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Pass-2 simulation cues (additive, zero new textures)                  */
/* ------------------------------------------------------------------ */

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const smooth = (t: number): number => t * t * (3 - 2 * t);

/**
 * ARD battery-leveling descent cue: hold at 0 until phase 0.20, ease down to
 * −0.22 m by 0.70, then settle back to −0.15 m by 0.85 and hold.
 */
function ardOffsetY(p: number): number {
  if (p <= 0.2) return 0;
  if (p <= 0.7) return -0.22 * easeInOutCubic((p - 0.2) / 0.5);
  if (p <= 0.85) return -0.22 + 0.07 * easeInOutCubic((p - 0.7) / 0.15);
  return -0.15;
}

/** Seismic S-wave: damped lateral sway ≤ ±0.012 m over phase 0.65–1.0. */
function seismicSwayX(p: number): number {
  if (p < 0.65) return 0;
  const t = clamp01((p - 0.65) / 0.35);
  return 0.012 * (1 - t) * Math.sin(t * 30);
}

function additivePlaneMat(color: string): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    toneMapped: false,
  });
}

/* ------------------------------------------------------------------ */
/* Cabin assembly                                                      */
/* ------------------------------------------------------------------ */

export function CabinAssembly(props?: { xrayOpacity?: number; emergencyPower?: boolean }): JSX.Element {
  const config = useAppStore((s) => s.config);
  const simMode = useAppStore((s) => s.simMode);
  const xrayOpacity = props?.xrayOpacity ?? 1;
  const emergencyPower = props?.emergencyPower ?? false;
  const cutaway = xrayOpacity < 1;
  const showEmergency = emergencyPower || simMode === 'ard';
  const showWarmGlow = simMode === 'ard';
  const dims = useCabinDims();
  const { W, D, H } = dims;

  // getters called every render so the LRU sees live usage (no stale eviction
  // of mounted materials, which would orphan re-uploaded textures)
  const sideMat = getWallMaterial(config.sideWall);
  const rearMat = getWallMaterial(config.rearWall);
  const floorMat = getFloorMaterial(config.floor);
  const kickMat = getKickplateMaterial();
  const shellMat = getShellMaterial();
  const sideStyle = useMemo(() => classifyWall(config.sideWall), [config.sideWall]);
  const rearStyle = useMemo(() => classifyWall(config.rearWall), [config.rearWall]);

  // X-Ray cutaway: clone the shared outer-shell/wall materials (clones reuse
  // the same texture objects — texture count is unchanged) into single-pass
  // transparent panels. Frame, floor, kickplate, rails and COP stay solid.
  const cutMats = useMemo(() => {
    if (!cutaway) return null;
    const cut = (m: THREE.Material): THREE.Material => {
      const c = m.clone();
      c.transparent = true;
      c.opacity = xrayOpacity;
      c.depthWrite = false;
      c.side = THREE.DoubleSide;
      return c;
    };
    return { side: cut(sideMat), rear: cut(rearMat), shell: cut(shellMat) };
  }, [cutaway, xrayOpacity, sideMat, rearMat, shellMat]);
  useEffect(
    () => () => {
      if (cutMats) Object.values(cutMats).forEach((m) => m.dispose());
    },
    [cutMats],
  );

  // Emergency lighting (SNI 03-6574): cool-white LED cove strips + a warm
  // ceiling glow plane that dims during the ARD mains blackout. Plain
  // additive materials, mounted only while relevant — zero Pass-1 churn.
  const simMats = useMemo(() => {
    if (!showEmergency && !showWarmGlow) return null;
    return { led: additivePlaneMat('#dcecff'), warm: additivePlaneMat('#ffd9a6') };
  }, [showEmergency, showWarmGlow]);
  useEffect(
    () => () => {
      if (simMats) Object.values(simMats).forEach((m) => m.dispose());
    },
    [simMats],
  );

  const ledGeo = useMemo(() => {
    if (!showEmergency) return null;
    const strips: THREE.BufferGeometry[] = [];
    const left = new THREE.PlaneGeometry(D - 0.3, 0.024);
    left.rotateY(Math.PI / 2);
    strips.push(translate(left, -(W / 2 - 0.025), H - 0.06, 0));
    const right = new THREE.PlaneGeometry(D - 0.3, 0.024);
    right.rotateY(-Math.PI / 2);
    strips.push(translate(right, W / 2 - 0.025, H - 0.06, 0));
    const g = mergeParts(strips);
    g.clearGroups(); // 2 strips, 1 material → exactly 1 draw call
    return g;
  }, [showEmergency, W, D, H]);
  const warmGeo = useMemo(() => {
    if (!showWarmGlow) return null;
    const g = new THREE.PlaneGeometry(W - 0.3, D - 0.3);
    g.rotateX(Math.PI / 2); // face down into the cabin
    return translate(g, 0, H - 0.02, 0);
  }, [showWarmGlow, W, D, H]);
  useEffect(
    () => () => {
      ledGeo?.dispose();
      warmGeo?.dispose();
    },
    [ledGeo, warmGeo],
  );

  const coveMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#f0cfa2', toneMapped: false }),
    [],
  );
  useEffect(() => () => coveMat.dispose(), [coveMat]);

  const groupRef = useRef<THREE.Group>(null);

  // Static emergency state + transform reset when no simulation is running.
  useEffect(() => {
    if (simMats && simMode !== 'ard') simMats.led.opacity = emergencyPower ? 0.95 : 0;
    if (simMode === 'idle') groupRef.current?.position.set(0, 0, 0);
  }, [simMode, emergencyPower, simMats]);

  // Phase-driven cues. SimController owns invalidation while a sim runs;
  // this callback never invalidates, so idle frames stay free.
  useFrame(() => {
    const g = groupRef.current;
    if (!g) return;
    const { simMode: mode, simPhase: p } = useAppStore.getState();
    if (mode === 'ard') {
      g.position.set(0, ardOffsetY(p), 0);
      if (simMats) {
        // 0.00–0.20 blackout: warm ceiling glow fades out, cool LED takes over.
        const blackout = smooth(clamp01(p / 0.2));
        simMats.warm.opacity = 0.16 * smooth(clamp01(p / 0.03)) * (1 - blackout);
        const ledIn = smooth(clamp01((p - 0.04) / 0.16));
        simMats.led.opacity = 0.9 * ledIn * (1 + 0.03 * Math.sin(p * 90));
      }
    } else if (mode === 'seismic') {
      g.position.set(seismicSwayX(p), 0, 0);
    } else if (g.position.x !== 0 || g.position.y !== 0) {
      g.position.set(0, 0, 0);
    }
  });

  const geos = useMemo(
    () => buildCabinGeometries(W, D, H, sideStyle, rearStyle),
    [W, D, H, sideStyle, rearStyle],
  );
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

  // baked corner AO on floor + non-metal finishes
  useEffect(() => {
    const ao = getCornerAO();
    floorMat.aoMap = ao;
    floorMat.aoMapIntensity = 0.55;
    floorMat.needsUpdate = true;
  }, [floorMat]);

  return (
    <group ref={groupRef}>
      <WallWashLights W={W} D={D} H={H} />

      <mesh geometry={geos.rear} material={cutMats ? cutMats.rear : rearMat} dispose={null} />
      <mesh geometry={geos.left} material={cutMats ? cutMats.side : sideMat} dispose={null} />
      <mesh geometry={geos.right} material={cutMats ? cutMats.side : sideMat} dispose={null} />
      <mesh geometry={geos.dark} material={sharedMaterials.reveal} dispose={null} />
      <mesh geometry={geos.kick} material={kickMat} dispose={null} />
      <mesh geometry={geos.shell} material={cutMats ? cutMats.shell : shellMat} dispose={null} />
      <mesh geometry={geos.floor} material={floorMat} dispose={null} />
      <mesh geometry={geos.cove} material={coveMat} dispose={null} />

      <Handrails config={config} dims={dims} />

      {/* Real 3D tactile COP + optional EN 81-70 CD-400 side COP */}
      <CopHardware3D interactive />

      {/* Pass-2 sim cues: emergency LED cove strips + warm ceiling glow.
          Mounted only during ARD / emergencyPower; no textures, no lights. */}
      {simMats && showEmergency && ledGeo && (
        <mesh geometry={ledGeo} material={simMats.led} dispose={null} />
      )}
      {simMats && showWarmGlow && warmGeo && (
        <mesh geometry={warmGeo} material={simMats.warm} dispose={null} />
      )}
    </group>
  );
}
