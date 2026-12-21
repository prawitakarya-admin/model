import type { JSX } from 'react';
import { useLayoutEffect, useRef } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import {
  cabinPresets,
  getCeilingFinish,
  getFloorFinish,
  getWallFinish,
} from '../../data/catalog';
import { localizeSeries, localized, useT } from '../../i18n/translations';
import { useAppStore } from '../../store/useAppStore';
import { DockSectionHeader } from '../DockPrimitives';
import { finishBg } from '../finishVisuals';
import { useUiStore } from '../useUiStore';

export function PresetsTab(): JSX.Element {
  const t = useT();
  const locale = t.locale;
  const activePresetId = useAppStore((s) => s.config.presetId);
  const applyPreset = useAppStore((s) => s.applyPreset);
  const setLastPresetId = useUiStore((s) => s.setLastPresetId);
  const activeCardRef = useRef<HTMLButtonElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Snap the active preset to the optical centre of the dock scroller after
  // an apply (including Playwright's auto-scroll), so no card is cut mid-border.
  useLayoutEffect(() => {
    const scroller = rootRef.current?.closest(
      '.config-dock-scroll',
    ) as HTMLElement | null;
    if (!scroller || scroller.clientHeight <= 0) return;
    const card = activeCardRef.current;
    if (!card) {
      scroller.scrollTop = 0;
      return;
    }
    const scrollerRect = scroller.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const cardTop = cardRect.top - scrollerRect.top + scroller.scrollTop;
    const centered =
      cardTop - (scroller.clientHeight - cardRect.height) / 2;
    const maxScroll = Math.max(
      0,
      scroller.scrollHeight - scroller.clientHeight,
    );
    scroller.scrollTop = Math.min(Math.max(0, centered), maxScroll);
  }, [activePresetId]);

  return (
    <div ref={rootRef}>
      <DockSectionHeader
        eyebrow={t('presets.eyebrow')}
        title={t('presets.title')}
        desc={t('presets.desc')}
      />

      {!activePresetId ? (
        <div className="info-banner mb-2.5" role="status">
          <span
            className="mt-[5px] h-1.5 w-1.5 flex-none rounded-full bg-[var(--tick)]"
            aria-hidden="true"
          />
          <span>{t('presets.customNotice')}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        {cabinPresets.map((preset) => {
          const active = activePresetId === preset.id;
          const name = localized(locale, preset.name_en, preset.name_id);
          const tag = localized(locale, preset.tag_en, preset.tag_id);
          const seriesLabel = localizeSeries(preset.series, locale);
          const strip = [
            finishBg(
              'wall',
              preset.sideWall,
              getWallFinish(preset.sideWall).color,
            ),
            finishBg(
              'ceiling',
              preset.ceiling,
              getCeilingFinish(preset.ceiling).frameColor,
            ),
            finishBg(
              'floor',
              preset.floor,
              getFloorFinish(preset.floor).swatch,
            ),
          ];

          return (
            <button
              key={preset.id}
              ref={active ? activeCardRef : undefined}
              type="button"
              data-testid={`preset-${preset.id}`}
              aria-pressed={active}
              aria-label={t('presets.applyAria', { id: preset.id, name })}
              onClick={() => {
                setLastPresetId(preset.id);
                applyPreset(preset.id);
              }}
              className="preset-card"
            >
              <span className="flex items-stretch gap-2">
                <span className="preset-strip" aria-hidden="true">
                  {strip.map((background, index) => (
                    <span
                      key={index}
                      className="preset-strip-chip"
                      style={{ background }}
                    />
                  ))}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="series-pill">
                      <span>{seriesLabel}</span>
                    </span>
                    <span className="ui-mono flex-none whitespace-nowrap text-[10.5px] font-semibold tracking-[0.01em] text-[var(--muted)]">
                      {preset.id}
                    </span>
                  </span>
                  <span className="mt-1.5 block truncate text-[13px] font-semibold leading-tight tracking-[-0.012em] text-[var(--ink)]">
                    {name}
                  </span>
                  <span className="mt-1 block truncate text-[12px] leading-snug text-[var(--muted)]">
                    {tag}
                  </span>
                </span>

                <span className="flex w-3.5 flex-none items-center justify-center text-[var(--muted)]">
                  {active ? (
                    <Check
                      size={14}
                      strokeWidth={2.4}
                      className="text-[var(--ink)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronRight
                      size={14}
                      strokeWidth={1.9}
                      aria-hidden="true"
                    />
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
