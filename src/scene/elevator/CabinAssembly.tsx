import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { getCapacitySpec, getCopSpec, getFloorFinish, getHandrailFinish, getWallFinish } from '../../data/catalog';
import { getFinishMaterial, getPbrMaterial } from '../materials/pbrLibrary';
import { boxGeo, mergeBoxes, mergeGeometriesList, type BoxSpec } from '../utils/batch';
import { CeilingAssembly } from './CeilingAssembly';
import { CopAssembly3D } from './CopAssembly3D';
import { ObservationCabin } from './ObservationCabin';

const _o = new THREE.Object3D();
function place(g: THREE.BufferGeometry, p: [number, number, number], r: [number, number, number] = [0, 0, 0]): THREE.BufferGeometry {
  _o.position.set(p[0], p[1], p[2]);
  _o.rotation.set(r[0], r[1], r[2]);
  _o.scale.set(1, 1, 1);
  _o.updateMatrix();
  g.applyMatrix4(_o.matrix);
  return g;
}

export function CabinAssembly({ xrayOpacity = 1 }: { xrayOpacity?: number }) {
  const category = useAppStore((s) => s.productCategory);
  const activeModel = useAppStore((s) => s.activeModel);
  if (category === 'observation' || String(activeModel).startsWith('HC-')) {
    return <ObservationCabin xrayOpacity={xrayOpacity} />;
  }
  if (category === 'cargo') {
    return <CargoCabin xrayOpacity={xrayOpacity} />;
  }
  return <RegularCabin xrayOpacity={xrayOpacity} />;
}

function Handrail({
  placement,
  w,
  d,
  code,
  y = 0.95,
}: {
  placement: string;
  w: number;
  d: number;
  code: string;
  y?: number;
}) {
  const profile = getHandrailFinish(code).profile;
  const flat = profile === 'flat-wide' || profile === 'rect-flat';
  // Rails merged into one hairline batch; stands + end caps into one steel batch.
  const geos = useMemo(() => {
    const metalParts: THREE.BufferGeometry[] = [];
    const steelParts: THREE.BufferGeometry[] = [];
    const rear = placement === 'rear' || placement === 'three-sides';
    const sides = placement === 'sides' || placement === 'three-sides';
    const rearLen = Math.max(0.5, w - 0.52);
    const sideLen = Math.max(0.5, d - 0.62);
    if (rear) {
      const rz = -d / 2 + 0.075;
      metalParts.push(
        flat
          ? boxGeo([rearLen, 0.042, 0.018], [0, y, rz])
          : place(new THREE.CylinderGeometry(0.021, 0.021, rearLen, 16), [0, y, rz], [0, 0, Math.PI / 2]),
      );
      for (const x of [-rearLen * 0.33, 0, rearLen * 0.33]) {
        steelParts.push(place(new THREE.CylinderGeometry(0.011, 0.011, 0.06, 12), [x, y, rz - 0.032], [Math.PI / 2, 0, 0]));
      }
      for (const x of [-rearLen / 2, rearLen / 2]) {
        steelParts.push(place(new THREE.SphereGeometry(flat ? 0.012 : 0.023, 12, 8), [x, y, rz]));
      }
    }
    if (sides) {
      for (const side of [-1, 1]) {
        const sx = side * (w / 2 - 0.075);
        metalParts.push(
          flat
            ? boxGeo([0.018, 0.042, sideLen], [sx, y, 0])
            : place(new THREE.CylinderGeometry(0.021, 0.021, sideLen, 16), [sx, y, 0], [Math.PI / 2, 0, 0]),
        );
        for (const z of [-sideLen * 0.33, 0, sideLen * 0.33]) {
          steelParts.push(place(new THREE.CylinderGeometry(0.011, 0.011, 0.06, 12), [sx - side * 0.032, y, z], [0, 0, Math.PI / 2]));
        }
        for (const z of [-sideLen / 2, sideLen / 2]) {
          steelParts.push(place(new THREE.SphereGeometry(flat ? 0.012 : 0.023, 12, 8), [sx, y, z]));
        }
      }
    }
    const metal = metalParts.length ? mergeGeometriesList(metalParts) : null;
    const steel = steelParts.length ? mergeGeometriesList(steelParts) : null;
    metalParts.forEach((g) => g.dispose());
    steelParts.forEach((g) => g.dispose());
    return { metal, steel };
  }, [placement, w, d, flat, y]);
  useEffect(
    () => () => {
      geos.metal?.dispose();
      geos.steel?.dispose();
    },
    [geos],
  );
  if (!geos.metal && !geos.steel) return null;
  return (
    <group>
      {geos.metal ? <mesh geometry={geos.metal} material={getPbrMaterial('hairline')} castShadow /> : null}
      {geos.steel ? <mesh geometry={geos.steel} material={getPbrMaterial('steel')} /> : null}
    </group>
  );
}

