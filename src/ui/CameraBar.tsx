import type { JSX } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  AlignJustify,
  ArrowUpRight,
  Box,
  Check,
  CircleDot,
  DoorOpen,
  Eye,
  Layers,
  Scan,
  Sun,
} from 'lucide-react';
import {
  ELEVATOR_CAMERA_IDS,
  ESCALATOR_CAMERA_IDS,
  computeEscalatorLengthMm,
  getCameraPresetMeta,
  getCapacitySpec,
} from '../data/catalog';
import { localized, useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type { CameraPresetId } from '../types/sjec';
import { XRayToolbar } from './XRayToolbar';

/** Stable icon per bookmark; labels come from the catalog (EN/ID). */
const CAMERA_ICONS: Record<CameraPresetId, LucideIcon> = {
  'hero-34': Box,
  'interior-wide': Eye,
  'cop-closeup': CircleDot,
  'ceiling-detail': Sun,
  'door-lobby': DoorOpen,
  'xray-full': Scan,
  'esc-hero': ArrowUpRight,
  'esc-truss': Layers,
  'esc-comb': AlignJustify,
};

export function CameraBar(): JSX.Element {
  const t = useT();
  const locale = t.locale;
  const config = useAppStore((s) => s.config);
  const productMode = useAppStore((s) => s.productMode);
  const escalatorConfig = useAppStore((s) => s.escalatorConfig);
  const cameraPreset = useAppStore((s) => s.cameraPreset);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const setCameraPreset = useAppStore((s) => s.setCameraPreset);

  const cameraIds =
    productMode === 'escalator' ? ESCALATOR_CAMERA_IDS : ELEVATOR_CAMERA_IDS;
  // X-Ray + sim group on elevator is the widest toolbar state: compact camera
  // buttons to icons (CSS `.camera-bar--sim`) so the pill never reaches the dock.
  const simCompact = productMode === 'elevator' && xrayMode;
  const numFmt = new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-US');

  const capacity = getCapacitySpec(config.modelId, config.capacityId);
  const modelShort = config.modelId === 'sjec-m300' ? 'M300' : 'M670';
  const presetLabel = config.presetId ?? t('dock.custom');
  const trussLengthMm = computeEscalatorLengthMm(
    escalatorConfig.modelId,
    escalatorConfig.riseMm,
  );

  return (
    <div
      className="pointer-events-none absolute bottom-3 left-3 z-30 flex min-w-0 flex-col items-start gap-2"
      style={{ maxWidth: 'calc(100vw - var(--dock-reserve) - 12px)' }}
    >
      <div
        className="ui-chip spec-badge"
        data-testid="spec-badge"
        aria-label={t('cam.badgeAria')}
      >
        {productMode === 'escalator' ? (
          <>
            <span className="font-semibold text-[var(--ink)]">
              {escalatorConfig.modelId}
            </span>
            <span className="spec-badge-sep" aria-hidden="true">
              ·
            </span>
            <span>H {numFmt.format(escalatorConfig.riseMm)} mm</span>
            <span className="spec-badge-sep" aria-hidden="true">
              ·
            </span>
            <span>L {numFmt.format(trussLengthMm)} mm</span>
          </>
        ) : (
          <>
            <span className="font-semibold text-[var(--ink)]">{modelShort}</span>
            <span className="spec-badge-sep" aria-hidden="true">
              ·
            </span>
            <span>{capacity.load_kg} kg</span>
            <span className="spec-badge-sep" aria-hidden="true">
              ·
            </span>
            <span>
              {capacity.car_w_mm}×{capacity.car_d_mm} mm
            </span>
            <span className="spec-badge-sep" aria-hidden="true">
              ·
            </span>
            <span className="font-semibold text-[var(--ink)]">{presetLabel}</span>
          </>
        )}
      </div>

      <nav
        className={`ui-panel camera-bar animate-fade-in pointer-events-auto max-w-full${
          simCompact ? ' camera-bar--sim' : ''
        }`}
        aria-label={t('cam.aria')}
      >
        {cameraIds.map((id) => {
          const Icon = CAMERA_ICONS[id] ?? Box;
          const meta = getCameraPresetMeta(id);
          const label = localized(locale, meta?.label_en ?? id, meta?.label_id);
          const active = cameraPreset === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`cam-${id}`}
              aria-pressed={active}
              aria-label={label}
              title={label}
              onClick={() => setCameraPreset(id)}
              className="camera-btn flex-none"
            >
              <Icon
                size={15}
                strokeWidth={active ? 2.1 : 1.8}
                aria-hidden="true"
              />
              <span className="camera-btn-label">{label}</span>
              {active ? (
                <Check
                  size={12}
                  strokeWidth={2.5}
                  aria-hidden="true"
                  className="camera-btn-check"
                />
              ) : null}
            </button>
          );
        })}

        <span className="camera-bar-divider" aria-hidden="true" />

        <XRayToolbar inline />
      </nav>
    </div>
  );
}