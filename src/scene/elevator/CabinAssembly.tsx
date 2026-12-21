import { useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import type { CabinConfig } from '../../types/sjec';
import { boxGeo, mergeParts, plainBoxGeo, quarterReturnGeo, translate } from '../geometry';
import { useCabinDims, useDisposableList } from '../hooks';
import type { CabinDims } from '../hooks';
import { getCopMaterial, getCd400Material } from '../materials/copCanvasTex';
import {
  getCornerAO,
  getFloorMaterial,
  getKickplateMaterial,
  getShellMaterial,
  getWallMaterial,
  getWoodGripMaterial,
  sharedMaterials,
} from '../materials/pbrLibrary';
import { getCopPlacement, railSegments, rightWallExclusions } from '../placement';

const PANEL_T = 0.03; // interior cassette panel thickness
const REVEAL_W = 0.005; // 5 mm reveal channel
const SHELL_T = 0.055; // 55 mm exterior structural shell

interface WallParts {
  panels: THREE.BufferGeometry[];
  dark: THREE.BufferGeometry[];
  kick: THREE.BufferGeometry[];
}

/** 3-panel cassette wall in local frame: inner face at z=0, outward = -Z. */
function cassetteWall(span: number, height: number): WallParts {
  const panels: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const kick: THREE.BufferGeometry[] = [];
  const pw = (span - 2 * REVEAL_W) / 3;
  for (let i = 0; i < 3; i++) {
    const cx = -span / 2 + pw / 2 + i * (pw + REVEAL_W);
    panels.push(translate(boxGeo(pw, height, PANEL_T, 0.75), cx, height / 2, -PANEL_T / 2));
    if (i < 2) {
      const gx = cx + pw / 2 + REVEAL_W / 2;
      // reveal channel recessed 8 mm from the panel face
      dark.push(translate(boxGeo(REVEAL_W, height, 0.024, 0.75), gx, height / 2, -0.004));
    }
  }
  // 4 mm shadow trim at ceiling junction + 15 mm floor shadow gap
  dark.push(translate(boxGeo(span, 0.006, 0.02, 0.75), 0, height - 0.003, -0.004));
  dark.push(translate(boxGeo(span, 0.015, 0.02, 0.75), 0, 0.0075, -0.004));
  // 100 mm brushed kickplate, 12 mm proud
  kick.push(translate(boxGeo(span, 0.1, 0.012, 0.5), 0, 0.065, 0.006));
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
}

function buildCabinGeometries(W: number, D: number, H: number): CabinGeos {
  const sideSpan = D - PANEL_T;
  const sideCenterZ = PANEL_T / 2;
  const rear = cassetteWall(W, H);
  const left = cassetteWall(sideSpan, H);
  const right = cassetteWall(sideSpan, H);
  orient(rear.panels, 0, 0, 0, -D / 2);
  orient(rear.dark, 0, 0, 0, -D / 2);
  orient(rear.kick, 0, 0, 0, -D / 2);
  orient(left.panels, Math.PI / 2, -W / 2, 0, sideCenterZ);
  orient(left.dark, Math.PI / 2, -W / 2, 0, sideCenterZ);
  orient(left.kick, Math.PI / 2, -W / 2, 0, sideCenterZ);
  orient(right.panels, -Math.PI / 2, W / 2, 0, sideCenterZ);
  orient(right.dark, -Math.PI / 2, W / 2, 0, sideCenterZ);
  orient(right.kick, -Math.PI / 2, W / 2, 0, sideCenterZ);

  // Exterior structural graphite shell (55 mm) + header ring + plinth
  const shellParts: THREE.BufferGeometry[] = [];
  const shellH = H + 0.12;
  const shellY = (H - 0.12) / 2;
  const sx = W / 2 + PANEL_T + SHELL_T / 2;
  shellParts.push(translate(boxGeo(SHELL_T, shellH, D, 1.2), -sx, shellY, 0));
  shellParts.push(translate(boxGeo(SHELL_T, shellH, D, 1.2), sx, shellY, 0));
  shellParts.push(translate(boxGeo(W + 2 * PANEL_T + 2 * SHELL_T, shellH, SHELL_T, 1.2), 0, shellY, -D / 2 - PANEL_T - SHELL_T / 2));
  // top structural header ring
  const beamY = H + 0.06;
  const outerW = W + 2 * PANEL_T + 2 * SHELL_T;
  shellParts.push(translate(boxGeo(outerW, 0.12, SHELL_T, 1.2), 0, beamY, D / 2 + SHELL_T / 2));
  shellParts.push(translate(boxGeo(outerW, 0.12, SHELL_T, 1.2), 0, beamY, -D / 2 - PANEL_T - SHELL_T / 2));
  shellParts.push(translate(boxGeo(SHELL_T, 0.12, D, 1.2), -sx, beamY, 0));
  shellParts.push(translate(boxGeo(SHELL_T, 0.12, D, 1.2), sx, beamY, 0));
  // steel base plinth 120 mm tall, top tucked under the floor slab (no coplanar z-fight)
  shellParts.push(translate(boxGeo(W + 0.22, 0.12, D + 0.22, 1.2), 0, -0.08, 0));

  return {
    rear: mergeParts(rear.panels),
    left: mergeParts(left.panels),
    right: mergeParts(right.panels),
    dark: mergeParts([...rear.dark, ...left.dark, ...right.dark]),
    kick: mergeParts([...rear.kick, ...left.kick, ...right.kick]),
    shell: mergeParts(shellParts),
    floor: translate(plainBoxGeo(W, 0.02, D), 0, -0.01, 0),
  };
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
/* Cabin assembly                                                      */
/* ------------------------------------------------------------------ */

export function CabinAssembly(): JSX.Element {
  const config = useAppStore((s) => s.config);
  const locale = useAppStore((s) => s.locale);
  const dims = useCabinDims();
  const { W, D, H } = dims;

  // getters called every render so the LRU sees live usage (no stale eviction
  // of mounted materials, which would orphan re-uploaded textures)
  const sideMat = getWallMaterial(config.sideWall);
  const rearMat = getWallMaterial(config.rearWall);
  const floorMat = getFloorMaterial(config.floor);
  const kickMat = getKickplateMaterial();
  const shellMat = getShellMaterial();

  const geos = useMemo(() => buildCabinGeometries(W, D, H), [W, D, H]);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

  // baked corner AO on floor + non-metal finishes
  useEffect(() => {
    const ao = getCornerAO();
    floorMat.aoMap = ao;
    floorMat.aoMapIntensity = 0.55;
    floorMat.needsUpdate = true;
  }, [floorMat]);

  const cop = getCopPlacement(config, dims);
  const copMat = getCopMaterial({
    cop: config.cop,
    display: config.display,
    button: config.button,
    modelId: config.modelId,
    capacityId: config.capacityId,
    locale,
    faceW: cop.width - 0.008,
    faceH: cop.height - 0.008,
  });
  const copGeos = useMemo(() => {
    const body = boxGeo(cop.width, cop.height, 0.028, 0.5);
    const face = new THREE.PlaneGeometry(cop.width - 0.008, cop.height - 0.008);
    return { body, face };
  }, [cop.width, cop.height]);
  useEffect(() => () => Object.values(copGeos).forEach((g) => g.dispose()), [copGeos]);

  const cdMat = config.auxiliaryDisabilityCop ? getCd400Material(locale) : null;
  const cdGeos = useMemo(() => {
    const body = boxGeo(0.42, 0.14, 0.026, 0.5);
    const face = new THREE.PlaneGeometry(0.41, 0.13);
    return { body, face };
  }, []);
  useEffect(() => () => Object.values(cdGeos).forEach((g) => g.dispose()), [cdGeos]);

  const faceOffset = 0.015;
  const copFacePos: [number, number, number] = [
    cop.x + cop.normal[0] * faceOffset,
    cop.y,
    cop.z + cop.normal[2] * faceOffset,
  ];

  return (
    <group>
      <mesh geometry={geos.rear} material={rearMat} dispose={null} />
      <mesh geometry={geos.left} material={sideMat} dispose={null} />
      <mesh geometry={geos.right} material={sideMat} dispose={null} />
      <mesh geometry={geos.dark} material={sharedMaterials.reveal} dispose={null} />
      <mesh geometry={geos.kick} material={kickMat} dispose={null} />
      <mesh geometry={geos.shell} material={shellMat} dispose={null} />
      <mesh geometry={geos.floor} material={floorMat} dispose={null} />

      <Handrails config={config} dims={dims} />

      {/* COP */}
      <group position={[cop.x, cop.y, cop.z]} rotation={[0, cop.rotY, 0]}>
        <mesh geometry={copGeos.body} material={kickMat} dispose={null} />
        <mesh geometry={copGeos.face} material={copMat} position={[0, 0, faceOffset]} dispose={null} />
      </group>

      {/* CD-400 disability auxiliary panel (EN 81-70) */}
      {config.auxiliaryDisabilityCop && (
        <group position={[-W / 2 + 0.013, 1.0, 0.1]} rotation={[0, Math.PI / 2, 0]}>
          <mesh geometry={cdGeos.body} material={kickMat} dispose={null} />
          <mesh geometry={cdGeos.face} material={cdMat ?? undefined} position={[0, 0, 0.014]} dispose={null} />
        </group>
      )}
    </group>
  );
}
