import { useMemo } from 'react';
import * as THREE from 'three';
import { getHandrailColor } from '../../data/catalog';
import { getPbrMaterial } from '../materials/pbrLibrary';
import { EscNewelAsset } from '../assets/AssetLoader';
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

  const segments = useMemo<Segment[]>(() => {
    const arr: Segment[] = [];
    arr.push({ z1: lowerEnd, y1: deckY, z2: bottomIncline, y2: deckY, length: Math.max(0.05, lowerEnd - bottomIncline) });
    arr.push({ z1: bottomIncline, y1: deckY, z2: topIncline, y2: topY, length: Math.hypot(bottomIncline - topIncline, rise) });
    arr.push({ z1: topIncline, y1: topY, z2: upperEnd, y2: topY, length: Math.max(0.05, topIncline - upperEnd) });
    return arr;
  }, [lowerEnd, upperEnd, bottomIncline, topIncline, deckY, topY, rise]);

  const geometries = useMemo(
    () => ({
      panels: segments.map((s) => prismGeometry(s.z1, s.y1, s.z2, s.y2, 0.92, isGlass ? 0.02 : 0.045)),
      skirts: segments.map((s) => prismGeometry(s.z1, s.y1, s.z2, s.y2, 0.22, 0.055)),
      ledLow: segments.map((s) => prismGeometry(s.z1, s.y1 + 0.06, s.z2, s.y2 + 0.06, 0.018, 0.02)),
      ledHigh: segments.map((s) => prismGeometry(s.z1, s.y1 + 0.96, s.z2, s.y2 + 0.96, 0.018, 0.018)),
    }),
    [segments, isGlass],
  );

  const handrailCurves = useMemo(() => {
    const hY = deckY + 1.03;
    const make = (x: number) => {
      const pts: THREE.Vector3[] = [
        new THREE.Vector3(x, hY + rise, upperEnd + 0.02),
        new THREE.Vector3(x, hY + rise, topIncline - 0.08),
        new THREE.Vector3(x, hY + rise, topIncline),
        new THREE.Vector3(x, hY, bottomIncline),
        new THREE.Vector3(x, hY, bottomIncline + 0.08),
        new THREE.Vector3(x, hY, lowerEnd - 0.02),
      ];
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.2);
      return new THREE.TubeGeometry(curve, 64, 0.033, 10, false);
    };
    return { left: make(-sideX), right: make(sideX) };
  }, [sideX, lowerEnd, upperEnd, bottomIncline, topIncline, deckY, rise]);

  const combY = layout.baseDeckY + 0.035;
  const combBottomZ = lowerEnd - 0.06;
  const combTopZ = upperEnd + 0.06;

  return (
    <group>
      {[-1, 1].map((side) => {
        const x = side * sideX;
        return (
          <group key={`bal-${side}`}>
            {/* glass / inclined stainless panels */}
            {geometries.panels.map((g, i) => (
              <mesh key={`panel-${i}`} geometry={g} position={[x, 0, 0]} material={mats.panel} />
            ))}
            {/* stainless skirting base panels */}
            {geometries.skirts.map((g, i) => (
              <mesh key={`skirt-${i}`} geometry={g} position={[x + side * 0.008, 0, 0]} material={mats.steel} castShadow />
            ))}
            {/* skirting / deck LED strips */}
            {layout.config.skirtLed
              ? geometries.ledLow.map((g, i) => (
                  <mesh key={`ledlow-${i}`} geometry={g} position={[x + side * 0.04, 0, 0]} material={mats.led} />
                ))
              : null}
            {layout.config.combLed
              ? geometries.ledHigh.map((g, i) => (
                  <mesh key={`ledhigh-${i}`} geometry={g} position={[x + side * 0.026, 0, 0]} material={mats.led} />
                ))
              : null}

            {/* curved 180° newel caps at both ends */}
            <group position={[x, deckY - 0.02, lowerEnd + 0.02]} scale={0.42}>
              <EscNewelAsset />
            </group>
            <group position={[x, topY - 0.02, upperEnd - 0.02]} rotation={[0, Math.PI, 0]} scale={0.42}>
              <EscNewelAsset />
            </group>
            {/* handrail nose returns */}
            <mesh position={[x, deckY + 1.03, lowerEnd + 0.02]} rotation={[Math.PI / 2, 0, 0]} material={mats.handrail}>
              <torusGeometry args={[0.175, 0.033, 10, 24, Math.PI]} />
            </mesh>
            <mesh position={[x, deckY + 1.03 + rise, upperEnd - 0.02]} rotation={[Math.PI / 2, 0, Math.PI]} material={mats.handrail}>
              <torusGeometry args={[0.175, 0.033, 10, 24, Math.PI]} />
            </mesh>

            {/* balustrade upper cap rail / glass clamp */}
            {segments.map((s, i) => {
              const y1 = s.y1 + 0.92;
              const y2 = s.y2 + 0.92;
              return (
                <mesh key={`cap-${i}`} geometry={prismGeometry(s.z1, y1, s.z2, y2, 0.04, 0.045)} position={[x, 0, 0]} material={mats.steel} />
              );
            })}
          </group>
        );
      })}

      {/* continuous rubber handrails */}
      <mesh geometry={handrailCurves.left} material={mats.handrail} castShadow />
      <mesh geometry={handrailCurves.right} material={mats.handrail} castShadow />

      {/* comb plates with yellow teeth + optional LED comb lighting */}
      {[combBottomZ, combTopZ].map((z, idx) => {
        const y = combY + (idx === 1 ? rise : 0);
        return (
          <group key={`comb-${idx}`} position={[0, y, z]}>
            <mesh material={mats.dark}>
              <boxGeometry args={[layout.widthM + 0.04, 0.026, 0.16]} />
            </mesh>
            <mesh position={[0, 0.018, 0]} material={mats.yellow}>
              <boxGeometry args={[layout.widthM + 0.02, 0.024, 0.12]} />
            </mesh>
            {Array.from({ length: 9 }).map((_, ti) => (
              <mesh key={`tooth-${ti}`} position={[-layout.widthM / 2 + 0.07 + ti * ((layout.widthM - 0.14) / 8), 0.034, idx === 0 ? 0.065 : -0.065]} material={mats.dark}>
                <boxGeometry args={[0.012, 0.01, 0.035]} />
              </mesh>
            ))}
            {layout.config.combLed ? (
              <mesh position={[0, 0.008, idx === 0 ? 0.105 : -0.105]} material={mats.led}>
                <boxGeometry args={[layout.widthM * 0.92, 0.008, 0.018]} />
              </mesh>
            ) : null}
          </group>
        );
      })}

      {/* operating panels at both landings with red e-stop + key switch */}
      {[0, 1].map((end) => {
        const z = end === 0 ? lowerEnd + 0.12 : upperEnd - 0.12;
        const y = (end === 0 ? deckY : topY) + 0.58;
        return (
          <group key={`op-${end}`} position={[sideX - 0.1, y, z]}>
            <mesh material={mats.dark}>
              <boxGeometry args={[0.09, 0.32, 0.15]} />
            </mesh>
            <mesh position={[-0.049, 0.07, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.red}>
              <cylinderGeometry args={[0.026, 0.022, 0.014, 20]} />
            </mesh>
            <mesh position={[-0.049, -0.045, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.mirror}>
              <cylinderGeometry args={[0.018, 0.018, 0.012, 18]} />
            </mesh>
            <mesh position={[-0.047, -0.125, 0.03]} material={mats.steel}>
              <boxGeometry args={[0.006, 0.04, 0.05]} />
            </mesh>
          </group>
        );
      })}

      {/* FEH20 LED traffic light */}
      {layout.model.family === 'FEH20' ? (
        <group>
          {[0, 1].map((end) => {
            const z = end === 0 ? lowerEnd + 0.16 : upperEnd - 0.16;
            const y = (end === 0 ? deckY : topY) + 1.38;
            return (
              <group key={`light-${end}`} position={[sideX, y, z]}>
                <mesh material={mats.dark}>
                  <boxGeometry args={[0.11, 0.22, 0.07]} />
                </mesh>
                <mesh position={[sideX > 0 ? 0.045 : -0.045, 0.05, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.red}>
                  <cylinderGeometry args={[0.03, 0.03, 0.025, 20]} />
                </mesh>
                <mesh position={[sideX > 0 ? 0.045 : -0.045, -0.05, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.green}>
                  <cylinderGeometry args={[0.03, 0.03, 0.025, 20]} />
                </mesh>
              </group>
            );
          })}
        </group>
      ) : null}

      {/* anti-climb / inner brush hint along deck edges */}
      {[-1, 1].map((side) => (
        <mesh key={`inner-skirt-${side}`} position={[side * (layout.widthM / 2 + 0.035), layout.baseDeckY + 0.1, (layout.inclineBottomZ + layout.inclineTopZ) / 2]} material={mats.dark}>
          <boxGeometry args={[0.025, 0.18, Math.abs(layout.inclineBottomZ - layout.inclineTopZ) * 0.6]} />
        </mesh>
      ))}
    </group>
  );
}
