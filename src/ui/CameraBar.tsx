import type { JSX } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Box, CircleDot, DoorOpen, Eye, Sun } from 'lucide-react';
import { getCapacitySpec } from '../data/catalog';
import type { TranslationKey } from '../i18n/translations';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type { CameraPresetId } from '../types/sjec';

const CAMERAS: {
  id: CameraPresetId;
  icon: LucideIcon;
  key: TranslationKey;
}[] = [
  { id: 'hero-34', icon: Box, key: 'cam.hero-34' },
  { id: 'interior-wide', icon: Eye, key: 'cam.interior-wide' },
  { id: 'cop-closeup', icon: CircleDot, key: 'cam.cop-closeup' },
  { id: 'ceiling-detail', icon: Sun, key: 'cam.ceiling-detail' },
  { id: 'door-lobby', icon: DoorOpen, key: 'cam.door-lobby' },
];

export function CameraBar(): JSX.Element {
  const t = useT();
  const config = useAppStore((s) => s.config);
  const cameraPreset = useAppStore((s) => s.cameraPreset);
  const setCameraPreset = useAppStore((s) => s.setCameraPreset);

  const capacity = getCapacitySpec(config.modelId, config.capacityId);
  const modelShort = config.modelId === 'sjec-m300' ? 'M300' : 'M670';
  const presetLabel = config.presetId ?? t('dock.custom');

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
      </div>

      <nav
        className="ui-panel camera-bar animate-fade-in pointer-events-auto max-w-full"
        aria-label={t('cam.aria')}
      >
        {CAMERAS.map((camera) => {
          const Icon = camera.icon;
          const active = cameraPreset === camera.id;
          return (
            <button
              key={camera.id}
              type="button"
              data-testid={`cam-${camera.id}`}
              aria-pressed={active}
              aria-label={t(camera.key)}
              title={t(camera.key)}
              onClick={() => setCameraPreset(camera.id)}
              className="camera-btn flex-none"
            >
              <Icon
                size={15}
                strokeWidth={active ? 2.1 : 1.8}
                aria-hidden="true"
              />
              <span>{t(camera.key)}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
