import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { getHandrailColor } from '../../data/catalog';
import { getPbrMaterial } from '../materials/pbrLibrary';
import { EscNewelAsset } from '../assets/AssetLoader';
import { boxGeo, mergeGeometriesList } from '../utils/batch';
import type { EscalatorLayout } from './escalatorMath';

function prismGeometry(
  z1: number,
  y1: number,
  z2: number,
  y2: number,
  height: number,
  thickness: number,
): THREE.BufferGeometry {
  const t = thickness / 2;
  const verts = new Float32Array([
    -t, y1, z1, -t, y2, z2, -t, y2 + height, z2, -t, y1 + height, z1,
    t, y1, z1, t, y2, z2, t, y2 + height, z2, t, y1 + height, z1,
  ]);
  const idx = [
    0, 2, 1, 0, 3, 2,
    4, 5, 6, 4, 6, 7,
    0, 1, 5, 0, 5, 4,
    1, 2, 6, 1, 6, 5,
    2, 3, 7, 2, 7, 6,
    3, 0, 4, 3, 4, 7,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Bake a translation (+ optional Euler rotation) into a geometry for merging. */
function place(g: THREE.BufferGeometry, pos: [number, number, number], rot?: [number, number, number]): THREE.BufferGeometry {
  const m = new THREE.Matrix4();
  const e = new THREE.Euler(rot?.[0] ?? 0, rot?.[1] ?? 0, rot?.[2] ?? 0);
  m.compose(new THREE.Vector3(pos[0], pos[1], pos[2]), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(1, 1, 1));
  return g.applyMatrix4(m);
}

function mergeOrNull(list: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (list.length === 0) return null;
  const merged = mergeGeometriesList(list);
  list.forEach((g) => g.dispose());
  return merged;
}

interface Segment {
  z1: number;
  y1: number;
  z2: number;
  y2: number;
  length: number;
}

export function EscalatorBalustrade({ layout, xrayMode }: { layout: EscalatorLayout; xrayMode: boolean }) {
  const sideX = layout.outerWidthM / 2 - 0.075;
  const deckY = layout.baseDeckY + 0.02;
  const rise = layout.riseM;
  const lowerEnd = layout.lowerLandingZ + 0.14;
  const upperEnd = layout.upperLandingZ - 0.14;
  const bottomIncline = layout.inclineBottomZ;
  const topIncline = layout.inclineTopZ;
  const topY = deckY + rise;
  const color = getHandrailColor(layout.config.handrailColor);
  const isGlass = layout.config.balustrade === 'slim-glass';

  const mats = useMemo(() => {
    const glass = new THREE.MeshStandardMaterial({
      color: '#bcdbe8',
      metalness: 0.1,
      roughness: 0.06,
      transparent: true,
      opacity: xrayMode ? 0.09 : 0.17,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ss = new THREE.MeshStandardMaterial({
      color: '#bdc2c6',
      metalness: 0.9,
      roughness: 0.27,
      transparent: xrayMode,
      opacity: xrayMode ? 0.28 : 1,
      depthWrite: !xrayMode,
      side: THREE.DoubleSide,
    });
    const handrail = new THREE.MeshStandardMaterial({
      color: color.swatch,
      metalness: layout.config.handrailColor === 'White' ? 0.05 : 0.14,
      roughness: 0.48,
    });
    return {
      glass,
      ss,
      panel: isGlass ? glass : ss,
      handrail,
      steel: getPbrMaterial('hairline'),
      mirror: getPbrMaterial('mirror'),
      dark: getPbrMaterial('dark'),
      yellow: getPbrMaterial('yellow'),
      led: new THREE.MeshStandardMaterial({ color: '#fff1cf', emissive: '#ffd489', emissiveIntensity: 1.55, roughness: 0.4 }),
      red: new THREE.MeshStandardMaterial({ color: '#c21e26', emissive: '#52080b', emissiveIntensity: 0.6, roughness: 0.35 }),
      green: new THREE.MeshStandardMaterial({ color: '#64e6a6', emissive: '#1fc176', emissiveIntensity: 1.4, roughness: 0.35 }),
    };
  }, [isGlass, xrayMode, color.swatch, layout.config.handrailColor]);

  useEffect(
    () => () => {
      mats.glass.dispose();
      mats.ss.dispose();
      mats.handrail.dispose();
      mats.led.dispose();
      mats.red.dispose();
      mats.green.dispose();
    },
    [mats],
  );

  const segments = useMemo<Segment[]>(() => {
    const arr: Segment[] = [];
    arr.push({ z1: lowerEnd, y1: deckY, z2: bottomIncline, y2: deckY, length: Math.max(0.05, lowerEnd - bottomIncline) });
    arr.push({ z1: bottomIncline, y1: deckY, z2: topIncline, y2: topY, length: Math.hypot(bottomIncline - topIncline, rise) });
    arr.push({ z1: topIncline, y1: topY, z2: upperEnd, y2: topY, length: Math.max(0.05, topIncline - upperEnd) });
    return arr;
  }, [lowerEnd, upperEnd, bottomIncline, topIncline, deckY, topY, rise]);

  const combY = layout.baseDeckY + 0.035;
  const combBottomZ = lowerEnd - 0.06;
  const combTopZ = upperEnd + 0.06;

  // All balustrade geometry merged into one mesh per material (both sides baked in).
  const built = useMemo(() => {
    const panel: THREE.BufferGeometry[] = [];
    const steel: THREE.BufferGeometry[] = [];
    const led: THREE.BufferGeometry[] = [];
    const dark: THREE.BufferGeometry[] = [];
    const yellow: THREE.BufferGeometry[] = [];
    const red: THREE.BufferGeometry[] = [];
    const mirror: THREE.BufferGeometry[] = [];
    const green: THREE.BufferGeometry[] = [];
    const handrail: THREE.BufferGeometry[] = [];

    for (const side of [-1, 1]) {
      const x = side * sideX;
      for (const s of segments) {
        panel.push(place(prismGeometry(s.z1, s.y1, s.z2, s.y2, 0.92, isGlass ? 0.02 : 0.045), [x, 0, 0]));
        steel.push(place(prismGeometry(s.z1, s.y1, s.z2, s.y2, 0.22, 0.055), [x + side * 0.008, 0, 0]));
        steel.push(place(prismGeometry(s.z1, s.y1 + 0.92, s.z2, s.y2 + 0.92, 0.04, 0.045), [x, 0, 0]));
        if (layout.config.skirtLed) {
          led.push(place(prismGeometry(s.z1, s.y1 + 0.06, s.z2, s.y2 + 0.06, 0.018, 0.02), [x + side * 0.04, 0, 0]));
        }
        if (layout.config.combLed) {
          led.push(place(prismGeometry(s.z1, s.y1 + 0.96, s.z2, s.y2 + 0.96, 0.018, 0.018), [x + side * 0.026, 0, 0]));
        }
      }
      // handrail nose returns (180° torus caps)
      handrail.push(place(new THREE.TorusGeometry(0.175, 0.033, 10, 24, Math.PI), [x, deckY + 1.03, lowerEnd + 0.02], [Math.PI / 2, 0, 0]));
      handrail.push(place(new THREE.TorusGeometry(0.175, 0.033, 10, 24, Math.PI), [x, deckY + 1.03 + rise, upperEnd - 0.02], [Math.PI / 2, 0, Math.PI]));
      // anti-climb / inner brush hint along deck edges
      dark.push(boxGeo(
        [0.025, 0.18, Math.abs(layout.inclineBottomZ - layout.inclineTopZ) * 0.6],
        [side * (layout.widthM / 2 + 0.035), layout.baseDeckY + 0.1, (layout.inclineBottomZ + layout.inclineTopZ) / 2],
      ));
    }

    // continuous rubber handrails (both sides, one merged mesh)
    const hY = deckY + 1.03;
    for (const x of [-sideX, sideX]) {
      const pts: THREE.Vector3[] = [
        new THREE.Vector3(x, hY + rise, upperEnd + 0.02),
        new THREE.Vector3(x, hY + rise, topIncline - 0.08),
        new THREE.Vector3(x, hY + rise, topIncline),
        new THREE.Vector3(x, hY, bottomIncline),
        new THREE.Vector3(x, hY, bottomIncline + 0.08),
        new THREE.Vector3(x, hY, lowerEnd - 0.02),
      ];
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.2);
      handrail.push(new THREE.TubeGeometry(curve, 64, 0.033, 10, false));
    }

    // comb plates at the outer landings; teeth point INWARD toward the step band
    [combBottomZ, combTopZ].forEach((z, idx) => {
      const y = combY + (idx === 1 ? rise : 0);
      dark.push(boxGeo([layout.widthM + 0.04, 0.026, 0.16], [0, y, z]));
      yellow.push(boxGeo([layout.widthM + 0.02, 0.024, 0.12], [0, y + 0.018, z]));
      for (let ti = 0; ti < 9; ti++) {
        dark.push(boxGeo(
          [0.012, 0.01, 0.035],
          [-layout.widthM / 2 + 0.07 + ti * ((layout.widthM - 0.14) / 8), y + 0.034, z + (idx === 0 ? -0.065 : 0.065)],
        ));
      }
      if (layout.config.combLed) {
        led.push(boxGeo([layout.widthM * 0.92, 0.008, 0.018], [0, y + 0.008, z + (idx === 0 ? 0.105 : -0.105)]));
      }
    });

    // operating panels at both landings: red e-stop + key switch
    [0, 1].forEach((end) => {
      const z = end === 0 ? lowerEnd + 0.12 : upperEnd - 0.12;
      const y = (end === 0 ? deckY : topY) + 0.58;
      const ox = sideX - 0.1;
      dark.push(boxGeo([0.09, 0.32, 0.15], [ox, y, z]));
      red.push(place(new THREE.CylinderGeometry(0.026, 0.022, 0.014, 20), [ox - 0.049, y + 0.07, z], [0, 0, Math.PI / 2]));
      mirror.push(place(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 18), [ox - 0.049, y - 0.045, z], [0, 0, Math.PI / 2]));
      steel.push(boxGeo([0.006, 0.04, 0.05], [ox - 0.047, y - 0.125, z + 0.03]));
    });

    // FEH20 LED traffic lights
    if (layout.model.family === 'FEH20') {
      [0, 1].forEach((end) => {
        const z = end === 0 ? lowerEnd + 0.16 : upperEnd - 0.16;
        const y = (end === 0 ? deckY : topY) + 1.38;
        dark.push(boxGeo([0.11, 0.22, 0.07], [sideX, y, z]));
        red.push(place(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 20), [sideX + 0.045, y + 0.05, z], [0, 0, Math.PI / 2]));
        green.push(place(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 20), [sideX + 0.045, y - 0.05, z], [0, 0, Math.PI / 2]));
      });
    }

    return {
      panel: mergeOrNull(panel),
      steel: mergeOrNull(steel),
      led: mergeOrNull(led),
      dark: mergeOrNull(dark),
      yellow: mergeOrNull(yellow),
      red: mergeOrNull(red),
      mirror: mergeOrNull(mirror),
      green: mergeOrNull(green),
      handrail: mergeOrNull(handrail),
    };
  }, [layout, segments, isGlass, sideX, deckY, topY, rise, lowerEnd, upperEnd, bottomIncline, topIncline, combY, combBottomZ, combTopZ]);

  useEffect(
    () => () => {
      Object.values(built).forEach((g) => g?.dispose());
    },
    [built],
  );

  return (
    <group>
      {built.panel && <mesh geometry={built.panel} material={mats.panel} />}
      {built.steel && <mesh geometry={built.steel} material={mats.steel} castShadow />}
      {built.led && <mesh geometry={built.led} material={mats.led} />}
      {built.dark && <mesh geometry={built.dark} material={mats.dark} />}
      {built.yellow && <mesh geometry={built.yellow} material={mats.yellow} />}
      {built.red && <mesh geometry={built.red} material={mats.red} />}
      {built.mirror && <mesh geometry={built.mirror} material={mats.mirror} />}
      {built.green && <mesh geometry={built.green} material={mats.green} />}
      {built.handrail && <mesh geometry={built.handrail} material={mats.handrail} castShadow />}

      {/* curved 180° newel caps at both ends (GLB asset with procedural fallback) */}
      {[-1, 1].map((side) => {
        const x = side * sideX;
        return (
          <group key={`newel-${side}`}>
            <group position={[x, deckY - 0.02, lowerEnd + 0.02]} scale={0.42}>
              <EscNewelAsset />
            </group>
            <group position={[x, topY - 0.02, upperEnd - 0.02]} rotation={[0, Math.PI, 0]} scale={0.42}>
              <EscNewelAsset />
            </group>
          </group>
        );
      })}
    </group>
  );
}