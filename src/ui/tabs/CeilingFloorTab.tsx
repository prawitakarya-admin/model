import type { JSX } from 'react';
import {
  ceilings,
  floors,
  getCeilingFinish,
  getFloorFinish,
} from '../../data/catalog';
import { pickLabel, useT } from '../../i18n/translations';
import { useAppStore } from '../../store/useAppStore';
import { DockSectionHeader } from '../DockPrimitives';
import { finishBg } from '../finishVisuals';
import { CeilingMotif, FloorMotif } from '../previews';

export function CeilingFloorTab(): JSX.Element {
  const t = useT();
  const locale = t.locale;
  const config = useAppStore((s) => s.config);
  const patchConfig = useAppStore((s) => s.patchConfig);

  return (
    <div>
      <DockSectionHeader
        eyebrow={t('ceiling.eyebrow')}
        title={t('ceiling.title')}
        desc={t('ceiling.desc')}
      />

      <div className="grid grid-cols-2 gap-1.5">
        {ceilings.map((ceiling) => {
          const active = config.ceiling === ceiling.code;
          const name = pickLabel(ceiling, locale, ceiling.code);
          return (
            <button
              key={ceiling.code}
              type="button"
              data-testid={`ceiling-${ceiling.code}`}
              aria-pressed={active}
              aria-label={t('ceiling.cardAria', {
                code: ceiling.code,
                name,
              })}
              title={`${ceiling.code} · ${name}`}
              onClick={() => patchConfig({ ceiling: ceiling.code })}
              className="asset-card"
            >
              <span
                className="asset-preview"
                style={{
                  background: finishBg(
                    'ceiling',
                    ceiling.code,
                    getCeilingFinish(ceiling.code).frameColor,
                  ),
                }}
                aria-hidden="true"
              >
                <CeilingMotif style={ceiling.style} />
                <span className="asset-height">
                  {t('ceiling.height', { mm: ceiling.height_mm })}
                </span>
              </span>
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="finish-dot" aria-hidden="true" />
                <span className="truncate font-mono text-[11px] font-semibold leading-none tracking-[-0.01em] text-[var(--ink)]">
                  {ceiling.code}
                </span>
              </span>
              <span className="line-clamp-2 min-h-[33px] text-[13px] leading-[1.25] text-[var(--muted)]">
                {name}
              </span>
            </button>
          );
        })}
      </div>

      <div className="ui-hairline my-4" />

      <section aria-label={t('floor.title')}>
        <h4 className="text-[13px] font-semibold leading-tight tracking-[-0.012em] text-[var(--ink)]">
          {t('floor.title')}
        </h4>
        <p className="ui-section-desc mb-2 mt-1">{t('floor.desc')}</p>

        <div className="grid grid-cols-2 gap-1.5">
          {floors.map((floor) => {
            const active = config.floor === floor.code;
            const name = pickLabel(floor, locale, floor.code);
            return (
              <button
                key={floor.code}
                type="button"
                data-testid={`floor-${floor.code}`}
                aria-pressed={active}
                aria-label={t('floor.cardAria', { code: floor.code, name })}
                title={`${floor.code} · ${name}`}
                onClick={() => patchConfig({ floor: floor.code })}
                className="asset-card"
              >
                <span
                  className="asset-preview"
                  style={{
                    background: finishBg(
                      'floor',
                      floor.code,
                      getFloorFinish(floor.code).swatch,
                    ),
                  }}
                  aria-hidden="true"
                >
                  <FloorMotif generator={floor.generator} />
                </span>
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="finish-dot" aria-hidden="true" />
                  <span className="truncate font-mono text-[11px] font-semibold leading-none tracking-[-0.01em] text-[var(--ink)]">
                    {floor.code}
                  </span>
                </span>
                <span className="line-clamp-2 min-h-[33px] text-[13px] leading-[1.25] text-[var(--muted)]">
                  {name}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
