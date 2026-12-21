/**
 * EscalatorBalustrade — slim-glass or inclined-ss balustrades, continuous dark
 * rubber handrail loops, yellow comb plates, skirt brushes, anti-climb guards
 * and additive skirt/comb LED lines. Everything is merged per material:
 * ≤ 6 draw calls for the whole module. Glass is single-pass transparent
 * (opacity 0.24, roughness 0.06, depthWrite:false) — zero transmission.
 */
import { memo, useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { EscalatorConfig } from '../../types/sjec';
import type { EscalatorLayout } from './escalatorMath';

const LANDING_Y = 0.03;
const COMB_INSET = 0.28;
const RAIL_H = 0.95; // handrail centerline above steps / landing
const GLASS_TOP = 0.9; // glass head below the steel cap
const RAIL_DROP = 0.16; // handrail return run below the top run
const NEWEL_R = 0.08;

type P2 = { z: number; y: number };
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
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz));
  m.setPosition(x, y, z);
  g.applyMatrix4(m);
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

/** Double-sided-ready quad with consistent position/normal/uv attributes. */
function quad(a: V3, b: V3, c: V3, d: V3): THREE.BufferGeometry {
  const ab = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const ad = new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
  const n = new THREE.Vector3().crossVectors(ab, ad).normalize();
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3),
  );
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      [n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z],
      3,
    ),
  );
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged ?? new THREE.BufferGeometry();
}

/** Landing → incline → landing profile shared by panels, skirts, caps and LEDs. */
function profile(layout: EscalatorLayout) {
  const yBot = LANDING_Y;
  const H = layout.topY;
  const zBc = layout.bottomEdgeZ - COMB_INSET;
  const zTc = layout.topEdgeZ + COMB_INSET;
  const pB: P2 = { z: zBc, y: yBot };
  const pBi: P2 = { z: layout.inclineBottomZ, y: yBot };
  const pTi: P2 = { z: layout.inclineTopZ, y: H };
  const pT: P2 = { z: zTc, y: H };
  return { yBot, H, zBc, zTc, segs: [[pB, pBi], [pBi, pTi], [pTi, pT]] as [P2, P2][] };
}