function CopMount({
  w,
  d,
  h,
  doorW,
}: {
  w: number;
  d: number;
  h: number;
  doorW: number;
}) {
  const copCode = useAppStore((s) => s.config.cop);
  const spec = getCopSpec(copCode);
  const sideReturn = (w - doorW) / 2;
  const useSide = spec.placement === 'side-wall' || sideReturn < 0.36;
  if (useSide) {
    return (
      <group position={[w / 2 - 0.055, Math.min(1.12, h * 0.5 - 0.05), d / 2 - 0.52]} rotation={[0, -Math.PI / 2, 0]}>
        <CopAssembly3D />
      </group>
    );
  }
  return (
    <group position={[doorW / 2 + sideReturn / 2, Math.min(1.18, h * 0.5), d / 2 - 0.055]} rotation={[0, Math.PI, 0]}>
      <CopAssembly3D />
    </group>
  );
}

const REAR_FEATURE_CODES = ['TI-DARK', 'ES-003', 'HQ-21', 'MARBLE-WALL', 'WOOD-WALNUT'];

function RegularCabin({ xrayOpacity = 1 }: { xrayOpacity?: number }) {
  const config = useAppStore((s) => s.config);
  const cap = getCapacitySpec(config.modelId, config.capacityId);
  const w = Math.max(1.0, (cap?.car_w_mm ?? 1600) / 1000);
  const d = Math.max(1.0, (cap?.car_d_mm ?? 1400) / 1000);
  const h = Math.max(2.15, (cap?.car_h_mm ?? 2300) / 1000);
  const doorW = Math.min(w - 0.35, Math.max(0.72, (cap?.door_w_mm ?? 900) / 1000));
  const doorH = Math.min(h - 0.15, Math.max(1.95, (cap?.door_h_mm ?? 2100) / 1000));
  const wallOpacity = xrayOpacity < 0.99 ? Math.max(0.24, xrayOpacity) : 1;

  const sideMat = useMemo(() => getFinishMaterial(config.sideWall, wallOpacity), [config.sideWall, wallOpacity]);
  const rearMat = useMemo(() => getFinishMaterial(config.rearWall, wallOpacity), [config.rearWall, wallOpacity]);
  const frontMat = useMemo(() => getFinishMaterial(config.frontReturn, wallOpacity), [config.frontReturn, wallOpacity]);
  const floorInfo = getFloorFinish(config.floor);
  const floorMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: floorInfo.swatch,
        roughness: Math.max(0.18, floorInfo.roughness),
        metalness: Math.max(0.02, floorInfo.metalness),
        envMapIntensity: 0.9,
      }),
    [floorInfo],
  );
  useEffect(() => () => floorMat.dispose(), [floorMat]);

  const wallHeight = h - 0.06;
  const wallCenterY = 0.06 + wallHeight / 2;
  const sidePanelWidth = Math.max(0.45, (w - doorW) / 2);

  // Static wall/trim boxes batched per material; 6mm reveals preserved as
  // dark inlay strips baked into the dark batch.
  const geos = useMemo(() => {
    const feature = REAR_FEATURE_CODES.includes(config.rearWall);
    const sideCode = getWallFinish(config.sideWall).code;
    const hint = sideCode.startsWith('WOOD') || sideCode.startsWith('FM');

    const darkBoxes: BoxSpec[] = [
      { size: [w + 0.02, 0.008, d + 0.02], pos: [0, 0.004, 0] },
      { size: [doorW + 0.04, 0.018, 0.01], pos: [0, doorH + 0.025, d / 2 - 0.048] },
    ];
    for (const s of [-1, 1]) {
      for (const z of [-d * 0.18, d * 0.18]) {
        darkBoxes.push({ size: [0.008, wallHeight - 0.02, 0.012], pos: [s * (w / 2 - 0.046), wallCenterY, z] });
      }
    }
    for (const x of [-w * 0.16, w * 0.16]) {
      darkBoxes.push({ size: [0.012, wallHeight - 0.02, 0.008], pos: [x, wallCenterY, -d / 2 + 0.046] });
    }
    if (hint) darkBoxes.push({ size: [0.006, 0.025, d * 0.76], pos: [-w / 2 + 0.047, wallCenterY, 0] });
    const dark = mergeBoxes(darkBoxes);

    const steelBoxes: BoxSpec[] = [
      { size: [w - 0.2, 0.004, 0.014], pos: [0, 0.062, 0] },
      { size: [w - 0.1, 0.1, 0.012], pos: [0, 0.105, -d / 2 + 0.048] },
      { size: [w - 0.1, 0.035, 0.01], pos: [0, h - 0.09, -d / 2 + 0.048] },
    ];
    for (const s of [-1, 1]) {
      steelBoxes.push({ size: [0.012, 0.1, d - 0.08], pos: [s * (w / 2 - 0.046), 0.105, 0] });
      steelBoxes.push({ size: [0.01, 0.035, d - 0.1], pos: [s * (w / 2 - 0.045), h - 0.09, 0] });
      steelBoxes.push({ size: [0.028, wallHeight, 0.025], pos: [s * (doorW / 2 + 0.012), wallCenterY, d / 2 - 0.045] });
    }
    const steel = mergeBoxes(steelBoxes);

    const side = mergeBoxes([
      { size: [0.04, wallHeight, d - 0.05], pos: [-(w / 2 - 0.022), wallCenterY, 0] },
      { size: [0.04, wallHeight, d - 0.05], pos: [w / 2 - 0.022, wallCenterY, 0] },
    ]);

    const rearParts = [boxGeo([w - 0.05, wallHeight, 0.04], [0, wallCenterY, -d / 2 + 0.022])];
    if (feature) {
      rearParts.push(
        boxGeo(
          [Math.min(w * 0.52, 0.98), Math.min(wallHeight * 0.57, 1.33), 0.008],
          [0, wallCenterY + 0.09, -d / 2 + 0.052 + 0.007],
        ),
      );
    }
    const rear = mergeGeometriesList(rearParts);
    rearParts.forEach((g) => g.dispose());

    const frontBoxes: BoxSpec[] = [
      { size: [sidePanelWidth, wallHeight, 0.04], pos: [-(doorW / 2 + sidePanelWidth / 2), wallCenterY, d / 2 - 0.022] },
      { size: [sidePanelWidth, wallHeight, 0.04], pos: [doorW / 2 + sidePanelWidth / 2, wallCenterY, d / 2 - 0.022] },
      { size: [Math.min(w, doorW + 0.12), Math.max(0.08, h - doorH), 0.04], pos: [0, (doorH + h) / 2, d / 2 - 0.022] },
    ];
    const front = mergeBoxes(frontBoxes);

    const led = mergeBoxes([
      { size: [0.018, 0.012, d - 0.22], pos: [-(w / 2 - 0.06), h - 0.16, 0] },
      { size: [0.018, 0.012, d - 0.22], pos: [w / 2 - 0.06, h - 0.16, 0] },
    ]);

    const mirror = feature
      ? boxGeo([Math.min(w * 0.56, 1.05), Math.min(wallHeight * 0.62, 1.42), 0.008], [0, wallCenterY + 0.09, -d / 2 + 0.052])
      : null;

    return { dark, steel, side, rear, front, led, mirror };
  }, [config.rearWall, config.sideWall, w, d, h, doorW, doorH, wallHeight, wallCenterY, sidePanelWidth]);
  useEffect(
    () => () => {
      geos.dark.dispose();
      geos.steel.dispose();
      geos.side.dispose();
      geos.rear.dispose();
      geos.front.dispose();
      geos.led.dispose();
      geos.mirror?.dispose();
    },
    [geos],
  );

  return (
    <group>
      <mesh position={[0, 0.03, 0]} receiveShadow material={floorMat}>
        <boxGeometry args={[w - 0.04, 0.06, d - 0.04]} />
      </mesh>
      <mesh geometry={geos.dark} material={getPbrMaterial('dark')} />
      <mesh geometry={geos.steel} material={getPbrMaterial('steel')} />
      {geos.mirror ? <mesh geometry={geos.mirror} material={getPbrMaterial('mirror')} /> : null}
      <mesh geometry={geos.side} material={sideMat} castShadow />
      <mesh geometry={geos.rear} material={rearMat} castShadow />
      <mesh geometry={geos.front} material={frontMat} castShadow />
      <mesh geometry={geos.led} material={getPbrMaterial('led')} />

      <CeilingAssembly code={config.ceiling} />
      <Handrail placement={config.handrailPlacement} w={w} d={d} code={config.handrail} />

      {/* COP mounted locally on front/side wall, buttons live in local bezel */}
      <CopMount w={w} d={d} h={h} doorW={doorW} />

      {/* subtle cabin fill light */}
      <pointLight position={[0, h - 0.35, 0]} intensity={0.55} distance={4.4} decay={2} color="#ffe9c8" />
    </group>
  );
}

