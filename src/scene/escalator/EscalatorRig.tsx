import { useEffect, useMemo } from 'react';
import type { EscalatorConfig } from '../../types/sjec';
import { getPbrMaterial } from '../materials/pbrLibrary';
import { mergeBoxes } from '../utils/batch';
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

  // One merged mesh per material (was 14 individual box meshes).
  const geos = useMemo(() => {
    const grooveOffsets = [0.26, 0.44, 0.62];
    return {
      plate: mergeBoxes([
        { size: [outerWidthM - 0.08, 0.036, entryDepth], pos: [0, 0.018, bottomPlateZ] },
        { size: [outerWidthM - 0.08, 0.036, entryDepth], pos: [0, riseM + 0.018, topPlateZ] },
      ]),
      yellow: mergeBoxes([
        { size: [outerWidthM - 0.16, 0.008, 0.06], pos: [0, 0.038, bottomPlateZ + entryDepth / 2 - 0.04] },
        { size: [outerWidthM - 0.16, 0.008, 0.06], pos: [0, riseM + 0.038, topPlateZ - entryDepth / 2 + 0.04] },
      ]),
      dark: mergeBoxes([
        ...grooveOffsets.map((off) => ({
          size: [widthM * 0.86, 0.004, 0.012] as [number, number, number],
          pos: [0, 0.037, bottomPlateZ - entryDepth / 2 + off] as [number, number, number],
        })),
        ...grooveOffsets.map((off) => ({
          size: [widthM * 0.86, 0.004, 0.012] as [number, number, number],
          pos: [0, riseM + 0.037, topPlateZ + entryDepth / 2 - off] as [number, number, number],
        })),
      ]),
      mirror: mergeBoxes(
        [-1, 1].flatMap((side) => [
          { size: [0.055, 0.04, entryDepth] as [number, number, number], pos: [side * (outerWidthM / 2 - 0.055), 0.04, bottomPlateZ] as [number, number, number] },
          { size: [0.055, 0.04, entryDepth] as [number, number, number], pos: [side * (outerWidthM / 2 - 0.055), riseM + 0.04, topPlateZ] as [number, number, number] },
        ]),
      ),
    };
  }, [lowerLandingZ, upperLandingZ, riseM, outerWidthM, widthM, bottomPlateZ, topPlateZ]);

  useEffect(
    () => () => {
      geos.plate.dispose();
      geos.yellow.dispose();
      geos.dark.dispose();
      geos.mirror.dispose();
    },
    [geos],
  );

  return (
    <group>
      <EscalatorTruss layout={layout} xrayMode={xrayMode} />
      <EscalatorSteps layout={layout} running={config.running} />
      <EscalatorBalustrade layout={layout} xrayMode={xrayMode} />

      {/* etched stainless landing plates + nosings + grooves + trims, merged per material */}
      <mesh geometry={geos.plate} material={mats.plate} receiveShadow />
      <mesh geometry={geos.yellow} material={mats.yellow} />
      <mesh geometry={geos.dark} material={mats.dark} />
      <mesh geometry={geos.mirror} material={mats.mirror} />
    </group>
  );
}