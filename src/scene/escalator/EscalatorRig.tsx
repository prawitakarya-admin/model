import { useMemo } from 'react';
import * as THREE from 'three';
import type { EscalatorConfig } from '../../types/sjec';
import { getPbrMaterial } from '../materials/pbrLibrary';
import { computeEscalatorLayout } from './escalatorMath';
import { EscalatorSteps } from './EscalatorSteps';
import { EscalatorBalustrade } from './EscalatorBalustrade';
import { EscalatorTruss } from './EscalatorTruss';

export function EscalatorRig({ config, xrayMode }: { config: EscalatorConfig; xrayMode: boolean }) {
  const layout = useMemo(() => computeEscalatorLayout(config), [config]);
  const mats = useMemo(
    () => ({
      plate: getPbrMaterial('hairline'),
      dark: getPbrMaterial('dark'),
      yellow: getPbrMaterial('yellow'),
      mirror: getPbrMaterial('mirror'),
    }),
    [],
  );
  const { lowerLandingZ, upperLandingZ, riseM, outerWidthM, widthM } = layout;
  const entryDepth = 1.0;
  const bottomPlateZ = lowerLandingZ + entryDepth * 0.58;
  const topPlateZ = upperLandingZ - entryDepth * 0.58;

  return (
    <group>
      <EscalatorTruss layout={layout} xrayMode={xrayMode} />
      <EscalatorSteps layout={layout} running={config.running} />
      <EscalatorBalustrade layout={layout} xrayMode={xrayMode} />

      {/* etched stainless landing plates at both ends */}
      <mesh position={[0, 0.018, bottomPlateZ]} receiveShadow material={mats.plate}>
        <boxGeometry args={[outerWidthM - 0.08, 0.036, entryDepth]} />
      </mesh>
      <mesh position={[0, riseM + 0.018, topPlateZ]} receiveShadow material={mats.plate}>
        <boxGeometry args={[outerWidthM - 0.08, 0.036, entryDepth]} />
      </mesh>
      {/* yellow nosing strips on landing plate entrances */}
      <mesh position={[0, 0.038, bottomPlateZ + entryDepth / 2 - 0.04]} material={mats.yellow}>
        <boxGeometry args={[outerWidthM - 0.16, 0.008, 0.06]} />
      </mesh>
      <mesh position={[0, riseM + 0.038, topPlateZ - entryDepth / 2 + 0.04]} material={mats.yellow}>
        <boxGeometry args={[outerWidthM - 0.16, 0.008, 0.06]} />
      </mesh>
      {/* landing plate anti-slip groove lines */}
      {[0.26, 0.44, 0.62].map((off) => (
        <mesh key={`bg-${off}`} position={[0, 0.037, bottomPlateZ - entryDepth / 2 + off]} material={mats.dark}>
          <boxGeometry args={[widthM * 0.86, 0.004, 0.012]} />
        </mesh>
      ))}
      {[0.26, 0.44, 0.62].map((off) => (
        <mesh key={`tg-${off}`} position={[0, riseM + 0.037, topPlateZ + entryDepth / 2 - off]} material={mats.dark}>
          <boxGeometry args={[widthM * 0.86, 0.004, 0.012]} />
        </mesh>
      ))}

      {/* landing plate side trims */}
      {[-1, 1].map((side) => (
        <group key={`plate-trim-${side}`}>
          <mesh position={[side * (outerWidthM / 2 - 0.055), 0.04, bottomPlateZ]} material={mats.mirror}>
            <boxGeometry args={[0.055, 0.04, entryDepth]} />
          </mesh>
          <mesh position={[side * (outerWidthM / 2 - 0.055), riseM + 0.04, topPlateZ]} material={mats.mirror}>
            <boxGeometry args={[0.055, 0.04, entryDepth]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
