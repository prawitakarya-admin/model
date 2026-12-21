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

interface DoorGeos {
  returns: THREE.BufferGeometry;
  jambs: THREE.BufferGeometry;
  sill: THREE.BufferGeometry;
  dark: THREE.BufferGeometry;
  panel: THREE.BufferGeometry;
  panel2: THREE.BufferGeometry;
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
  // front return panels flanking the opening
  returns.push(translate(boxGeo(returnW, H, FRONT_T, 0.75), -(doorW / 2 + returnW / 2), H / 2, zf + FRONT_T / 2));
  returns.push(translate(boxGeo(returnW, H, FRONT_T, 0.75), doorW / 2 + returnW / 2, H / 2, zf + FRONT_T / 2));
  // overhead transom header
  returns.push(translate(boxGeo(doorW, H - doorH, FRONT_T, 0.75), 0, (H + doorH) / 2, zf + FRONT_T / 2));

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
  const dark: THREE.BufferGeometry[] = [];
  dark.push(translate(boxGeo(doorW + 0.1, 0.005, 0.012, 0.6), 0, 0.0065, zf + 0.012));
  dark.push(translate(boxGeo(doorW + 0.1, 0.005, 0.012, 0.6), 0, 0.0065, zf + 0.066));
  // door guide shadow line under the transom
  dark.push(translate(boxGeo(doorW, 0.006, 0.04, 0.6), 0, doorH - 0.003, zf + 0.01));

  const panelW = doorType === 'SO-NARROW' ? doorW / 2 + 0.02 : doorW / 2 - 0.006;
  const panel = translate(boxGeo(panelW, doorH - 0.012, DOOR_T, 0.7), 0, doorH / 2, 0);
  const panel2 =
    doorType === 'SO-NARROW'
      ? translate(boxGeo(panelW, doorH - 0.012, DOOR_T, 0.7), 0, doorH / 2, 0)
      : panel.clone();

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
