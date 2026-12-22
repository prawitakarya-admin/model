import { useEffect, useMemo, useRef } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useAppStore } from '../../store/useAppStore';
import { sceneCommands } from '../commands';
import { boxGeo, mergeParts, splayJambGeo, translate } from '../geometry';
import { easeInOutCubic, useCabinDims } from '../hooks';
import { getDoorMaterial, getKickplateMaterial, sharedMaterials } from '../materials/pbrLibrary';

const FRONT_T = 0.055;
const DOOR_T = 0.032;
const DOOR_Z_OFFSET = 0.014; // panels recessed behind the return faces
const REVEAL = 0.008; // 8 mm crisp panel / corner reveal

interface DoorGeos {
  returns: THREE.BufferGeometry;
  jambs: THREE.BufferGeometry;
  sill: THREE.BufferGeometry;
  dark: THREE.BufferGeometry;
  panel: THREE.BufferGeometry;
  panel2: THREE.BufferGeometry;
}

/** Split front returns into crisp cassette panels with 8 mm shadow reveals. */
function buildReturnSide(
  x0: number,
  width: number,
  H: number,
  zf: number,
  panels: THREE.BufferGeometry[],
  dark: THREE.BufferGeometry[],
): void {
  const n = width > 0.15 ? 2 : 1;
  const pw = (width - (n - 1) * REVEAL) / n;
  for (let i = 0; i < n; i++) {
    const cx = x0 + pw / 2 + i * (pw + REVEAL);
    panels.push(translate(boxGeo(pw, H, FRONT_T, 0.75), cx, H / 2, zf + FRONT_T / 2));
    // raised beveled face frame (same finish, merged into the same draw call)
    panels.push(
      translate(boxGeo(Math.max(0.008, pw - 0.014), H - 0.03, 0.004, 0.75), cx, H / 2, zf + FRONT_T + 0.001),
    );
    if (i < n - 1) {
      const gx = cx + pw / 2 + REVEAL / 2;
      dark.push(translate(boxGeo(REVEAL, H, 0.02, 0.7), gx, H / 2, zf + FRONT_T - 0.012));
    }
  }
}

/** Crisp framed door leaf: slab + proud stiles / rails, one material, one draw call. */
function buildDoorLeaf(panelW: number, panelH: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    translate(boxGeo(panelW, panelH, DOOR_T, 0.7), 0, panelH / 2, 0),
  ];
  const stileW = Math.min(0.022, Math.max(0.012, panelW * 0.14));
  const insetX = Math.min(0.045, panelW * 0.18);
  for (const s of [-1, 1]) {
    parts.push(
      translate(
        boxGeo(stileW, panelH - 0.1, 0.004, 0.7),
        s * (panelW / 2 - insetX),
        panelH / 2,
        DOOR_T / 2 + 0.0015,
      ),
    );
  }
  const railW = Math.max(0.05, panelW - insetX * 2 - stileW);
  const railH = 0.024;
  parts.push(translate(boxGeo(railW, railH, 0.004, 0.7), 0, panelH - 0.062, DOOR_T / 2 + 0.0015));
  parts.push(translate(boxGeo(railW, railH, 0.004, 0.7), 0, 0.062, DOOR_T / 2 + 0.0015));
  if (panelH > 1.8) {
    parts.push(translate(boxGeo(0.012, panelH - 0.24, 0.004, 0.7), 0, panelH / 2, DOOR_T / 2 + 0.0015));
  }
  return mergeParts(parts);
}

