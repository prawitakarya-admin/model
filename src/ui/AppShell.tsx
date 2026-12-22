import type * as React from 'react';
import type { JSX } from 'react';
import { useEffect } from 'react';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { CameraBar } from './CameraBar';
import { ConfigDock } from './ConfigDock';
import { GuidedWizard } from './GuidedWizard';
import { TopBar } from './TopBar';
import { UseCaseOverlay } from './UseCaseOverlay';
import { useUiStore } from './useUiStore';

/**
 * Full-viewport 3D stage underneath pointer-events-none HUD overlays.
 * Interactive panels opt back into pointer events with `pointer-events-auto`.
 */
export function AppShell({
  children,
}: {
  children: React.ReactNode;
}): JSX.Element {
  const t = useT();
  const locale = useAppStore((s) => s.locale);
  const studioTheme = useAppStore((s) => s.studioTheme);
  const presentationMode = useAppStore((s) => s.presentationMode);
  const embedMode = useAppStore((s) => s.embedMode);
  const productMode = useAppStore((s) => s.productMode);
  const experienceMode = useAppStore((s) => s.experienceMode);
  const showUseCaseOverlay = useAppStore((s) => s.showUseCaseOverlay);
  const setPresentationMode = useAppStore((s) => s.setPresentationMode);

  const dockOpen = useUiStore((s) => s.dockOpen);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale;
    root.dataset.theme = studioTheme;
    root.style.colorScheme =
      studioTheme === 'gallery-light' ? 'light' : 'dark';
  }, [locale, studioTheme]);

  const overlayVisible =
    showUseCaseOverlay && !embedMode && !presentationMode;
  const wizardVisible =
    experienceMode === 'guided' &&
    !showUseCaseOverlay &&
    !embedMode &&
    !presentationMode;
  const engineerDockVisible =
    !presentationMode &&
    (embedMode || experienceMode === 'engineer');
  const reserveDockSpace =
    wizardVisible || (engineerDockVisible && dockOpen);

  return (
    <div
      className="studio-shell"
      role="region"
      aria-label={embedMode ? t('dock.embedAria') : t('shell.aria')}
      data-theme={studioTheme}
      data-locale={locale}
      data-embed={embedMode ? 'true' : 'false'}
      data-presentation={presentationMode ? 'true' : 'false'}
      data-product={productMode}
      data-experience={experienceMode}
      data-dock-open={reserveDockSpace ? 'true' : 'false'}
      lang={locale}
    >
      <div
        className="canvas-layer"
        role="region"
        aria-label={t('shell.canvasAria')}
      >
        {children}
      </div>

      <div className="pointer-events-none absolute inset-0 z-20">
        {!presentationMode && !embedMode ? <TopBar /> : null}
        {wizardVisible ? <GuidedWizard /> : null}
        {engineerDockVisible ? <ConfigDock /> : null}
        <CameraBar />

        {overlayVisible ? <UseCaseOverlay /> : null}

        {presentationMode ? (
          <div className="absolute right-3 top-3 z-50">
            <button
              type="button"
              data-testid="presentation-exit"
              aria-label={t('presentation.exitHint')}
              title={t('presentation.exitHint')}
              onClick={() => setPresentationMode(false)}
              className="ui-panel presentation-pill pointer-events-auto"
            >
              <span className="presentation-dot" aria-hidden="true" />
              <span>{t('presentation.exitHint')}</span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
