/**
 * EscalatorBalustrade — slim-glass or inclined-stainless balustrades with
 * chamfered 10 mm single-pass tempered glass (zero transmission), continuous
 * glossy black rubber handrail loops sweeping around 180° newels capped with
 * `NewelCapAsset`, red E-stop + key switch hardware, skirt deflector brushes,
 * and additive skirt/comb LED strips. Geometry is merged per material for lean
 * draw calls; textures ≤ 1.
 */
import { memo, useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BalustradeType, EscalatorConfig } from '../../types/sjec';
import type { EscalatorLayout } from './escalatorMath';
import { ESCALATOR_COMB_INSET_M, ESCALATOR_LANDING_Y_M } from './escalatorMath';
import { NewelCapAsset } from '../assets/MechAssetLoader';

const RAIL_H = 0.95; // handrail centerline above steps / landing
const GLASS_TOP = 0.9; // glass head below the steel cap
const GLASS_LO = 0.07; // glass foot tucked into the skirt channel
const GLASS_THICKNESS = 0.01; // 10 mm single-pass tempered glass
const GLASS_CHAMFER = 0.01; // chamfered polished edge
const SS_THICKNESS = 0.016;
const NEWEL_R = 0.12; // 180° handrail newel bend radius
const RAIL_DROP = 2 * NEWEL_R; // return handrail vertical drop
const RAIL_TUBE_R = 0.034;

type P2 = { z: number; y: number };
type V2 = [number, number];
type V3 = [number, number, number];

function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  rz = 0,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx !== 0 || rz !== 0) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz));
    m.setPosition(x, y, z);
    g.applyMatrix4(m);
  } else {
    g.translate(x, y, z);
  }
  return g;
}

/** Box beam between two profile points at a fixed x (length along local Z). */
function beam(x: number, p1: P2, p2: P2, w: number, h: number): THREE.BufferGeometry {
  const dz = p2.z - p1.z;
  const dy = p2.y - p1.y;
  const len = Math.max(0.01, Math.hypot(dz, dy));
  const g = new THREE.BoxGeometry(w, h, len);
  const m = new THREE.Matrix4().makeRotationX(Math.atan2(-dy, dz));
  m.setPosition(x, (p1.y + p2.y) / 2, (p1.z + p2.z) / 2);
  g.applyMatrix4(m);
  return g;
}

/** Cylinder with its axis along world Z (newel E-stop buttons / key barrels). */
function cylZ(r: number, len: number, x: number, y: number, z: number, seg = 14): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 0) return new THREE.BufferGeometry();
  const fallback = parts[0].clone();
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (merged) {
    fallback.dispose();
    return merged;
  }
  return fallback;
}

/**
 * Chamfer-edged vertical panel spanning p1→p2 between heights lo/hi above the
 * step line. Built as a thin extrusion of the (z,y) parallelogram along X so
 * the glass thickness stays exactly 10 mm and corners carry a real chamfer.
 */
function chamferedPanel(
  p1: P2,
  p2: P2,
  xPlane: number,
  lo: number,
  hi: number,
  thickness: number,
  chamfer: number,
): THREE.BufferGeometry {
  const raw: V2[] = [
    [-p1.z, p1.y + lo],
    [-p2.z, p2.y + lo],
    [-p2.z, p2.y + hi],
    [-p1.z, p1.y + hi],
  ];
  // Ensure CCW winding so ExtrudeGeometry normals point consistently.
  let area = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  if (area < 0) raw.reverse();

  const n = raw.length;
  const pts: V2[] = [];
  for (let i = 0; i < n; i++) {
    const prev = raw[(i + n - 1) % n];
    const cur = raw[i];
    const next = raw[(i + 1) % n];
    let vx = cur[0] - prev[0];
    let vy = cur[1] - prev[1];
    let l = Math.hypot(vx, vy) || 1;
    vx /= l;
    vy /= l;
    pts.push([cur[0] - vx * chamfer, cur[1] - vy * chamfer]);
    vx = next[0] - cur[0];
    vy = next[1] - cur[1];
    l = Math.hypot(vx, vy) || 1;
    vx /= l;
    vy /= l;
    pts.push([cur[0] + vx * chamfer, cur[1] + vy * chamfer]);
  }

  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    steps: 1,
    curveSegments: 1,
  });
  // Local z (extrusion) → world X thickness; local x (-z) → world Z.
  geo.translate(0, 0, -thickness / 2);
  geo.rotateY(-Math.PI / 2);
  geo.translate(xPlane, 0, 0);
  return geo;
}

