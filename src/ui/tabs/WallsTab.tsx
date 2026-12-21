import type { JSX } from 'react';
import { useState } from 'react';
import { ArrowLeftRight, Check } from 'lucide-react';
import { getWallFinish, walls } from '../../data/catalog';
import type { TranslationKey } from '../../i18n/translations';
import { pickLabel, useT } from '../../i18n/translations';
import { useAppStore } from '../../store/useAppStore';
import { DockSectionHeader } from '../DockPrimitives';
import { finishBg } from '../finishVisuals';

type WallField = 'sideWall' | 'rearWall' | 'frontReturn' | 'doorFinish';

const SURFACES: {
  field: WallField;
  key: TranslationKey;
  testId: string;
}[] = [
  { field: 'sideWall', key: 'walls.surface.side', testId: 'side' },
  { field: 'rearWall', key: 'walls.surface.rear', testId: 'rear' },
  { field: 'frontReturn', key: 'walls.surface.frontReturn', testId: 'front' },
  { field: 'doorFinish', key: 'walls.surface.doors', testId: 'doors' },
];

export function WallsTab(): JSX.Element {
  const t = useT();
  const locale = t.locale;
  const config = useAppStore((s) => s.config);
  const patchConfig = useAppStore((s) => s.patchConfig);

  const [surface, setSurface] = useState<WallField>('sideWall');

  const setWall = (field: WallField, code: string) => {
    if (field === 'sideWall') patchConfig({ sideWall: code });
    else if (field === 'rearWall') patchConfig({ rearWall: code });
    else if (field === 'frontReturn') patchConfig({ frontReturn: code });
    else patchConfig({ doorFinish: code });
  };

  const surfaceMeta =
    SURFACES.find((item) => item.field === surface) ?? SURFACES[0];
  const surfaceLabel = t(surfaceMeta.key);
  const selected = config[surface];
  const selectedLabel = pickLabel(getWallFinish(selected), locale, selected);

  const alreadySynced =
    config.frontReturn === config.sideWall &&
    config.doorFinish === config.sideWall;

  return (
    <div>
      <DockSectionHeader
        eyebrow={t('walls.eyebrow')}
        title={t('walls.title')}
        desc={t('walls.desc')}
      />

      <div
        className="segmented grid-cols-4"
        role="group"
        aria-label={t('walls.title')}
      >
        {SURFACES.map((item) => (
          <button
            key={item.field}
            type="button"
            data-testid={`wall-surface-${item.testId}`}
            aria-pressed={surface === item.field}
            onClick={() => setSurface(item.field)}
            className="segmented-item min-h-[42px]"
          >
            {t(item.key)}
          </button>
        ))}
      </div>

      <div className="wall-header mt-2.5">
        <div className="group-label mb-1.5">
          <span className="group-label-title">{t('walls.currentFinish')}</span>
          <span className="group-label-value">{surfaceLabel}</span>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <span className="schedule-code flex-none">{selected}</span>
          <span
            className="min-w-0 truncate text-[13px] font-semibold leading-tight text-[var(--ink)]"
            title={selectedLabel}
          >
            {selectedLabel}
          </span>
        </div>

        <button
          type="button"
          data-testid="sync-front-doors"
          disabled={alreadySynced}
          onClick={() =>
            patchConfig({
              frontReturn: config.sideWall,
              doorFinish: config.sideWall,
            })
          }
          className="sync-btn mt-2.5"
          title={alreadySynced ? t('walls.syncDone') : t('walls.sync')}
        >
          {alreadySynced ? (
            <Check size={15} strokeWidth={2.2} aria-hidden="true" />
          ) : (
            <ArrowLeftRight size={14} strokeWidth={2} aria-hidden="true" />
          )}
          <span>{alreadySynced ? t('walls.syncDone') : t('walls.sync')}</span>
        </button>

        {!alreadySynced ? (
          <p
            className="mt-2 text-[11.5px] leading-snug text-[var(--muted)]"
            data-testid="wall-mismatch"
          >
            {t('walls.mismatch', {
              front: config.frontReturn,
              doors: config.doorFinish,
              target: config.sideWall,
            })}
          </p>
        ) : null}
      </div>

      <div className="finish-grid mt-2.5">
        {walls.map((finish) => {
          const active = selected === finish.code;
          const name = pickLabel(finish, locale, finish.code);
          return (
            <button
              key={finish.code}
              type="button"
              data-testid={`finish-${surface}-${finish.code}`}
              aria-pressed={active}
              aria-label={t('walls.finishAria', {
                surface: surfaceLabel,
                code: finish.code,
                name,
              })}
              title={`${finish.code} · ${name}`}
              onClick={() => setWall(surface, finish.code)}
              className="finish-card"
            >
              <span
                className="finish-band"
                style={{
                  background: finishBg('wall', finish.code, finish.color),
                }}
                aria-hidden="true"
              />
              <span className="mt-2 flex min-w-0 items-center gap-1.5">
                <span className="finish-dot" aria-hidden="true" />
                <span className="truncate font-mono text-[11px] font-semibold leading-none tracking-[-0.01em] text-[var(--ink)]">
                  {finish.code}
                </span>
              </span>
              <span className="mt-1 truncate text-[11px] leading-tight text-[var(--muted)]">
                {name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
