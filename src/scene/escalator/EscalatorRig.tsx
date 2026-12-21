/**
 * EscalatorRig — frozen contract §5 entry point, mounted by Q1 only when
 * productMode === 'escalator'. Props-only (no store reads). Centered at the
 * origin per contract §4: bottom landing +Z, top landing −Z.
 *
 * Demand-frameloop discipline: paused (default) means zero per-frame work —
 * only EscalatorSteps owns a useFrame, and it early-returns while paused.
 * The soft floor shadow footprint is rendered inside EscalatorTruss.
 * Module budget: ≤ 15 draw calls (2 steps + ≤6 balustrade + 7 truss),
 * well under the 32-call rig cap; ~25k tris worst case; 1 texture.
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
      <EscalatorSteps layout={layout} config={config} />
      <EscalatorBalustrade layout={layout} config={config} />
      <EscalatorTruss layout={layout} config={config} xrayMode={xrayMode} />
    </group>
  );
});