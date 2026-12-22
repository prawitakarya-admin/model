/**
 * EscalatorTruss — painted-graphite steel Warren truss (heavier gauge on
 * FEH302 heavy-duty), side cladding that cuts away in X-Ray mode to reveal
 * the drive / tension / E-CON / auxiliary-brake internals in brighter satin
 * steel, and a soft floor contact-shadow footprint (1 tiny canvas texture).
 * ≤ 8 draw calls for the whole module.
 */
import { memo, useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { EscalatorLayout } from './escalatorMath';
import { ESCALATOR_LANDING_Y_M } from './escalatorMath';

type P2 = { z: number; y: number };
type V3 = [number, number, number];

function box(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

function beamAt(x: number, p1: P2, p2: P2, w: number, h: number): THREE.BufferGeometry {
  const dz = p2.z - p1.z;
  const dy = p2.y - p1.y;
  const len = Math.max(0.01, Math.hypot(dz, dy));
  const g = new THREE.BoxGeometry(w, h, len);
  const m = new THREE.Matrix4().makeRotationX(Math.atan2(-dy, dz));
  m.setPosition(x, (p1.y + p2.y) / 2, (p1.z + p2.z) / 2);
  g.applyMatrix4(m);
  return g;
}

/** Cylinder with its axis along X (drive shafts, sprockets, brake disc). */
function cylX(r: number, len: number, x: number, y: number, z: number, seg = 20): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.rotateZ(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}

function cylZ(r: number, len: number, x: number, y: number, z: number, seg = 10): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}

function quad(a: V3, b: V3, c: V3, d: V3): THREE.BufferGeometry {
  const ab = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const ad = new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
  const n = new THREE.Vector3().crossVectors(ab, ad).normalize();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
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

/** Soft elliptical contact-shadow gradient — the module's only texture (128×64). */
function makeShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 128, 64);
  ctx.save();
  ctx.translate(64, 32);
  ctx.scale(1, 0.5);
  const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.9)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.5)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(-64, -64, 128, 128);
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function buildAssets(layout: EscalatorLayout) {
  const W = layout.stepWidthM;
  const H = layout.topY;
  const yBot = layout.landingYM || ESCALATOR_LANDING_Y_M;
  const heavy = layout.heavyDuty ?? layout.modelId === 'FEH302';
  const depth = heavy ? 0.92 : 0.72; // truss depth below the top chord
  const gauge = heavy ? 0.11 : 0.075; // chord gauge
  const web = heavy ? 0.07 : 0.05; // diagonal / vertical gauge
  const xTruss = W / 2 + 0.07;
  const xClad = W / 2 + 0.105;
  const zBi = layout.inclineBottomZ;
  const zTi = layout.inclineTopZ;
  const zStart = layout.bottomEdgeZ - 0.1;
  const zEnd = layout.topEdgeZ + 0.1;

  const yTopAt = (z: number): number => {
    if (z >= zBi) return yBot - 0.1;
    if (z <= zTi) return H - 0.1;
    return yBot - 0.1 + ((H - yBot) * (zBi - z)) / (zBi - zTi);
  };

  // ── Warren truss members: chords + alternating diagonals + verticals + ties ──
  const members: THREE.BufferGeometry[] = [];
  const n = Math.max(4, Math.ceil((zStart - zEnd) / 0.9));
  const top: P2[] = [];
  const bot: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const z = zStart + ((zEnd - zStart) * i) / n;
    const y = yTopAt(z);
    top.push({ z, y });
    bot.push({ z, y: y - depth });
  }
  for (const s of [-1, 1]) {
    const x = s * xTruss;
    for (let i = 0; i < n; i++) {
      members.push(beamAt(x, top[i], top[i + 1], gauge, gauge));
      members.push(beamAt(x, bot[i], bot[i + 1], gauge, gauge));
      members.push(
        i % 2 === 0
          ? beamAt(x, bot[i], top[i + 1], web, web)
          : beamAt(x, top[i], bot[i + 1], web, web),
      );
    }
    for (let i = 0; i <= n; i++) {
      members.push(beamAt(x, top[i], bot[i], web * 0.8, web * 0.8));
    }
  }
  // Transverse floor ties + top portal ties (cutaway keeps these visible)
  for (let i = 0; i <= n; i += 2) {
    members.push(box(2 * xTruss, gauge * 0.8, gauge * 0.8, 0, bot[i].y, bot[i].z));
    members.push(box(2 * xTruss, gauge * 0.55, gauge * 0.55, 0, top[i].y, top[i].z));
  }
  const memberGeo = merge(members);

  // ── Side cladding panels split per side so X-Ray can cut away the near (+X) face ──
  const edgePts: P2[] = [
    { z: zStart + 0.05, y: yTopAt(zStart + 0.05) },
    { z: zBi, y: yTopAt(zBi) },
    { z: zTi, y: yTopAt(zTi) },
    { z: zEnd - 0.05, y: yTopAt(zEnd - 0.05) },
  ];
  const makeCladding = (s: number): THREE.BufferGeometry => {
    const x = s * xClad;
    const clad: THREE.BufferGeometry[] = [];
    for (let i = 0; i < edgePts.length - 1; i++) {
      const p1 = edgePts[i];
      const p2 = edgePts[i + 1];
      clad.push(
        quad(
          [x, p1.y + 0.03, p1.z],
          [x, p2.y + 0.03, p2.z],
          [x, p2.y - depth - 0.03, p2.z],
          [x, p1.y - depth - 0.03, p1.z],
        ),
      );
    }
    return merge(clad);
  };
  const claddingPosGeo = makeCladding(1);
  const claddingNegGeo = makeCladding(-1);

  // ── Internals (brighter satin steel, revealed by the X-Ray cutaway) ──
  const internals: THREE.BufferGeometry[] = [];
  const driveZ = zTi - 0.1;
  const driveY = H - 0.35;
  const tensZ = zBi + 0.15;
  const tensY = 0.35;

  // Drive: main shaft + twin sprockets + motor block + gearbox + aux brake disc
  internals.push(cylX(0.045, W + 0.24, 0, driveY, driveZ));
  internals.push(cylX(0.3, 0.06, -(W / 2 - 0.03), driveY, driveZ, 24));
  internals.push(cylX(0.3, 0.06, W / 2 - 0.03, driveY, driveZ, 24));
  internals.push(cylX(0.13, 0.14, W / 2 - 0.07, driveY, driveZ, 18));
  internals.push(box(0.3, 0.26, 0.36, -0.2, H - 0.58, zTi - 0.48));
  internals.push(box(0.2, 0.2, 0.22, 0.22, H - 0.55, zTi - 0.48));
  internals.push(cylX(0.17, 0.03, W / 2 + 0.085, driveY, driveZ, 24));

  // Tension carriage + bottom sprockets + spring rods + adjusters
  internals.push(box(W + 0.16, 0.1, 0.4, 0, 0.2, tensZ));
  internals.push(cylX(0.22, 0.06, -(W / 2 - 0.03), tensY, tensZ, 24));
  internals.push(cylX(0.22, 0.06, W / 2 - 0.03, tensY, tensZ, 24));
  internals.push(cylZ(0.02, 0.45, -(W / 2 - 0.08), 0.2, tensZ + 0.38));
  internals.push(cylZ(0.02, 0.45, W / 2 - 0.08, 0.2, tensZ + 0.38));
  internals.push(cylX(0.03, W + 0.2, 0, 0.2, tensZ));

  // Step-chain loops wrapping drive + tension sprockets (both sides)
  const r1 = 0.3;
  const r2 = 0.22;
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.03);
    const pts: THREE.Vector3[] = [];
    const push = (z: number, y: number) => pts.push(new THREE.Vector3(x, y, z));
    for (let i = 0; i <= 6; i++) {
      const phi = (i / 6) * Math.PI;
      push(driveZ - r1 * Math.sin(phi), driveY + r1 * Math.cos(phi));
    }
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      push(driveZ + (tensZ - driveZ) * t, driveY - r1 + (tensY - r2 - (driveY - r1)) * t);
    }
    for (let i = 0; i <= 6; i++) {
      const phi = (i / 6) * Math.PI;
      push(tensZ + r2 * Math.sin(phi), tensY - r2 * Math.cos(phi));
    }
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      push(tensZ + (driveZ - tensZ) * t, tensY + r2 + (driveY + r1 - (tensY + r2)) * t);
    }
    const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.05);
    internals.push(new THREE.TubeGeometry(curve, 140, 0.022, 6, true));
  }

  // Chain guard beams along the incline (left guard carries the hotspot)
  for (const s of [-1, 1]) {
    internals.push(
      beamAt(
        s * (W / 2 + 0.06),
        { z: zBi + 0.3, y: 0.15 },
        { z: zTi - 0.3, y: H - 0.5 },
        0.05,
        0.05,
      ),
    );
  }
  const internalsGeo = merge(internals);

  // ── E-CON dual controller cabinet under the top landing ──
  const cabZ = zTi - 0.35;
  const cabY = H - 0.72;
  const cabinetGeo = box(0.42, 0.52, 0.28, 0.15, cabY, cabZ);
  const stripGeo = box(0.3, 0.03, 0.012, 0.15, cabY + 0.18, cabZ + 0.145);
  // Tiny crimson accent: the aux main-shaft brake caliper
  const caliperGeo = box(0.1, 0.16, 0.12, W / 2 + 0.085, driveY + 0.17, driveZ);
  // Cutaway access hatch frame edge left on the +X face in X-Ray
  const shadowGeo = new THREE.PlaneGeometry(layout.trussLengthM + 0.6, layout.outerWidthM + 0.6);

  // ── Materials ──
  const memberMat = new THREE.MeshStandardMaterial({ color: '#3a3f45', metalness: 0.6, roughness: 0.5 });
  const claddingMat = new THREE.MeshStandardMaterial({
    color: '#2c3035',
    metalness: 0.5,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const claddingXrayMat = new THREE.MeshStandardMaterial({
    color: '#2c3035',
    metalness: 0.5,
    roughness: 0.45,
    transparent: true,
    opacity: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const internalsMat = new THREE.MeshStandardMaterial({ color: '#a7b0b8', metalness: 0.9, roughness: 0.28 });
  const cabinetMat = new THREE.MeshStandardMaterial({ color: '#3f454b', metalness: 0.4, roughness: 0.5 });
  const stripMat = new THREE.MeshStandardMaterial({
    color: '#0c1210',
    emissive: '#2ee6a8',
    emissiveIntensity: 1.4,
    metalness: 0,
    roughness: 0.6,
  });
  const caliperMat = new THREE.MeshStandardMaterial({ color: '#C8102E', metalness: 0.35, roughness: 0.4 });

  const shadowTex = makeShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex ?? undefined,
    color: shadowTex ? '#ffffff' : '#000000',
    transparent: true,
    opacity: shadowTex ? 0.32 : 0.1,
    depthWrite: false,
    toneMapped: false,
  });

  return {
    memberGeo,
    claddingPosGeo,
    claddingNegGeo,
    internalsGeo,
    cabinetGeo,
    stripGeo,
    caliperGeo,
    shadowGeo,
    memberMat,
    claddingMat,
    claddingXrayMat,
    internalsMat,
    cabinetMat,
    stripMat,
    caliperMat,
    shadowTex,
    shadowMat,
  };
}

export const EscalatorTruss = memo(function EscalatorTruss(props: {
  layout: EscalatorLayout;
  xrayMode: boolean;
}): JSX.Element {
  const { layout, xrayMode } = props;
  const a = useMemo(() => buildAssets(layout), [layout]);

  useEffect(() => {
    return () => {
      a.memberGeo.dispose();
      a.claddingPosGeo.dispose();
      a.claddingNegGeo.dispose();
      a.internalsGeo.dispose();
      a.cabinetGeo.dispose();
      a.stripGeo.dispose();
      a.caliperGeo.dispose();
      a.shadowGeo.dispose();
      a.memberMat.dispose();
      a.claddingMat.dispose();
      a.claddingXrayMat.dispose();
      a.internalsMat.dispose();
      a.cabinetMat.dispose();
      a.stripMat.dispose();
      a.caliperMat.dispose();
      a.shadowTex?.dispose();
      a.shadowMat.dispose();
    };
  }, [a]);

  return (
    <group>
      <mesh geometry={a.memberGeo} material={a.memberMat} castShadow={false} />
      {/* Near (+X) cladding cuts away in X-Ray; far side ghosts at 0.10 opacity */}
      {!xrayMode && (
        <mesh geometry={a.claddingPosGeo} material={a.claddingMat} castShadow={false} />
      )}
      <mesh
        geometry={a.claddingNegGeo}
        material={xrayMode ? a.claddingXrayMat : a.claddingMat}
        castShadow={false}
      />
      <mesh geometry={a.internalsGeo} material={a.internalsMat} castShadow={false} />
      <mesh geometry={a.cabinetGeo} material={a.cabinetMat} castShadow={false} />
      <mesh geometry={a.stripGeo} material={a.stripMat} castShadow={false} />
      <mesh geometry={a.caliperGeo} material={a.caliperMat} castShadow={false} />
      {/* Soft contact-shadow footprint (never a hard black rectangle) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.005, 0]}
        geometry={a.shadowGeo}
        material={a.shadowMat}
        castShadow={false}
        receiveShadow={false}
      />
    </group>
  );
});
