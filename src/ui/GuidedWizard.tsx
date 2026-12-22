import type { JSX } from 'react';
import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import {
  MACHINE_EXPLAINER,
  cabinPresets,
  getPresetById,
  handrails,
  type CabinPreset,
} from '../data/catalog';
import {
  localized,
  pickLabel,
  type TranslationKey,
  useT,
} from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type {
  ButtonCode,
  DisplayCode,
  FocusTargetId,
  GuidedStepId,
  HandrailPlacement,
} from '../types/sjec';

const STEPS: GuidedStepId[] = ['machine', 'cabin', 'touch', 'tech'];

const STEP_LABEL_KEYS: Record<GuidedStepId, TranslationKey> = {
  machine: 'wizard.step.machine',
  cabin: 'wizard.step.cabin',
  touch: 'wizard.step.touch',
  tech: 'wizard.step.tech',
};

const FOCUS_KEYS: Record<'walls' | 'ceiling' | 'floor', TranslationKey> = {
  walls: 'wizard.focus.walls',
  ceiling: 'wizard.focus.ceiling',
  floor: 'wizard.focus.floor',
};

interface MoodSpec {
  id: string;
  labelKey: TranslationKey;
  swatches: string[];
  presetId: string | null;
}

function findPresetByKeywords(
  keywords: string[],
  fallbackKnownId: string,
  fallbackIndex: number,
): string | null {
  const pool = cabinPresets as CabinPreset[];
  const hit = pool.find((preset) => {
    const haystack = `${preset.name_en} ${preset.name_id} ${preset.series} ${preset.tag_en} ${preset.tag_id}`.toLowerCase();
    return keywords.some((word) => haystack.includes(word));
  });
  if (hit) return hit.id;
  const indexed = pool[fallbackIndex]?.id ?? null;
  if (indexed) return indexed;
  if (getPresetById(fallbackKnownId)) return fallbackKnownId;
  return pool[0]?.id ?? null;
}

const MOODS: MoodSpec[] = [
  {
    id: 'walnut',
    labelKey: 'wizard.mood.walnut',
    swatches: ['#b6895b', '#6b4f3a', '#e8dccb', '#8b5e3c'],
    presetId: findPresetByKeywords(
      ['walnut', 'boutique', 'hospitality'],
      'JH-001',
      0,
    ),
  },
  {
    id: 'titanium',
    labelKey: 'wizard.mood.titanium',
    swatches: ['#2b2f36', '#4a4f57', '#8d949c', '#1c1f24'],
    presetId: findPresetByKeywords(
      ['titanium', 'executive', 'dark', 'graphite'],
      'JH-001',
      1,
    ),
  },
  {
    id: 'silver',
    labelKey: 'wizard.mood.silver',
    swatches: ['#c9ced4', '#9aa2aa', '#e6e9ec', '#7c848c'],
    presetId: findPresetByKeywords(
      ['silver', 'brushed', 'modern', 'contemporary'],
      'JC-002',
      2,
    ),
  },
  {
    id: 'steel',
    labelKey: 'wizard.mood.steel',
    swatches: ['#d8dadd', '#a7acb2', '#f0f1f2', '#6e747b'],
    presetId: findPresetByKeywords(
      ['hairline', 'steel', 'classic', 'stainless'],
      'JC-003B',
      3,
    ),
  },
];

const BUTTON_OPTIONS: { code: ButtonCode; labelKey: TranslationKey }[] = [
  { code: 'BC001', labelKey: 'wizard.touch.round' },
  { code: 'BS001', labelKey: 'wizard.touch.square' },
];

const DISPLAY_OPTIONS: { code: DisplayCode; labelKey: TranslationKey }[] = [
  { code: 'segment-led', labelKey: 'display.segment' },
  { code: 'dot-matrix', labelKey: 'display.dot' },
  { code: 'lcd-10', labelKey: 'display.lcd' },
];

