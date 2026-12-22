import type * as React from 'react';
import { useEffect } from 'react';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { ConfigDock } from './ConfigDock';
import { GuidedWizard } from './GuidedWizard';
import { TopBar } from './TopBar';
import { UseCaseOverlay } from './UseCaseOverlay';
import { ViewportControls } from './ViewportControls';

export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  const locale = useAppStore((s) => s.locale);
  const studioTheme = useAppStore((s) => s.studioTheme);
  const presentationMode = useAppStore((s) => s.presentationMode);
  const embedMode = useAppStore((s) => s.embedMode);
  const productMode = useAppStore((s) => s.productMode);
  const productCategory = useAppStore((s) => s.productCategory);
  const experienceMode = useAppStore((s) => s.experienceMode);
  const showUseCaseOverlay = useAppStore((s) => s.showUseCaseOverlay);
  const setPresentationMode = useAppStore((s) => s.setPresentationMode);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale;
    root.dataset.theme = studioTheme;
    root.style.colorScheme = studioTheme === 'gallery-light' ? 'light' : 'dark';
  }, [locale, studioTheme]);

  useEffect(() => {
    if (!presentationMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'h' && e.key !== 'H') return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      setPresentationMode(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presentationMode, setPresentationMode]);

  const overlayVisible = showUseCaseOverlay && !embedMode && !presentationMode;
  const chromeVisible = !presentationMode && !embedMode;

  return (
    <div
      className="studio-shell"
      role="region"
      aria-label={embedMode ? t('shell.embedAria') : t('shell.aria')}
      data-theme={studioTheme}
      data-locale={locale}
      data-embed={embedMode ? 'true' : 'false'}
      data-presentation={presentationMode ? 'true' : 'false'}
      data-product={productMode}
      data-category={productCategory}
      data-experience={experienceMode}
      data-overlay={overlayVisible ? 'true' : 'false'}
      lang={locale}
    >
      <div className="canvas-layer" aria-label={t('shell.canvasAria')}>
        {children}
      </div>

      <div className="pointer-events-none absolute inset-0 z-20">
        {chromeVisible ? <TopBar /> : null}
        {chromeVisible ? <GuidedWizard /> : null}
        {chromeVisible ? <ConfigDock /> : null}
        {chromeVisible ? <ViewportControls /> : null}
        {overlayVisible ? <UseCaseOverlay /> : null}

        {presentationMode ? (
          <div style={{ position: 'absolute', right: 14, top: 14, zIndex: 50 }}>
            <button
              type="button"
              data-testid="presentation-exit"
              aria-label={t('presentation.exit')}
              title={t('presentation.hint')}
              onClick={() => setPresentationMode(false)}
              className="presentation-pill pointer-events-auto"
            >
              <span className="presentation-dot" aria-hidden="true" />
              <span>{t('presentation.hint')}</span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