function buildAssets(layout: EscalatorLayout, balustrade: EscalatorConfig['balustrade']) {
  const { yBot, H, zBc, zTc, segs } = profile(layout);
  const W = layout.stepWidthM;
  const Wo = layout.outerWidthM;
  const xGlass = W / 2 + 0.06;
  const xSkirt = W / 2 + 0.045;
  const alpha = Math.atan2(H - yBot, layout.inclineRunM);

  const panels: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const rubber: THREE.BufferGeometry[] = [];
  const comb: THREE.BufferGeometry[] = [];
  const ledSkirt: THREE.BufferGeometry[] = [];
  const ledComb: THREE.BufferGeometry[] = [];

  for (const s of [-1, 1]) {
    const xg = s * xGlass;

    // ── Glass / stainless panels following the full profile ──
    for (const [p1, p2] of segs) {
      const lo = 0.06;
      const hi = GLASS_TOP;
      panels.push(
        quad(
          [xg, p1.y + lo, p1.z],
          [xg, p2.y + lo, p2.z],
          [xg, p2.y + hi, p2.z],
          [xg, p1.y + hi, p1.z],
        ),
      );
    }

    // ── Brushed-steel base skirt (≤0.28 m) + top cap + newel end posts ──
    for (const [p1, p2] of segs) {
      steel.push(beam(s * xSkirt, { z: p1.z, y: p1.y + 0.14 }, { z: p2.z, y: p2.y + 0.14 }, 0.024, 0.28));
      steel.push(beam(xg, { z: p1.z, y: p1.y + 0.925 }, { z: p2.z, y: p2.y + 0.925 }, 0.05, 0.05));
      ledSkirt.push(
        beam(s * (W / 2 + 0.012), { z: p1.z, y: p1.y + 0.015 }, { z: p2.z, y: p2.y + 0.015 }, 0.014, 0.014),
      );
    }
    steel.push(box(0.05, GLASS_TOP, 0.22, xg, yBot + GLASS_TOP / 2, zBc + 0.06));
    steel.push(box(0.05, GLASS_TOP, 0.22, xg, H + GLASS_TOP / 2, zTc - 0.06));

    // ── Anti-climb guard: angled plate at the lower landing outer edge ──
    steel.push(box(0.24, 0.02, 0.36, s * (Wo / 2 - 0.1), 0.66, layout.bottomEdgeZ - 0.9, 0, s * 0.55));

    // ── Skirt deflector brushes along the lower skirt ──
    rubber.push(box(0.022, 0.05, Math.max(0.2, zBc - layout.inclineBottomZ) + 0.1, s * (W / 2 + 0.018), yBot + 0.055, (zBc + layout.inclineBottomZ) / 2));
    rubber.push(
      beam(
        s * (W / 2 + 0.018),
        { z: layout.inclineBottomZ, y: yBot + 0.055 },
        {
          z: layout.inclineBottomZ - 0.9 * Math.cos(alpha),
          y: yBot + 0.9 * Math.sin(alpha) + 0.055,
        },
        0.022,
        0.05,
      ),
    );

    // ── Continuous handrail loop (rounded newel ends, return run inside) ──
    const pts: THREE.Vector3[] = [];
    const push = (z: number, y: number) => pts.push(new THREE.Vector3(xg, y, z));
    const flatN = 4;
    const incN = 6;
    for (let i = 0; i <= flatN; i++) push(zBc + ((layout.inclineBottomZ - zBc) * i) / flatN, yBot + RAIL_H);
    for (let i = 1; i <= incN; i++) {
      const t = i / incN;
      push(layout.inclineBottomZ + (layout.inclineTopZ - layout.inclineBottomZ) * t, yBot + (H - yBot) * t + RAIL_H);
    }
    for (let i = 1; i <= flatN; i++) push(layout.inclineTopZ + ((zTc - layout.inclineTopZ) * i) / flatN, H + RAIL_H);
    for (let i = 1; i <= 6; i++) {
      const phi = (i / 6) * Math.PI;
      push(zTc - NEWEL_R * Math.sin(phi), H + RAIL_H - NEWEL_R + NEWEL_R * Math.cos(phi));
    }
    const ret = RAIL_H - RAIL_DROP;
    for (let i = 1; i <= flatN; i++) push(zTc + ((layout.inclineTopZ - zTc) * i) / flatN, H + ret);
    for (let i = 1; i <= incN; i++) {
      const t = i / incN;
      push(layout.inclineTopZ + (layout.inclineBottomZ - layout.inclineTopZ) * t, H - (H - yBot) * t + ret);
    }
    for (let i = 1; i <= flatN; i++) push(layout.inclineBottomZ + ((zBc - layout.inclineBottomZ) * i) / flatN, yBot + ret);
    for (let i = 1; i <= 6; i++) {
      const phi = (i / 6) * Math.PI;
      push(zBc + NEWEL_R * Math.sin(phi), yBot + RAIL_H - NEWEL_R - NEWEL_R * Math.cos(phi));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.08);
    rubber.push(new THREE.TubeGeometry(curve, 200, 0.034, 8, true));

    // ── Comb LED under the comb plate at this side's landing end ──
    // (full-width plates below; LED strips run under both ends)
  }

  // ── Yellow comb plates + teeth at both landing ends ──
  const teeth = 15;
  for (const end of [0, 1]) {
    const y = end === 0 ? yBot : H;
    const zPlate = end === 0 ? zBc + 0.02 : zTc - 0.02;
    const zTeeth = end === 0 ? zBc - 0.045 : zTc + 0.045;
    comb.push(box(W + 0.08, 0.035, 0.1, 0, y + 0.005, zPlate));
    for (let i = 0; i < teeth; i++) {
      const x = -W / 2 + 0.03 + ((W - 0.06) * i) / (teeth - 1);
      comb.push(box(0.018, 0.022, 0.07, x, y + 0.012, zTeeth));
    }
    ledComb.push(box(W + 0.06, 0.014, 0.05, 0, y - 0.012, end === 0 ? zBc + 0.03 : zTc - 0.03));
  }

  const panelGeo = merge(panels);
  const steelGeo = merge(steel);
  const rubberGeo = merge(rubber);
  const combGeo = merge(comb);
  const ledSkirtGeo = merge(ledSkirt);
  const ledCombGeo = merge(ledComb);

  const panelMat =
    balustrade === 'slim-glass'
      ? new THREE.MeshStandardMaterial({
          color: '#cfe0e6',
          transparent: true,
          opacity: 0.24,
          roughness: 0.06,
          metalness: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({
          color: '#b7bcc2',
          metalness: 0.85,
          roughness: 0.3,
          side: THREE.DoubleSide,
        });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#c8ccd2', metalness: 0.85, roughness: 0.32 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: '#1c1e20', metalness: 0.05, roughness: 0.85 });
  const combMat = new THREE.MeshStandardMaterial({
    color: '#f5b301',
    metalness: 0.1,
    roughness: 0.5,
    emissive: '#6e5200',
    emissiveIntensity: 0.12,
  });
  const ledSkirtMat = new THREE.MeshBasicMaterial({
    color: '#eaf6ff',
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const ledCombMat = new THREE.MeshBasicMaterial({
    color: '#ffe9c2',
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  return { panelGeo, steelGeo, rubberGeo, combGeo, ledSkirtGeo, ledCombGeo, panelMat, steelMat, rubberMat, combMat, ledSkirtMat, ledCombMat };
}

export const EscalatorBalustrade = memo(function EscalatorBalustrade(props: {
  layout: EscalatorLayout;
  config: EscalatorConfig;
}): JSX.Element {
  const { layout, config } = props;

  const a = useMemo(
    () => buildAssets(layout, config.balustrade),
    [layout, config.balustrade],
  );

  useEffect(() => {
    return () => {
      a.panelGeo.dispose();
      a.steelGeo.dispose();
      a.rubberGeo.dispose();
      a.combGeo.dispose();
      a.ledSkirtGeo.dispose();
      a.ledCombGeo.dispose();
      a.panelMat.dispose();
      a.steelMat.dispose();
      a.rubberMat.dispose();
      a.combMat.dispose();
      a.ledSkirtMat.dispose();
      a.ledCombMat.dispose();
    };
  }, [a]);

  return (
    <group>
      <mesh geometry={a.panelGeo} material={a.panelMat} castShadow={false} />
      <mesh geometry={a.steelGeo} material={a.steelMat} castShadow={false} />
      <mesh geometry={a.rubberGeo} material={a.rubberMat} castShadow={false} />
      <mesh geometry={a.combGeo} material={a.combMat} castShadow={false} />
      {config.skirtLed && (
        <mesh geometry={a.ledSkirtGeo} material={a.ledSkirtMat} castShadow={false} />
      )}
      {config.combLed && (
        <mesh geometry={a.ledCombGeo} material={a.ledCombMat} castShadow={false} />
      )}
    </group>
  );
});