function buildDoorGeometries(
  W: number,
  D: number,
  H: number,
  doorW: number,
  doorH: number,
  doorType: string,
): DoorGeos {
  const zf = D / 2;
  const returnW = (W - doorW) / 2;
  const returns: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];

  // front return panels flanking the opening (multi-panel with 8 mm reveals)
  buildReturnSide(-W / 2, returnW, H, zf, returns, dark);
  buildReturnSide(doorW / 2, returnW, H, zf, returns, dark);

  // overhead transom header split into crisp panels
  const headerH = H - doorH;
  const hn = doorW > 0.7 ? 3 : 2;
  const hw = (doorW - (hn - 1) * REVEAL) / hn;
  for (let i = 0; i < hn; i++) {
    const cx = -doorW / 2 + hw / 2 + i * (hw + REVEAL);
    returns.push(translate(boxGeo(hw, headerH, FRONT_T, 0.75), cx, doorH + headerH / 2, zf + FRONT_T / 2));
    returns.push(
      translate(
        boxGeo(Math.max(0.008, hw - 0.014), Math.max(0.01, headerH - 0.028), 0.004, 0.75),
        cx,
        doorH + headerH / 2,
        zf + FRONT_T + 0.001,
      ),
    );
    if (i < hn - 1) {
      const gx = cx + hw / 2 + REVEAL / 2;
      dark.push(translate(boxGeo(REVEAL, headerH, 0.02, 0.7), gx, doorH + headerH / 2, zf + FRONT_T - 0.012));
    }
  }

  // 8 mm recessed dark corner reveals at the front/side intersections
  for (const sx of [-1, 1]) {
    dark.push(
      translate(
        boxGeo(REVEAL, H, REVEAL, 0.75),
        sx * (W / 2 - REVEAL / 2),
        H / 2,
        D / 2 - REVEAL / 2,
      ),
    );
  }

  const jambs: THREE.BufferGeometry[] = [];
  if (doorType === 'CO-SPLAY') {
    // 45° bevel terminates 2 mm proud of the return face (no coplanar z-fight)
    jambs.push(splayJambGeo(doorW / 2, doorH, FRONT_T + 0.002, FRONT_T + 0.002, -1));
    jambs.push(splayJambGeo(doorW / 2, doorH, FRONT_T + 0.002, FRONT_T + 0.002, 1));
    jambs.push(translate(boxGeo(doorW + 0.204, 0.05, FRONT_T + 0.002, 0.6), 0, doorH + 0.025, zf + (FRONT_T + 0.002) / 2));
    // splay geometries are authored at z=0..0.09; shift to the front wall
    jambs[0].translate(0, 0, zf);
    jambs[1].translate(0, 0, zf);
  } else {
    // crisp 45 mm flat stainless jambs
    jambs.push(translate(boxGeo(0.045, doorH, 0.06, 0.5), -(doorW / 2 + 0.0225), doorH / 2, zf + 0.03));
    jambs.push(translate(boxGeo(0.045, doorH, 0.06, 0.5), doorW / 2 + 0.0225, doorH / 2, zf + 0.03));
    jambs.push(translate(boxGeo(doorW + 0.09, 0.045, FRONT_T, 0.5), 0, doorH + 0.0225, zf + FRONT_T / 2));
  }

  // extruded aluminum sill with track grooves
  const sill = translate(boxGeo(doorW + 0.12, 0.022, 0.14, 0.6), 0, -0.004, zf + 0.04);
  dark.push(translate(boxGeo(doorW + 0.1, 0.005, 0.012, 0.6), 0, 0.0065, zf + 0.012));
  dark.push(translate(boxGeo(doorW + 0.1, 0.005, 0.012, 0.6), 0, 0.0065, zf + 0.066));
  // door guide shadow line under the transom
  dark.push(translate(boxGeo(doorW, 0.006, 0.04, 0.6), 0, doorH - 0.003, zf + 0.01));

  const panelW = doorType === 'SO-NARROW' ? doorW / 2 + 0.02 : doorW / 2 - 0.006;
  const panelH = doorH - 0.012;
  const panel = buildDoorLeaf(panelW, panelH);
  const panel2 = doorType === 'SO-NARROW' ? buildDoorLeaf(panelW, panelH) : panel.clone();

  return {
    returns: mergeParts(returns),
    jambs: mergeParts(jambs),
    sill,
    dark: mergeParts(dark),
    panel,
    panel2,
  };
}