const HANDRAIL_OPTIONS: {
  code: HandrailPlacement;
  labelKey: TranslationKey;
}[] = [
  { code: 'none', labelKey: 'placement.none' },
  { code: 'rear', labelKey: 'placement.rear' },
  { code: 'sides', labelKey: 'placement.sides' },
  { code: 'three-sides', labelKey: 'placement.threeSides' },
];

/**
 * Default Guided Mode: one calm, visual decision per step in a slim floating
 * panel (never wider than 340 px).
 */
export function GuidedWizard(): JSX.Element | null {
  const t = useT();
  const locale = t.locale;

  const config = useAppStore((s) => s.config);
  const productMode = useAppStore((s) => s.productMode);
  const experienceMode = useAppStore((s) => s.experienceMode);
  const showUseCaseOverlay = useAppStore((s) => s.showUseCaseOverlay);
  const embedMode = useAppStore((s) => s.embedMode);
  const guidedStep = useAppStore((s) => s.guidedStep);
  const focusTarget = useAppStore((s) => s.focusTarget);
  const pressedFloor = useAppStore((s) => s.pressedFloor);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const simMode = useAppStore((s) => s.simMode);
  const mechMotion = useAppStore((s) => s.mechMotion);
  const escalatorRunning = useAppStore((s) => s.escalatorConfig.running);

  const setModel = useAppStore((s) => s.setModel);
  const applyPreset = useAppStore((s) => s.applyPreset);
  const patchConfig = useAppStore((s) => s.patchConfig);
  const setGuidedStep = useAppStore((s) => s.setGuidedStep);
  const setExperienceMode = useAppStore((s) => s.setExperienceMode);
  const focusPart = useAppStore((s) => s.focusPart);
  const setProductMode = useAppStore((s) => s.setProductMode);
  const setXrayMode = useAppStore((s) => s.setXrayMode);
  const setSimMode = useAppStore((s) => s.setSimMode);
  const setMechMotion = useAppStore((s) => s.setMechMotion);
  const setPressedFloor = useAppStore((s) => s.setPressedFloor);
  const toggleEscalatorRunning = useAppStore((s) => s.toggleEscalatorRunning);

  const stepIndex = Math.max(0, STEPS.indexOf(guidedStep));
  const isVisible =
    experienceMode === 'guided' && !showUseCaseOverlay && !embedMode;

  const lastStepRef = useRef<GuidedStepId | null>(null);

  // Auto-frame each step on entry without hijacking an active escalator view.
  useEffect(() => {
    if (!isVisible) return;
    if (lastStepRef.current === guidedStep) return;
    lastStepRef.current = guidedStep;

    if (guidedStep === 'machine' && productMode === 'elevator') {
      focusPart('machine-top');
    } else if (guidedStep === 'cabin' && productMode === 'elevator') {
      focusPart('walls');
    } else if (guidedStep === 'touch' && productMode === 'elevator') {
      focusPart('buttons');
    } else if (guidedStep === 'tech') {
      if (!xrayMode) setXrayMode(true);
      focusPart('xray');
    }
    // Focus should only re-run when the guided step changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guidedStep, isVisible]);

  if (!isVisible) return null;

  const goNext = () => {
    if (stepIndex < STEPS.length - 1) {
      setGuidedStep(STEPS[stepIndex + 1]);
    } else {
      setExperienceMode('engineer');
    }
  };

  const goBack = () => {
    if (stepIndex > 0) setGuidedStep(STEPS[stepIndex - 1]);
  };

  const ensureElevator = () => {
    if (productMode === 'escalator') setProductMode('elevator');
  };

  const handleModelSelect = (modelId: 'sjec-m300' | 'sjec-m670') => {
    setModel(modelId);
    ensureElevator();
    focusPart('machine-top');
  };

  const handleFocusSurface = (surface: 'walls' | 'ceiling' | 'floor') => {
    const target: FocusTargetId = surface;
    focusPart(target);
  };

  const toggleMechMotion = () => {
    ensureElevator();
    if (!mechMotion) setXrayMode(true);
    setMechMotion(!mechMotion);
  };

  const toggleSim = (mode: 'ard' | 'seismic') => {
    ensureElevator();
    setSimMode(simMode === mode ? 'idle' : mode);
  };

  return (
    <aside
      className="guided-wizard ui-panel"
      data-testid="guided-wizard"
      aria-label={t('wizard.aria')}
    >
      <header className="wizard-header">
        <div className="wizard-header-top">
          <p className="ui-eyebrow">{t('wizard.eyebrow')}</p>
          <span className="wizard-step-count">
            {t('wizard.stepCount', { n: stepIndex + 1 })}
          </span>
        </div>
        <h2 className="wizard-title">{t(STEP_LABEL_KEYS[guidedStep])}</h2>
        <div className="wizard-progress" aria-hidden="true">
          {STEPS.map((step, index) => (
            <span
              key={step}
              className={`wizard-progress-seg${
                index <= stepIndex ? ' is-done' : ''
              }${index === stepIndex ? ' is-current' : ''}`}
            />
          ))}
        </div>
      </header>

      <div className="wizard-body">
        {guidedStep === 'machine' ? (
          <div className="wizard-section">
            <h3 className="wizard-heading">
              {t('wizard.step.machine.heading')}
            </h3>
            <p className="wizard-sub">{t('wizard.step.machine.sub')}</p>

            <div className="wizard-model-list">
              {MACHINE_EXPLAINER.map((card) => {
                const active = config.modelId === card.modelId;
                const title = localized(
                  locale,
                  card.title.en,
                  card.title.id,
                );
                return (
                  <button
                    key={card.id}
                    type="button"
                    data-testid={`wizard-model-${card.modelId}`}
                    aria-pressed={active}
                    aria-label={t('wizard.model.aria', {
                      model: card.model,
                      title,
                    })}
                    onClick={() => handleModelSelect(card.modelId)}
                    className="wizard-card wizard-model-card"
                  >
                    <span className="wizard-card-top">
                      <span className="wizard-model-code">{card.model}</span>
                      <span className="wizard-check" aria-hidden="true">
                        {active ? (
                          <Check size={13} strokeWidth={2.6} />
                        ) : null}
                      </span>
                    </span>
                    <span className="wizard-card-title">{title}</span>
                    <span className="wizard-card-text">
                      {localized(locale, card.summary.en, card.summary.id)}
                    </span>
                    <span className="wizard-bullets">
                      {card.bullets.map((bullet, index) => (
                        <span key={index} className="wizard-bullet">
                          {localized(locale, bullet.en, bullet.id)}
                        </span>
                      ))}
                    </span>
                    {active ? (
                      <span className="wizard-selected-tag">
                        {t('wizard.model.selected')}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {productMode === 'escalator' ? (
              <div className="wizard-note">
                <p>{t('wizard.machine.escalatorNote')}</p>
                <button
                  type="button"
                  data-testid="wizard-machine-switch-elevator"
                  onClick={() => setProductMode('elevator')}
                  className="wizard-inline-btn"
                >
                  {t('wizard.machine.switchElevator')}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {guidedStep === 'cabin' ? (
          <div className="wizard-section">
            <h3 className="wizard-heading">
              {t('wizard.step.cabin.heading')}
            </h3>
            <p className="wizard-sub">{t('wizard.step.cabin.sub')}</p>

            <div className="wizard-mood-list">
              {MOODS.map((mood) => {
                const active =
                  mood.presetId !== null && config.presetId === mood.presetId;
                const name = t(mood.labelKey);
                return (
                  <button
                    key={mood.id}
                    type="button"
                    data-testid={`wizard-mood-${mood.id}`}
                    aria-pressed={active}
                    aria-label={t('wizard.mood.applyAria', { name })}
                    onClick={() => {
                      if (mood.presetId) applyPreset(mood.presetId);
                    }}
                    className="wizard-card wizard-mood-card"
                  >
                    <span className="wizard-card-top">
                      <span className="wizard-card-title">{name}</span>
                      <span className="wizard-check" aria-hidden="true">
                        {active ? (
                          <Check size={13} strokeWidth={2.6} />
                        ) : null}
                      </span>
                    </span>
                    <span className="wizard-mood-meta">
                      <span className="wizard-swatches" aria-hidden="true">
                        {mood.swatches.map((color) => (
                          <span
                            key={color}
                            className="wizard-swatch"
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </span>
                      <span className="wizard-sku">
                        {mood.presetId ?? '—'}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              className="wizard-surface-row"
              role="group"
              aria-label={t('wizard.step.cabin.heading')}
            >
              {(['walls', 'ceiling', 'floor'] as const).map((surface) => {
                const active = focusTarget === surface;
                const label = t(FOCUS_KEYS[surface]);
                return (
                  <button
                    key={surface}
                    type="button"
                    data-testid={`wizard-focus-${surface}`}
                    aria-pressed={active}
                    aria-label={t('wizard.focus.aria', { surface: label })}
                    onClick={() => handleFocusSurface(surface)}
                    className="wizard-pill"
                  >
                    {active ? (
                      <Check size={12} strokeWidth={2.6} aria-hidden="true" />
                    ) : null}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {guidedStep === 'touch' ? (
          <div className="wizard-section">
            <h3 className="wizard-heading">
              {t('wizard.step.touch.heading')}
            </h3>
            <p className="wizard-sub">{t('wizard.step.touch.sub')}</p>

            <div className="wizard-field">
              <span className="wizard-field-label">
                {t('wizard.touch.buttons')}
              </span>
              <div className="wizard-choice-grid two">
                {BUTTON_OPTIONS.map((option) => {
                  const active = config.button === option.code;
                  const label = t(option.labelKey);
                  return (
                    <button
                      key={option.code}
                      type="button"
                      data-testid={`wizard-button-${option.code}`}
                      aria-pressed={active}
                      aria-label={t('wizard.touch.buttonAria', {
                        style: label,
                      })}
                      onClick={() => patchConfig({ button: option.code })}
                      className="wizard-choice"
                    >
                      <span
                        className={`wizard-button-glyph ${
                          option.code === 'BC001'
                            ? 'is-round'
                            : 'is-square'
                        }`}
                        aria-hidden="true"
                      >
                        <span className="wizard-button-core" />
                      </span>
                      <span className="wizard-choice-text">
                        <span>{label}</span>
                        <span className="wizard-sku">{option.code}</span>
                      </span>
                      {active ? (
                        <Check size={13} strokeWidth={2.6} aria-hidden="true" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="wizard-field">
              <span className="wizard-field-label">
                {t('wizard.touch.display')}
              </span>
              <div className="wizard-choice-grid three">
                {DISPLAY_OPTIONS.map((option) => {
                  const active = config.display === option.code;
                  return (
                    <button
                      key={option.code}
                      type="button"
                      data-testid={`wizard-display-${option.code}`}
                      aria-pressed={active}
                      onClick={() => patchConfig({ display: option.code })}
                      className="wizard-pill wizard-pill--stack"
                    >
                      {active ? (
                        <Check
                          size={12}
                          strokeWidth={2.6}
                          aria-hidden="true"
                        />
                      ) : null}
                      <span>{t(option.labelKey)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="wizard-field">
              <span className="wizard-field-label">
                {t('wizard.touch.handrail')}
              </span>
              <div className="wizard-pill-row">
                {HANDRAIL_OPTIONS.map((option) => {
                  const active = config.handrailPlacement === option.code;
                  return (
                    <button
                      key={option.code}
                      type="button"
                      data-testid={`wizard-handrail-${option.code}`}
                      aria-pressed={active}
                      onClick={() =>
                        patchConfig({ handrailPlacement: option.code })
                      }
                      className="wizard-pill"
                    >
                      {active ? (
                        <Check
                          size={12}
                          strokeWidth={2.6}
                          aria-hidden="true"
                        />
                      ) : null}
                      <span>{t(option.labelKey)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="wizard-field">
              <label
                className="wizard-field-label"
                htmlFor="wizard-handrail-finish"
              >
                {t('wizard.touch.handrailFinish')}
              </label>
              <select
                id="wizard-handrail-finish"
                data-testid="wizard-handrail-finish"
                value={config.handrail}
                onChange={(event) =>
                  patchConfig({ handrail: event.target.value })
                }
                className="wizard-select"
              >
                {handrails.map((finish) => (
                  <option key={finish.code} value={finish.code}>
                    {pickLabel(finish, locale)} · {finish.code}
                  </option>
                ))}
              </select>
            </div>

            <div className="wizard-field">
              <button
                type="button"
                role="switch"
                data-testid="wizard-disability-toggle"
                aria-checked={config.auxiliaryDisabilityCop}
                onClick={() =>
                  patchConfig({
                    auxiliaryDisabilityCop:
                      !config.auxiliaryDisabilityCop,
                  })
                }
                className="wizard-toggle-card"
              >
                <span className="wizard-toggle-text">
                  <span className="wizard-field-label">
                    {t('wizard.touch.disability')}
                  </span>
                  <span className="wizard-field-hint">
                    {t('wizard.touch.disabilityHint')}
                  </span>
                </span>
                <span
                  className={`wizard-switch${
                    config.auxiliaryDisabilityCop ? ' is-on' : ''
                  }`}
                  aria-hidden="true"
                >
                  <span className="wizard-switch-knob" />
                </span>
              </button>
            </div>

            <div className="wizard-field">
              <span className="wizard-field-label">
                {t('wizard.touch.floorTitle')}
              </span>
              <span className="wizard-field-hint">
                {t('wizard.touch.floorSub')}
              </span>
              <div
                className="wizard-floor-grid"
                role="group"
                aria-label={t('wizard.touch.floorTitle')}
              >
                {Array.from({ length: 12 }, (_, index) => index + 1).map(
                  (floor) => {
                    const active = pressedFloor === floor;
                    return (
                      <button
                        key={floor}
                        type="button"
                        data-testid={`wizard-floor-${floor}`}
                        aria-pressed={active}
                        aria-label={t('wizard.touch.floorAria', {
                          n: floor,
                        })}
                        onClick={() => setPressedFloor(floor)}
                        className="wizard-floor-btn"
                      >
                        {active ? (
                          <Check
                            size={11}
                            strokeWidth={2.8}
                            aria-hidden="true"
                          />
                        ) : null}
                        <span>{floor}</span>
                      </button>
                    );
                  },
                )}
              </div>
              <p className="wizard-readout" aria-live="polite">
                {t('wizard.touch.floorPressed', { n: pressedFloor })}
              </p>
            </div>
          </div>
        ) : null}

        {guidedStep === 'tech' ? (
          <div className="wizard-section">
            <h3 className="wizard-heading">
              {t('wizard.step.tech.heading')}
            </h3>
            <p className="wizard-sub">{t('wizard.step.tech.sub')}</p>

            <div className="wizard-toggle-list">
              <button
                type="button"
                data-testid="wizard-xray-toggle"
                aria-pressed={xrayMode}
                onClick={() => setXrayMode(!xrayMode)}
                className="wizard-toggle-card"
              >
                <span className="wizard-toggle-text">
                  <span className="wizard-field-label">
                    {t('xray.toggle')}
                  </span>
                  <span className="wizard-field-hint">
                    {t('wizard.tech.xrayDesc')}
                  </span>
                </span>
                <span className="wizard-check" aria-hidden="true">
                  {xrayMode ? <Check size={13} strokeWidth={2.6} /> : null}
                </span>
              </button>

              <button
                type="button"
                data-testid="wizard-mech-motion"
                aria-pressed={mechMotion}
                onClick={toggleMechMotion}
                className="wizard-toggle-card"
              >
                <span className="wizard-toggle-text">
                  <span className="wizard-field-label">
                    {t('wizard.tech.mechMotion')}
                  </span>
                  <span className="wizard-field-hint">
                    {t('wizard.tech.mechMotionDesc')}
                  </span>
                </span>
                <span className="wizard-check" aria-hidden="true">
                  {mechMotion ? (
                    <Check size={13} strokeWidth={2.6} />
                  ) : null}
                </span>
              </button>
            </div>

            <div className="wizard-demo-grid">
              <button
                type="button"
                data-testid="wizard-demo-ard"
                aria-pressed={simMode === 'ard'}
                onClick={() => toggleSim('ard')}
                className="wizard-card wizard-demo-card"
              >
                <span className="wizard-card-top">
                  <span className="wizard-card-title">
                    {t('sim.ard')}
                  </span>
                  <span className="wizard-check" aria-hidden="true">
                    {simMode === 'ard' ? (
                      <Check size={13} strokeWidth={2.6} />
                    ) : null}
                  </span>
                </span>
                <span className="wizard-card-text">
                  {t('wizard.tech.ardDesc')}
                </span>
              </button>

              <button
                type="button"
                data-testid="wizard-demo-seismic"
                aria-pressed={simMode === 'seismic'}
                onClick={() => toggleSim('seismic')}
                className="wizard-card wizard-demo-card"
              >
                <span className="wizard-card-top">
                  <span className="wizard-card-title">
                    {t('sim.seismic')}
                  </span>
                  <span className="wizard-check" aria-hidden="true">
                    {simMode === 'seismic' ? (
                      <Check size={13} strokeWidth={2.6} />
                    ) : null}
                  </span>
                </span>
                <span className="wizard-card-text">
                  {t('wizard.tech.seismicDesc')}
                </span>
              </button>
            </div>

            {simMode !== 'idle' ? (
              <button
                type="button"
                data-testid="wizard-sim-stop"
                onClick={() => setSimMode('idle')}
                className="wizard-inline-btn"
              >
                {t('sim.stop')}
              </button>
            ) : null}

            {productMode === 'escalator' ? (
              <div className="wizard-note">
                <p>{t('wizard.tech.escalatorNote')}</p>
                <div className="wizard-note-actions">
                  <button
                    type="button"
                    data-testid="wizard-escalator-motion"
                    aria-pressed={escalatorRunning}
                    onClick={toggleEscalatorRunning}
                    className="wizard-inline-btn"
                  >
                    {escalatorRunning
                      ? `${t('esc.motion.pause')} · ${t('esc.motion.running')}`
                      : `${t('esc.motion.play')} · ${t('esc.motion.paused')}`}
                  </button>
                  <button
                    type="button"
                    data-testid="wizard-tech-switch-elevator"
                    onClick={() => setProductMode('elevator')}
                    className="wizard-inline-btn"
                  >
                    {t('wizard.tech.switchElevator')}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <footer className="wizard-footer">
        <button
          type="button"
          data-testid="wizard-back"
          onClick={goBack}
          disabled={stepIndex === 0}
          className="wizard-nav-btn"
        >
          {t('wizard.back')}
        </button>
        <button
          type="button"
          data-testid="wizard-next"
          onClick={goNext}
          className="wizard-nav-btn is-primary"
        >
          {stepIndex === STEPS.length - 1
            ? t('wizard.finish')
            : t('wizard.next')}
        </button>
      </footer>
    </aside>
  );
}
