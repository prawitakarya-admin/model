/**
 * EscalatorRig — frozen contract §5 entry point, mounted only when
 * productMode === 'escalator'. Props-only (no store reads). Centered at the
 * origin per contract §3: bottom landing +Z, top landing −Z.
 *
 * Paused by default (`config.running === false`): only EscalatorSteps owns a
 * useFrame, and it early-returns while paused — zero per-frame work. Layout
 * geometry is memoized on the geometric config fields only, so LED /
 * balustrade / running toggles never rebuild truss or step geometry.
 *
 * Draw-call budget: steps 4 + balustrade ≤ 12 (incl. 4 NewelCapAssets) +
 * truss ≤ 8 = ≤ 24 calls worst case; 2 tiny procedural textures.
 */
import { memo, useMemo } from 'react';
import type { JSX } from 'react';
import type { EscalatorConfig } from '../../types/sjec';
import { computeEscalatorLayout } from './escalatorMath';
import { EscalatorSteps } from './EscalatorSteps';
import { EscalatorBalustrade } from './EscalatorBalustrade';
import { EscalatorTruss } from './EscalatorTruss';

export const EscalatorRig = memo(function EscalatorRig(props: {
  config: EscalatorConfig;
  xrayMode: boolean;
}): JSX.Element {
  const { config, xrayMode } = props;

  // Layout depends only on the geometric config fields; LED / balustrade /
  // running toggles must not rebuild truss & step geometry.
  const layout = useMemo(
    () => computeEscalatorLayout(config),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [config.modelId, config.riseMm, config.stepWidthMm],
  );

  return (
    <group>
      <EscalatorSteps layout={layout} running={config.running === true} />
      <EscalatorBalustrade layout={layout} xrayMode={xrayMode} config={config} />
      <EscalatorTruss layout={layout} xrayMode={xrayMode} />
    </group>
  );
});