export function DoorAssembly(props?: { xrayOpacity?: number }): JSX.Element {
  const xrayOpacity = props?.xrayOpacity ?? 1;
  const cutaway = xrayOpacity < 1;
  // Effective open state (Pass-2): ARD doors open after leveling (phase >
  // 0.70), seismic after the controlled park (phase > 0.25); otherwise the
  // Pass-1 global doorOpen. Boolean selector → re-renders only on the flip.
  const doorOpen = useAppStore((s) =>
    s.simMode === 'ard'
      ? s.simPhase > 0.7
      : s.simMode === 'seismic'
        ? s.simPhase > 0.25
        : s.doorOpen,
  );
  const doorType = useAppStore((s) => s.config.doorType);
  const doorFinish = useAppStore((s) => s.config.doorFinish);
  const frontReturn = useAppStore((s) => s.config.frontReturn);
  const dims = useCabinDims();
  const { W, D, H, doorW, doorH } = dims;
  const invalidate = useThree((s) => s.invalidate);

  const returnMatBase = getDoorMaterial(frontReturn);
  const doorMat = getDoorMaterial(doorFinish);
  const jambMat = getKickplateMaterial();

  // X-Ray cutaway: front return panels go single-pass transparent (clone of
  // the shared material — same texture objects, no texture churn). Jambs and
  // sill stay solid so the opening reads as structure.
  const returnMat = useMemo(() => {
    if (!cutaway) return returnMatBase;
    const c = returnMatBase.clone();
    c.transparent = true;
    c.opacity = xrayOpacity;
    c.depthWrite = false;
    c.side = THREE.DoubleSide;
    return c;
  }, [returnMatBase, cutaway, xrayOpacity]);
  useEffect(
    () => () => {
      if (returnMat !== returnMatBase) returnMat.dispose();
    },
    [returnMat, returnMatBase],
  );

  const geos = useMemo(
    () => buildDoorGeometries(W, D, H, doorW, doorH, doorType),
    [W, D, H, doorW, doorH, doorType],
  );
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

  // Clipping planes keep sliding leaves inside the shaft envelope (pocketed
  // behind the returns) even when the returns are narrower than a leaf.
  const panelMats = useMemo(() => {
    const clip = W / 2 - 0.012;
    const leftPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), clip);
    const rightPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), clip);
    const m1 = doorMat.clone();
    m1.clippingPlanes = [leftPlane];
    m1.clipShadows = true;
    m1.side = THREE.DoubleSide;
    const m2 = doorMat.clone();
    m2.clippingPlanes = doorType === 'SO-NARROW' ? [leftPlane] : [rightPlane];
    m2.clipShadows = true;
    m2.side = THREE.DoubleSide;
    // X-Ray: leaves join the cutaway (local clones, safe to mutate). Fully
    // opaque again when xrayOpacity === 1 / undefined.
    for (const m of [m1, m2]) {
      m.transparent = cutaway;
      m.opacity = cutaway ? xrayOpacity : 1;
      m.depthWrite = !cutaway;
    }
    return { m1, m2 };
  }, [doorMat, doorType, W, cutaway, xrayOpacity]);
  useEffect(
    () => () => {
      panelMats.m1.dispose();
      panelMats.m2.dispose();
    },
    [panelMats],
  );

  const leftRef = useRef<THREE.Mesh>(null);
  const rightRef = useRef<THREE.Mesh>(null);
  const anim = useRef({ p: doorOpen ? 1 : 0, from: doorOpen ? 1 : 0, to: doorOpen ? 1 : 0, t: 1 });

  const isSide = doorType === 'SO-NARROW';
  const travel1 = doorW / 2;
  const travel2 = isSide ? doorW : doorW / 2;
  const closed1 = -doorW / 4;
  const closed2 = doorW / 4;
  const z1 = D / 2 + (isSide ? 0.008 : DOOR_Z_OFFSET);
  const z2 = D / 2 + (isSide ? 0.036 : DOOR_Z_OFFSET);

  const applyPositions = (p: number): void => {
    const e = easeInOutCubic(Math.min(1, Math.max(0, p)));
    if (leftRef.current) leftRef.current.position.x = closed1 - travel1 * e;
    if (rightRef.current) rightRef.current.position.x = isSide ? closed2 - travel2 * e : closed2 + travel2 * e;
  };

  // start / snap animation on store changes
  useEffect(() => {
    const a = anim.current;
    const target = doorOpen ? 1 : 0;
    if (sceneCommands.doorInstant) {
      sceneCommands.doorInstant = false;
      a.p = target;
      a.from = target;
      a.to = target;
      a.t = 1;
      applyPositions(a.p);
      invalidate();
      return;
    }
    if (a.to === target && a.t >= 1) return;
    a.from = a.p;
    a.to = target;
    a.t = 0;
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doorOpen, doorType, W, doorW]);

  // keep leaves seated when dimensions change without a door toggle
  useEffect(() => {
    applyPositions(anim.current.p);
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [z1, z2, closed1, closed2, travel1, travel2]);

  useFrame((_, delta) => {
    const a = anim.current;
    if (a.t >= 1) return;
    a.t = Math.min(1, a.t + delta / 0.9);
    a.p = a.from + (a.to - a.from) * a.t;
    applyPositions(a.p);
    invalidate();
  });

  return (
    <group>
      <mesh geometry={geos.returns} material={returnMat} dispose={null} />
      <mesh geometry={geos.jambs} material={jambMat} dispose={null} />
      <mesh geometry={geos.sill} material={sharedMaterials.aluminum} dispose={null} />
      <mesh geometry={geos.dark} material={sharedMaterials.reveal} dispose={null} />
      <mesh
        ref={leftRef}
        geometry={geos.panel}
        material={panelMats.m1}
        position={[closed1 - travel1 * easeInOutCubic(anim.current.p), 0, z1]}
        dispose={null}
      />
      <mesh
        ref={rightRef}
        geometry={geos.panel2}
        material={panelMats.m2}
        position={[isSide ? closed2 - travel2 * easeInOutCubic(anim.current.p) : closed2 + travel2 * easeInOutCubic(anim.current.p), 0, z2]}
        dispose={null}
      />
    </group>
  );
}
