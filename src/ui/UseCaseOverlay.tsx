import type { JSX } from 'react';
import { USE_CASE_PRESETS } from '../data/catalog';
import { localized, useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';

const USE_CASE_ORDER = ['office', 'mall', 'hospital', 'hotel'] as const;

/**
 * Calm full-viewport frosted launcher shown on first boot over the live 3D
 * scene. Lets the visitor pick a building type or bypass straight to the
 * raw engineer configurator.
 */
export function UseCaseOverlay(): JSX.Element | null {
  const t = useT();
  const locale = t.locale;

  const showUseCaseOverlay = useAppStore((s) => s.showUseCaseOverlay);
  const embedMode = useAppStore((s) => s.embedMode);
  const selectUseCase = useAppStore((s) => s.selectUseCase);
  const skipToEngineer = useAppStore((s) => s.skipToEngineer);

  if (!showUseCaseOverlay || embedMode) return null;

  return (
    <section
      className="use-case-overlay"
      data-testid="use-case-overlay"
      aria-label={t('overlay.title')}
    >
      <div className="use-case-overlay-inner">
        <header className="use-case-header">
          <div className="use-case-heading">
            <p className="ui-eyebrow">{t('overlay.eyebrow')}</p>
            <h1 className="use-case-title">{t('overlay.title')}</h1>
            <p className="use-case-subtitle">{t('overlay.subtitle')}</p>
          </div>
          <button
            type="button"
            data-testid="skip-to-engineer"
            onClick={skipToEngineer}
            className="engineer-bypass"
          >
            {t('overlay.skipEngineer')}
          </button>
        </header>

        <div className="use-case-grid">
          {USE_CASE_ORDER.map((id) => {
            const preset = USE_CASE_PRESETS[id];
            const title = localized(
              locale,
              preset.title.en,
              preset.title.id,
            );
            const pitch = localized(
              locale,
              preset.pitch.en,
              preset.pitch.id,
            );
            const isEscalator = preset.productMode === 'escalator';
            const modelLabel = isEscalator
              ? t('esc.model.fes302')
              : preset.modelId === 'sjec-m300'
                ? t('model.m300')
                : t('model.m670');

            return (
              <button
                key={id}
                type="button"
                data-testid={`use-case-card-${id}`}
                aria-label={t('overlay.cardAria', { title })}
                onClick={() => selectUseCase(id)}
                className="use-case-card"
              >
                <span className="use-case-wardrobe" aria-hidden="true">
                  {preset.wardrobe.map((color, index) => (
                    <span
                      key={`${color}-${index}`}
                      className="use-case-swatch"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </span>
                <span className="use-case-card-title">{title}</span>
                <span className="use-case-pitch">{pitch}</span>
                <span className="use-case-specs">
                  {preset.specs.map((spec, index) => (
                    <span key={index} className="use-case-spec">
                      {localized(locale, spec.en, spec.id)}
                    </span>
                  ))}
                </span>
                <span className="use-case-card-foot">
                  <span className="use-case-tag">
                    {isEscalator
                      ? t('overlay.escalatorTag')
                      : t('overlay.elevatorTag')}
                  </span>
                  <span className="use-case-model">{modelLabel}</span>
                </span>
              </button>
            );
          })}
        </div>

        <p className="use-case-hint">{t('overlay.hint')}</p>
      </div>
    </section>
  );
}
