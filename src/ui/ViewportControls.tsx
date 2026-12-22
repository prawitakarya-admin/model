import { useAppStore } from '../store/useAppStore';
import { useT } from '../i18n/translations';

export function ViewportControls() {
  const t = useT();
  const productMode = useAppStore((s) => s.productMode);
  const productCategory = useAppStore((s) => s.productCategory);
  const doorOpen = useAppStore((s) => s.doorOpen);
  const escalatorConfig = useAppStore((s) => s.escalatorConfig);
  const conveyorConfig = useAppStore((s) => s.conveyorConfig);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const studioTheme = useAppStore((s) => s.studioTheme);
  const crowdEnabled = useAppStore((s) => s.crowdEnabled);
  const peopleAvailable = useAppStore((s) => s.peopleAvailable);

  const openUseCasePicker = useAppStore((s) => s.openUseCasePicker);
  const setDoorOpen = useAppStore((s) => s.setDoorOpen);
  const toggleEscalatorRunning = useAppStore((s) => s.toggleEscalatorRunning);
  const toggleConveyorRunning = useAppStore((s) => s.toggleConveyorRunning);
  const toggleXrayMode = useAppStore((s) => s.toggleXrayMode);
  const setStudioTheme = useAppStore((s) => s.setStudioTheme);
  const setCrowdEnabled = useAppStore((s) => s.setCrowdEnabled);

  const running = productCategory === 'conveyor' ? conveyorConfig.running : escalatorConfig.running;
  const isEsc = productMode === 'escalator';

  return (
    <div className="viewport-bar" role="toolbar" aria-label={t('controls.aria')} data-testid="viewport-controls">
      <button
        type="button"
        className="vp-btn"
        onClick={openUseCasePicker}
        title={t('controls.useCase')}
        data-testid="vp-usecase"
      >
        <span className="vp-ico" aria-hidden="true">▦</span>
        {t('controls.useCase')}
      </button>
      <span className="vp-divider" aria-hidden="true" />
      {!isEsc ? (
        <button
          type="button"
          className="vp-btn"
          onClick={() => setDoorOpen(!doorOpen)}
          title={doorOpen ? t('controls.doorsOpen') : t('controls.doorsClosed')}
          data-testid="vp-door"
        >
          <span className="vp-ico" aria-hidden="true">◫</span>
          {doorOpen ? t('controls.doorsOpen') : t('controls.doorsClosed')}
        </button>
      ) : (
        <button
          type="button"
          className={`vp-btn ${running ? 'is-active' : ''}`}
          onClick={() => (productCategory === 'conveyor' ? toggleConveyorRunning() : toggleEscalatorRunning())}
          title={running ? t('controls.pause') : t('controls.play')}
          data-testid="vp-play"
        >
          <span className="vp-ico" aria-hidden="true">{running ? '❚❚' : '▶'}</span>
          {running ? t('controls.pause') : t('controls.play')}
        </button>
      )}
      <span className="vp-divider" aria-hidden="true" />
      <button
        type="button"
        className={`vp-btn ${xrayMode ? 'is-active' : ''}`}
        onClick={toggleXrayMode}
        aria-pressed={xrayMode}
        title={t('controls.xray')}
        data-testid="vp-xray"
      >
        <span className="vp-ico" aria-hidden="true">◇</span>
        {t('controls.xray')}
      </button>
      <button
        type="button"
        className="vp-btn"
        onClick={() => setStudioTheme(studioTheme === 'gallery-light' ? 'boardroom-dark' : 'gallery-light')}
        title={t('controls.theme')}
        data-testid="vp-theme"
      >
        <span className="vp-ico" aria-hidden="true">◐</span>
        {studioTheme === 'gallery-light' ? t('theme.gallery') : t('theme.boardroom')}
      </button>
      {peopleAvailable ? (
        <button
          type="button"
          className={`vp-btn ${crowdEnabled ? 'is-active' : ''}`}
          onClick={() => setCrowdEnabled(!crowdEnabled)}
          aria-pressed={crowdEnabled}
          title={crowdEnabled ? t('controls.peopleOn') : t('controls.peopleOff')}
          data-testid="vp-people"
        >
          <span className="vp-ico" aria-hidden="true">◉</span>
          {t('controls.people')}
        </button>
      ) : null}
    </div>
  );
}