interface BalustradeGeometry {
  panelGeo: THREE.BufferGeometry;
  steelGeo: THREE.BufferGeometry;
  rubberGeo: THREE.BufferGeometry;
  redGeo: THREE.BufferGeometry;
  ledSkirtGeo: THREE.BufferGeometry;
  ledCombGeo: THREE.BufferGeometry;
  newelCaps: { position: V3; rotation: V3 }[];
}

function buildGeometry(layout: EscalatorLayout, balustrade: BalustradeType): BalustradeGeometry {
  const yBot = layout.landingYM || ESCALATOR_LANDING_Y_M;
  const H = layout.topY;
  const W = layout.stepWidthM;
  const Wo = layout.outerWidthM;
  const combInset = layout.combInsetM || ESCALATOR_COMB_INSET_M;
  const zBc = layout.bottomEdgeZ - combInset;
  const zTc = layout.topEdgeZ + combInset;
  const zBi = layout.inclineBottomZ;
  const zTi = layout.inclineTopZ;

  const xPanel = W / 2 + 0.06;
  const xSkirt = W / 2 + 0.045;
  const xRail = xPanel;

  const panels: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const rubber: THREE.BufferGeometry[] = [];
  const red: THREE.BufferGeometry[] = [];
  const ledSkirt: THREE.BufferGeometry[] = [];
  const ledComb: THREE.BufferGeometry[] = [];

  const profileSegs: [P2, P2][] = [
    [{ z: zBc, y: yBot }, { z: zBi, y: yBot }],
    [{ z: zBi, y: yBot }, { z: zTi, y: H }],
    [{ z: zTi, y: H }, { z: zTc, y: H }],
  ];

  const isGlass = balustrade === 'slim-glass';
  const panelThickness = isGlass ? GLASS_THICKNESS : SS_THICKNESS;
  const panelChamfer = isGlass ? GLASS_CHAMFER : 0.012;

  for (const s of [-1, 1]) {
    const xg = s * xPanel;

    // ── Chamfered glass / inclined stainless panels following the profile ──
    for (const [p1, p2] of profileSegs) {
      panels.push(
        chamferedPanel(
          p1,
          p2,
          xg,
          GLASS_LO,
          GLASS_TOP,
          panelThickness,
          panelChamfer,
        ),
      );
    }

    // ── Brushed-steel base skirt (≤0.28 m) + top cap + newel end posts ──
    for (const [p1, p2] of profileSegs) {
      steel.push(
        beam(s * xSkirt, { z: p1.z, y: p1.y + 0.14 }, { z: p2.z, y: p2.y + 0.14 }, 0.03, 0.28),
      );
      steel.push(
        beam(
          xg,
          { z: p1.z, y: p1.y + 0.925 },
          { z: p2.z, y: p2.y + 0.925 },
          0.058,
          0.05,
        ),
      );
      // Additive skirt LED strip tucked along the step-side lower skirt.
      ledSkirt.push(
        beam(
          s * (W / 2 + 0.014),
          { z: p1.z, y: p1.y + 0.02 },
          { z: p2.z, y: p2.y + 0.02 },
          0.014,
          0.014,
        ),
      );
      // Skirt deflector brush strips (dark bristles along every step edge).
      rubber.push(
        beam(
          s * (W / 2 + 0.022),
          { z: p1.z, y: p1.y + 0.062 },
          { z: p2.z, y: p2.y + 0.062 },
          0.028,
          0.056,
        ),
      );
    }

    // Newel end posts (revised slim steel cheeks carrying the cap + hardware)
    steel.push(box(0.06, 0.82, 0.16, xg, yBot + 0.45, zBc));
    steel.push(box(0.06, 0.82, 0.16, xg, H + 0.45, zTc));

    // ── Anti-climb guard: angled plate at the lower landing outer edge ──
    steel.push(
      box(
        0.24,
        0.02,
        0.36,
        s * (Wo / 2 - 0.1),
        0.66,
        layout.bottomEdgeZ - 0.9,
        0,
        s * 0.55,
      ),
    );

    // ── Continuous glossy black rubber handrail loop ──
    const pts: THREE.Vector3[] = [];
    const push = (z: number, y: number) => pts.push(new THREE.Vector3(xg, y, z));
    const flatN = 4;
    const incN = 6;
    const base = yBot + RAIL_H;
    const topRail = H + RAIL_H;
    const retBot = base - RAIL_DROP;
    const retTop = topRail - RAIL_DROP;

    for (let i = 0; i <= flatN; i++) {
      push(zBc + ((zBi - zBc) * i) / flatN, base);
    }
    for (let i = 1; i <= incN; i++) {
      const t = i / incN;
      push(zBi + (zTi - zBi) * t, base + (H - yBot) * t);
    }
    for (let i = 1; i <= flatN; i++) {
      push(zTi + ((zTc - zTi) * i) / flatN, topRail);
    }
    // Top newel 180° around the NewelCapAsset (bulges toward −Z)
    const topArcN = 9;
    for (let i = 1; i <= topArcN; i++) {
      const phi = (i / topArcN) * Math.PI;
      push(zTc - NEWEL_R * Math.sin(phi), topRail - NEWEL_R + NEWEL_R * Math.cos(phi));
    }
    // Return flat under the top landing, toward +Z
    for (let i = 1; i <= flatN; i++) {
      push(zTc + ((zTi - zTc) * i) / flatN, retTop);
    }
    // Return incline down, toward +Z
    for (let i = 1; i <= incN; i++) {
      const t = i / incN;
      push(zTi + (zBi - zTi) * t, retTop - (H - yBot) * t);
    }
    // Return flat under the bottom landing, toward +Z
    for (let i = 1; i <= flatN; i++) {
      push(zBi + ((zBc - zBi) * i) / flatN, retBot);
    }
    // Bottom newel 180° around the NewelCapAsset (bulges toward +Z)
    const botArcN = 9;
    for (let i = 1; i <= botArcN; i++) {
      const phi = (i / botArcN) * Math.PI;
      push(zBc + NEWEL_R * Math.sin(phi), base - NEWEL_R - NEWEL_R * Math.cos(phi));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
    rubber.push(new THREE.TubeGeometry(curve, 200, RAIL_TUBE_R, 8, true));
  }

  // ── Newel hardware: red E-stop (left newel) + key switch (right newel) ──
  for (const end of [0, 1]) {
    const yBase = end === 0 ? yBot : H;
    const zNewel = end === 0 ? zBc : zTc;
    const dirOut = end === 0 ? 1 : -1;
    const zFace = zNewel + dirOut * 0.08;
    const yHw = yBase + 0.62;

    // Red mushroom E-stop on the left cheek
    const xStop = -xRail;
    steel.push(cylZ(0.045, 0.012, xStop, yHw, zFace + dirOut * 0.006, 16));
    red.push(cylZ(0.036, 0.012, xStop, yHw, zFace + dirOut * 0.016, 16));
    red.push(cylZ(0.028, 0.028, xStop, yHw, zFace + dirOut * 0.034, 16));

    // Key switch barrel on the right cheek
    const xKey = xRail;
    steel.push(cylZ(0.026, 0.014, xKey, yHw, zFace + dirOut * 0.007, 14));
    steel.push(cylZ(0.019, 0.028, xKey, yHw, zFace + dirOut * 0.024, 14));
    // Dark key slot (dark rubber material)
    rubber.push(
      box(0.005, 0.022, 0.012, xKey, yHw, zFace + dirOut * 0.04),
    );
  }

  // ── Additive comb-edge LED strips under both stationary comb plates ──
  ledComb.push(box(W + 0.07, 0.012, 0.022, 0, yBot - 0.004, zBc + 0.105));
  ledComb.push(box(W + 0.07, 0.012, 0.022, 0, H - 0.004, zTc - 0.105));

  const newelCaps: { position: V3; rotation: V3 }[] = [];
  const yCapBot = yBot + RAIL_H - NEWEL_R;
  const yCapTop = H + RAIL_H - NEWEL_R;
  for (const s of [-1, 1]) {
    newelCaps.push({ position: [s * xRail, yCapBot, zBc], rotation: [0, 0, 0] });
    newelCaps.push({ position: [s * xRail, yCapTop, zTc], rotation: [0, Math.PI, 0] });
  }

  return {
    panelGeo: mergeParts(panels),
    steelGeo: mergeParts(steel),
    rubberGeo: mergeParts(rubber),
    redGeo: mergeParts(red),
    ledSkirtGeo: mergeParts(ledSkirt),
    ledCombGeo: mergeParts(ledComb),
    newelCaps,
  };
}

interface BalustradeMaterials {
  panelMat: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  rubberMat: THREE.MeshStandardMaterial;
  redMat: THREE.MeshStandardMaterial;
  ledSkirtMat: THREE.MeshBasicMaterial;
  ledCombMat: THREE.MeshBasicMaterial;
}

function buildMaterials(
  balustrade: BalustradeType,
  xrayMode: boolean,
): BalustradeMaterials {
  const panelMat: THREE.MeshStandardMaterial =
    balustrade === 'slim-glass'
      ? new THREE.MeshStandardMaterial({
          color: '#d2e4ea',
          transparent: true,
          opacity: xrayMode ? 0.12 : 0.22,
          roughness: 0.06,
          metalness: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({
          color: '#b7bcc2',
          metalness: 0.88,
          roughness: 0.28,
          transparent: xrayMode,
          opacity: xrayMode ? 0.4 : 1,
          depthWrite: !xrayMode,
          side: THREE.DoubleSide,
        });

  return {
    panelMat,
    steelMat: new THREE.MeshStandardMaterial({
      color: '#c8ccd2',
      metalness: 0.86,
      roughness: 0.3,
    }),
    rubberMat: new THREE.MeshStandardMaterial({
      color: '#111316',
      metalness: 0.08,
      roughness: 0.22,
    }),
    redMat: new THREE.MeshStandardMaterial({
      color: '#c8102e',
      metalness: 0.25,
      roughness: 0.36,
    }),
    ledSkirtMat: new THREE.MeshBasicMaterial({
      color: '#eaf6ff',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
    ledCombMat: new THREE.MeshBasicMaterial({
      color: '#ffe9c2',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  };
}

export const EscalatorBalustrade = memo(function EscalatorBalustrade(props: {
  layout: EscalatorLayout;
  xrayMode: boolean;
  /** Optional additive config; frozen two-prop calls default to slim glass + LEDs on. */
  config?: EscalatorConfig;
}): JSX.Element {
  const { layout, xrayMode, config } = props;
  const balustrade: BalustradeType = config?.balustrade ?? 'slim-glass';
  const skirtLed = config?.skirtLed ?? true;
  const combLed = config?.combLed ?? true;

  const geo = useMemo(() => buildGeometry(layout, balustrade), [layout, balustrade]);
  const mats = useMemo(
    () => buildMaterials(balustrade, xrayMode),
    [balustrade, xrayMode],
  );

  useEffect(() => {
    return () => {
      geo.panelGeo.dispose();
      geo.steelGeo.dispose();
      geo.rubberGeo.dispose();
      geo.redGeo.dispose();
      geo.ledSkirtGeo.dispose();
      geo.ledCombGeo.dispose();
    };
  }, [geo]);

  useEffect(() => {
    return () => {
      mats.panelMat.dispose();
      mats.steelMat.dispose();
      mats.rubberMat.dispose();
      mats.redMat.dispose();
      mats.ledSkirtMat.dispose();
      mats.ledCombMat.dispose();
    };
  }, [mats]);

  return (
    <group>
      <mesh geometry={geo.panelGeo} material={mats.panelMat} castShadow={false} renderOrder={2} />
      <mesh geometry={geo.steelGeo} material={mats.steelMat} castShadow={false} />
      <mesh geometry={geo.rubberGeo} material={mats.rubberMat} castShadow={false} />
      <mesh geometry={geo.redGeo} material={mats.redMat} castShadow={false} />
      {skirtLed && (
        <mesh
          geometry={geo.ledSkirtGeo}
          material={mats.ledSkirtMat}
          castShadow={false}
          renderOrder={3}
        />
      )}
      {combLed && (
        <mesh
          geometry={geo.ledCombGeo}
          material={mats.ledCombMat}
          castShadow={false}
          renderOrder={3}
        />
      )}
      {geo.newelCaps.map((cap, i) => (
        <NewelCapAsset key={i} position={cap.position} rotation={cap.rotation} />
      ))}
    </group>
  );
});