function CargoCabin({ xrayOpacity = 1 }: { xrayOpacity?: number }) {
  const config = useAppStore((s) => s.config);
  const cap = getCapacitySpec(config.modelId, config.capacityId);
  const w = Math.max(1.6, (cap?.car_w_mm ?? 2200) / 1000);
  const d = Math.max(2.2, (cap?.car_d_mm ?? 2800) / 1000);
  const h = Math.max(2.25, (cap?.car_h_mm ?? 2500) / 1000);
  const doorW = Math.min(w - 0.45, Math.max(1.1, (cap?.door_w_mm ?? 1400) / 1000));
  const doorH = Math.min(h - 0.15, Math.max(2.1, (cap?.door_h_mm ?? 2200) / 1000));
  const sideReturn = (w - doorW) / 2;
  const wallOpacity = xrayOpacity < 0.99 ? Math.max(0.3, xrayOpacity) : 1;

  const mats = useMemo(
    () => ({
      wall: new THREE.MeshStandardMaterial({ color: '#73787c', metalness: 0.55, roughness: 0.55, transparent: wallOpacity < 1, opacity: wallOpacity, depthWrite: wallOpacity > 0.6 }),
      rib: new THREE.MeshStandardMaterial({ color: '#4b5054', metalness: 0.62, roughness: 0.48 }),
      floor: new THREE.MeshStandardMaterial({ color: '#a4a8aa', metalness: 0.72, roughness: 0.42 }),
      yellow: getPbrMaterial('yellow'),
      steel: getPbrMaterial('steel'),
    }),
    [wallOpacity],
  );
  useEffect(
    () => () => {
      mats.wall.dispose();
      mats.rib.dispose();
      mats.floor.dispose();
    },
    [mats],
  );
  const wallHeight = h - 0.06;
  const centerY = 0.06 + wallHeight / 2;

  // Walls, ribs/diamond-plate hints and yellow bumpers each batch into one mesh.
  const geos = useMemo(() => {
    const wallBoxes: BoxSpec[] = [
      { size: [0.05, wallHeight, d - 0.05], pos: [-(w / 2 - 0.025), centerY, 0] },
      { size: [0.05, wallHeight, d - 0.05], pos: [w / 2 - 0.025, centerY, 0] },
      { size: [w - 0.05, wallHeight, 0.05], pos: [0, centerY, -d / 2 + 0.025] },
      { size: [sideReturn, wallHeight, 0.05], pos: [-(doorW / 2 + sideReturn / 2), centerY, d / 2 - 0.025] },
      { size: [sideReturn, wallHeight, 0.05], pos: [doorW / 2 + sideReturn / 2, centerY, d / 2 - 0.025] },
      { size: [doorW + 0.1, Math.max(0.08, h - doorH), 0.05], pos: [0, (doorH + h) / 2, d / 2 - 0.025] },
    ];
    const wall = mergeBoxes(wallBoxes);

    const ribBoxes: BoxSpec[] = [];
    for (let i = 0; i < 10; i++) {
      ribBoxes.push({
        size: [0.16, 0.008, 0.035],
        pos: [-w / 2 + 0.35 + (i % 5) * ((w - 0.7) / 4), 0.083, -d / 2 + 0.45 + Math.floor(i / 5) * (d - 0.9)],
        rot: [0, i % 2 ? 0.6 : -0.6, 0],
      });
    }
    for (const y of [0.5, 0.95, 1.4, 1.85, 2.25].filter((yy) => yy < h - 0.12)) {
      ribBoxes.push({ size: [0.035, 0.075, d - 0.12], pos: [-(w / 2 - 0.06), y, 0] });
      ribBoxes.push({ size: [0.035, 0.075, d - 0.12], pos: [w / 2 - 0.06, y, 0] });
      ribBoxes.push({ size: [w - 0.12, 0.075, 0.035], pos: [0, y, -d / 2 + 0.062] });
    }
    const rib = mergeBoxes(ribBoxes);

    const yellowBoxes: BoxSpec[] = [
      { size: [0.075, 0.14, d - 0.35], pos: [-(w / 2 - 0.085), 0.86, 0] },
      { size: [0.075, 0.14, d - 0.35], pos: [w / 2 - 0.085, 0.86, 0] },
      { size: [0.06, 0.09, d - 0.35], pos: [-(w / 2 - 0.085), 1.6, 0] },
      { size: [0.06, 0.09, d - 0.35], pos: [w / 2 - 0.085, 1.6, 0] },
      { size: [w - 0.35, 0.14, 0.075], pos: [0, 0.86, -d / 2 + 0.09] },
      { size: [0.12, 1.8, 0.055], pos: [-(doorW / 2 + 0.05), 1.0, d / 2 - 0.065] },
      { size: [0.12, 1.8, 0.055], pos: [doorW / 2 + 0.05, 1.0, d / 2 - 0.065] },
    ];
    const yellow = mergeBoxes(yellowBoxes);

    return { wall, rib, yellow };
  }, [w, d, h, doorW, doorH, sideReturn, wallHeight, centerY]);
  useEffect(
    () => () => {
      geos.wall.dispose();
      geos.rib.dispose();
      geos.yellow.dispose();
    },
    [geos],
  );

  return (
    <group>
      <mesh position={[0, 0.04, 0]} receiveShadow material={mats.floor}>
        <boxGeometry args={[w - 0.04, 0.08, d - 0.04]} />
      </mesh>
      <mesh geometry={geos.wall} material={mats.wall} castShadow />
      <mesh geometry={geos.rib} material={mats.rib} />
      <mesh geometry={geos.yellow} material={mats.yellow} />
      {/* heavy steel header */}
      <mesh position={[0, doorH + 0.06, d / 2 - 0.06]} material={mats.steel}>
        <boxGeometry args={[doorW + 0.22, 0.12, 0.05]} />
      </mesh>
      <CeilingAssembly code={config.ceiling} />
      {/* cargo fill light */}
      <pointLight position={[0, h - 0.4, 0]} intensity={0.7} distance={6} decay={2} color="#fff0d0" />
      {/* COP */}
      {sideReturn >= 0.4 ? (
        <group position={[doorW / 2 + sideReturn / 2, Math.min(1.25, h * 0.5), d / 2 - 0.06]} rotation={[0, Math.PI, 0]}>
          <CopAssembly3D />
        </group>
      ) : (
        <group position={[w / 2 - 0.06, Math.min(1.2, h * 0.5), d / 2 - 0.6]} rotation={[0, -Math.PI / 2, 0]}>
          <CopAssembly3D />
        </group>
      )}
    </group>
  );
}