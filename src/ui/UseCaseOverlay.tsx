import { useEffect, useState } from 'react';
import { USE_CASE_IDS, USE_CASE_PRESETS } from '../data/catalog';
import { localized, useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type { UseCaseId } from '../types/sjec';

const useCaseImages = import.meta.glob('../../public/images/use-cases/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

function imageFor(id: UseCaseId): string | null {
  for (const [key, url] of Object.entries(useCaseImages)) {
    if (key.endsWith(`/${id}.webp`)) return url;
  }
  return null;
}

const FALLBACK_GRADIENTS: Record<UseCaseId, [string, string]> = {
  office: ['#3f556c', '#c7b9a4'],
  mall: ['#5c4c61', '#d7b78a'],
  hospital: ['#256b6d', '#cfe4e1'],
  hotel: ['#4a3525', '#b88d58'],
  transit: ['#2e4f6d', '#bcc7ce'],
  cargo: ['#3c3f40', '#d9a400'],
};

export function UseCaseOverlay() {
  const t = useT();
  const locale = useAppStore((s) => s.locale);
  const active = useAppStore((s) => s.useCase);
  const selectUseCase = useAppStore((s) => s.selectUseCase);
  const skipToEngineer = useAppStore((s) => s.skipToEngineer);
  const dismissUseCasePicker = useAppStore((s) => s.dismissUseCasePicker);
  const [failed, setFailed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      dismissUseCasePicker();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dismissUseCasePicker]);

  return (
    <div
      className="uc-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="uc-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) dismissUseCasePicker();
      }}
    >
      <div className="uc-modal">
        <div className="uc-head">
          <div>
            <div className="uc-eyebrow">{t('overlay.eyebrow')}</div>
            <h1 className="uc-title" id="uc-title">{t('overlay.title')}</h1>
            <p className="uc-subtitle">{t('overlay.subtitle')}</p>
          </div>
          <button type="button" className="btn-primary" onClick={skipToEngineer}>
            {t('overlay.skip')}
          </button>
        </div>

        <div className="uc-grid">
          {USE_CASE_IDS.map((id) => {
            const preset = USE_CASE_PRESETS[id];
            const imgSrc = imageFor(id);
            const imgFailed = failed[id];
            const [c1, c2] = FALLBACK_GRADIENTS[id];
            return (
              <button
                key={id}
                type="button"
                className={`uc-card ${active === id ? 'is-active' : ''}`}
                onClick={() => selectUseCase(id)}
                data-usecase={id}
              >
                <div
                  className="uc-hero"
                  style={{ ['--c1' as any]: c1, ['--c2' as any]: c2 }}
                >
                  {imgSrc && !imgFailed ? (
                    <img
                      src={imgSrc}
                      alt=""
                      loading="lazy"
                      onError={() => setFailed((prev) => ({ ...prev, [id]: true }))}
                    />
                  ) : (
                    <div className="uc-hero-fallback" aria-hidden="true" />
                  )}
                  <span className="uc-hero-tag" style={{ position: 'absolute', left: 10, top: 10, zIndex: 2 }}>
                    {t(`cat.${preset.productCategory}`)}
                  </span>
                </div>
                <div className="uc-card-body">
                  <div className="uc-card-title-row">
                    <span className="uc-card-title">{localized(preset.title, locale)}</span>
                    <span className="uc-card-cat">{preset.modelId}</span>
                  </div>
                  <p className="uc-card-pitch">{localized(preset.pitch, locale)}</p>
                  <ul className="uc-specs">
                    {preset.specs.slice(0, 3).map((spec, i) => (
                      <li key={i}>{localized(spec, locale)}</li>
                    ))}
                  </ul>
                  <div className="uc-card-foot">
                    <span>{t('overlay.explore')}</span>
                    <span>→</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        <div className="uc-hint">{t('overlay.escToClose')}</div>
      </div>
    </div>
  );
}
