import type { JSX } from 'react';
import { DoorClosed, DoorOpen, Moon, Sun } from 'lucide-react';
import {
  getCapacitySpec,
  getModelById,
  passengerModels,
} from '../data/catalog';
import { localized, useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { LocaleSwitch } from './LocaleSwitch';
import { ModeSwitch } from './ModeSwitch';

/**
 * Compact replacement for the TopBar when the showcase is embedded (`?embed=1`).
 * Keeps product mode, model, capacity, door, theme and language controls reachable
 * inside the dock so embedded visitors are never stuck on one configuration.
 * Escalator mode trims the strip to mode + theme + locale (no elevator hardware).
 */
export function EmbedControls(): JSX.Element {
  const t = useT();
  const locale = t.locale;

  const config = useAppStore((s) => s.config);
  const studioTheme = useAppStore((s) => s.studioTheme);
  const doorOpen = useAppStore((s) => s.doorOpen);
  const productMode = useAppStore((s) => s.productMode);
  const setModel = useAppStore((s) => s.setModel);
  const setCapacity = useAppStore((s) => s.setCapacity);
  const toggleDoorOpen = useAppStore((s) => s.toggleDoorOpen);
  const setStudioTheme = useAppStore((s) => s.setStudioTheme);

  const isElevator = productMode === 'elevator';
  const model = getModelById(config.modelId);
  const capacity = getCapacitySpec(config.modelId, config.capacityId);
  const series = localized(locale, model.series_en, model.series_id);

  const isLight = studioTheme === 'gallery-light';
  const themeLabel = isLight ? t('theme.gallery') : t('theme.boardroom');
  const themeAction = isLight
    ? t('theme.switchToBoardroom')
    : t('theme.switchToGallery');
  const ThemeIcon = isLight ? Sun : Moon;

  const doorStateLabel = doorOpen ? t('door.labelOpen') : t('door.labelClosed');
  const doorActionLabel = doorOpen ? t('door.actionOpen') : t('door.actionClose');

  return (
    <div
      className="embed-controls px-3 py-2.5"
      data-testid="embed-controls"
    >
      <div className="flex items-center gap-1.5">
        <ModeSwitch compact />

        {isElevator ? (
          <button
            type="button"
            data-testid="door-toggle"
            aria-label={doorStateLabel}
            aria-pressed={doorOpen}
            title={doorActionLabel}
            onClick={toggleDoorOpen}
            className="control-btn is-state icon-btn flex-none"
          >
            {doorOpen ? (
              <DoorOpen size={16} strokeWidth={1.9} aria-hidden="true" />
            ) : (
              <DoorClosed size={16} strokeWidth={1.9} aria-hidden="true" />
            )}
          </button>
        ) : null}

        <button
          type="button"
          data-testid="theme-toggle"
          aria-label={themeLabel}
          aria-pressed={!isLight}
          title={themeAction}
          onClick={() =>
            setStudioTheme(isLight ? 'boardroom-dark' : 'gallery-light')
          }
          className="control-btn is-state icon-btn flex-none"
        >
          <ThemeIcon size={16} strokeWidth={1.9} aria-hidden="true" />
        </button>

        {!isElevator ? <LocaleSwitch className="flex-none" /> : null}
      </div>

      {isElevator ? (
        <>
          <div className="mt-2 flex items-center gap-1.5">
            <div
              className="model-rail min-w-0 flex-1"
              role="group"
              aria-label={t('model.label')}
            >
              {passengerModels.map((item) => {
                const active = config.modelId === item.id;
                const label = t(
                  item.id === 'sjec-m300' ? 'model.m300' : 'model.m670',
                );
                const itemSeries = localized(
                  locale,
                  item.series_en,
                  item.series_id,
                );
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`model-${item.id}`}
                    aria-pressed={active}
                    title={`${label} — ${itemSeries}`}
                    onClick={() => setModel(item.id)}
                    className="model-btn min-w-0 flex-1 truncate"
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <LocaleSwitch className="flex-none" />
          </div>

          <div className="mt-2 flex items-center gap-1.5">
            <select
              data-testid="embed-capacity"
              aria-label={t('capacity.selectAria')}
              title={`${t('capacity.label')} — ${t('model.label')}: ${series}`}
              value={capacity.id}
              onChange={(event) => setCapacity(event.target.value)}
              className="embed-select"
            >
              {model.capacities.map((spec) => (
                <option key={spec.id} value={spec.id}>
                  {t('capacity.optionShort', {
                    kg: spec.load_kg,
                    w: spec.car_w_mm,
                    d: spec.car_d_mm,
                  })}
                </option>
              ))}
            </select>
          </div>
        </>
      ) : null}
    </div>
  );
}