import { useMemo } from 'react';
import {
  buttons as buttonFinishes,
  ceilings,
  cops,
  displays,
  elevatorFunctions,
  escalatorFeatures,
  escalatorModels,
  floors,
  getCapacitySpec,
  getEscalatorModel,
  getModelById,
  getPresetById,
  handrailColors,
  handrails,
  walls,
} from '../data/catalog';
import { localized, pickLabel, translateFunctionName, translateReactionNote, useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type { EscalatorConfig, GuidedStepId, ModelId } from '../types/sjec';
import { computeEscalatorLayout, computeReactionForces } from '../scene/escalator/escalatorMath';

const STEP_ORDER: GuidedStepId[] = ['machine', 'cabin', 'touch', 'tech'];

function formatM(mm: number): string {
  return (mm / 1000).toFixed(2);
}

export function GuidedWizard() {
  const t = useT();
  const locale = useAppStore((s) => s.locale);
  const productMode = useAppStore((s) => s.productMode);
  const productCategory = useAppStore((s) => s.productCategory);
  const experienceMode = useAppStore((s) => s.experienceMode);
  const showOverlay = useAppStore((s) => s.showUseCaseOverlay);
  const presentationMode = useAppStore((s) => s.presentationMode);
  const embedMode = useAppStore((s) => s.embedMode);
  const guidedStep = useAppStore((s) => s.guidedStep);
  const activeModel = useAppStore((s) => s.activeModel);
  const config = useAppStore((s) => s.config);
  const escalatorConfig = useAppStore((s) => s.escalatorConfig);
  const conveyorConfig = useAppStore((s) => s.conveyorConfig);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const simMode = useAppStore((s) => s.simMode);
  const mechMotion = useAppStore((s) => s.mechMotion);
  const pressedFloor = useAppStore((s) => s.pressedFloor);

  const setGuidedStep = useAppStore((s) => s.setGuidedStep);
  const setActiveModel = useAppStore((s) => s.setActiveModel);
  const applyPreset = useAppStore((s) => s.applyPreset);
  const patchConfig = useAppStore((s) => s.patchConfig);
  const patchEscalatorConfig = useAppStore((s) => s.patchEscalatorConfig);
  const patchConveyorConfig = useAppStore((s) => s.patchConveyorConfig);
  const toggleEscalatorRunning = useAppStore((s) => s.toggleEscalatorRunning);
  const toggleConveyorRunning = useAppStore((s) => s.toggleConveyorRunning);
  const setPressedFloor = useAppStore((s) => s.setPressedFloor);
  const setMechMotion = useAppStore((s) => s.setMechMotion);
  const setSimMode = useAppStore((s) => s.setSimMode);
  const setXrayMode = useAppStore((s) => s.setXrayMode);
  const focusPart = useAppStore((s) => s.focusPart);

  if (experienceMode !== 'guided' || showOverlay || presentationMode || embedMode) return null;

  const isEsc = productMode === 'escalator';
  const stepIndex = STEP_ORDER.indexOf(guidedStep);
  const stepLabels = isEsc
    ? [t('wizard.esc.step1'), t('wizard.esc.step2'), t('wizard.esc.step3'), t('wizard.esc.step4')]
    : [t('wizard.elevator.step1'), t('wizard.elevator.step2'), t('wizard.elevator.step3'), t('wizard.elevator.step4')];

  return (
    <aside className="wizard-panel" aria-label={t('wizard.eyebrow')}>
      <div className="panel-head">
        <div>
          <div className="panel-eyebrow">{t('wizard.eyebrow')}</div>
          <h2 className="panel-title">{stepLabels[stepIndex] ?? stepLabels[0]}</h2>
        </div>
        <div className="badge crimson">{isEsc ? getEscalatorModel(activeModel as any).family : activeModel}</div>
      </div>
      <div className="wizard-steps" role="tablist" aria-label={t('wizard.eyebrow')}>
        {stepLabels.map((label, i) => (
          <button
            key={STEP_ORDER[i]}
            type="button"
            role="tab"
            aria-selected={i === stepIndex}
            className={`wizard-step ${i === stepIndex ? 'is-active' : i < stepIndex ? 'is-done' : ''}`}
            onClick={() => setGuidedStep(STEP_ORDER[i])}
            title={label}
          >
            {i + 1}. {label}
          </button>
        ))}
      </div>

      <div className="wizard-body">
        {isEsc ? (
          <EscalatorSteps
            step={guidedStep}
            config={productCategory === 'conveyor' ? conveyorConfig : escalatorConfig}
            patch={productCategory === 'conveyor' ? patchConveyorConfig : patchEscalatorConfig}
            activeModel={activeModel}
            onModel={(id) => setActiveModel(id)}
            onToggleRun={() => {
              if (productCategory === 'conveyor') toggleConveyorRunning();
              else toggleEscalatorRunning();
            }}
            xrayMode={xrayMode}
            onXray={(v) => setXrayMode(v)}
            onFocus={focusPart}
            locale={locale}
            t={t}
          />
        ) : (
          <ElevatorSteps
            step={guidedStep}
            activeModel={activeModel}
            onModel={(id) => setActiveModel(id)}
            config={config}
            patchConfig={patchConfig}
            applyPreset={applyPreset}
            pressedFloor={pressedFloor}
            setPressedFloor={setPressedFloor}
            xrayMode={xrayMode}
            simMode={simMode}
            mechMotion={mechMotion}
            setMechMotion={setMechMotion}
            setSimMode={setSimMode}
            setXrayMode={setXrayMode}
            focusPart={focusPart}
            locale={locale}
            t={t}
          />
        )}
      </div>

      <div className="wizard-foot">
        <button
          type="button"
          className="btn-secondary"
          disabled={stepIndex <= 0}
          style={{ opacity: stepIndex <= 0 ? 0.4 : 1 }}
          onClick={() => setGuidedStep(STEP_ORDER[Math.max(0, stepIndex - 1)])}
        >
          ← {t('wizard.back')}
        </button>
        <span className="wizard-count">{t('wizard.stepOf', { n: stepIndex + 1 })}</span>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            if (stepIndex >= 3) {
              setXrayMode(true);
              focusPart(isEsc ? 'esc-truss' : 'xray');
            } else {
              setGuidedStep(STEP_ORDER[stepIndex + 1]);
            }
          }}
        >
          {stepIndex >= 3 ? t('wizard.finish') : `${t('wizard.next')} →`}
        </button>
      </div>
    </aside>
  );
}

type TFunc = ReturnType<typeof useT>;

function OptionButton({
  active,
  title,
  sub,
  dot,
  onClick,
}: {
  active: boolean;
  title: string;
  sub?: string;
  dot?: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className={`wiz-option ${active ? 'is-active' : ''}`} onClick={onClick} aria-pressed={active}>
      {dot ? <span className="wiz-dot">{dot}</span> : null}
      <span className="wiz-option-main">
        <span className="wiz-option-title">{title}</span>
        {sub ? <span className="wiz-option-sub">{sub}</span> : null}
      </span>
    </button>
  );
}

function ElevatorSteps({
  step,
  activeModel,
  onModel,
  config,
  patchConfig,
  applyPreset,
  pressedFloor,
  setPressedFloor,
  xrayMode,
  simMode,
  mechMotion,
  setMechMotion,
  setSimMode,
  setXrayMode,
  focusPart,
  locale,
  t,
}: {
  step: GuidedStepId;
  activeModel: string;
  onModel: (id: ModelId) => void;
  config: ReturnType<typeof useAppStore.getState>['config'];
  patchConfig: (p: Partial<ReturnType<typeof useAppStore.getState>['config']>) => void;
  applyPreset: (id: string) => void;
  pressedFloor: number;
  setPressedFloor: (n: number) => void;
  xrayMode: boolean;
  simMode: string;
  mechMotion: boolean;
  setMechMotion: (v: boolean) => void;
  setSimMode: (m: any) => void;
  setXrayMode: (v: boolean) => void;
  focusPart: (f: any) => void;
  locale: 'en' | 'id';
  t: TFunc;
}) {
  const cap = getCapacitySpec(config.modelId, config.capacityId);
  const machineChoices: Array<{ id: ModelId; dot: string }> = [
    { id: 'M300', dot: 'M3' },
    { id: 'M670', dot: 'M6' },
    { id: 'S810', dot: 'S8' },
    { id: 'HC-007', dot: 'HC' },
    { id: 'A100', dot: 'A1' },
  ];
  const curated = ['JC-002', 'JC-003B', 'JH-001', 'JR-001', 'JR-104', 'JC-102', 'VC-007', 'VC-008A'];
  const wallOptions = walls;
  const stdItems = useMemo(() => elevatorFunctions.standard.slice(0, 3).flatMap((g) => g.items), []);
  const stdTotal = useMemo(() => elevatorFunctions.standard.reduce((n, g) => n + g.items.length, 0), []);
  const optGroupCount = elevatorFunctions.optional.length;

  if (step === 'machine') {
    return (
      <>
        <p className="wizard-hint">{t('wizard.machineHint')}</p>
        <div className="option-list">
          {machineChoices.map(({ id, dot }) => {
            const model = getModelById(id);
            return (
              <OptionButton
                key={id}
                active={activeModel === id || (id === 'HC-007' && activeModel.startsWith('HC-'))}
                dot={dot}
                title={`${model.model} · ${locale === 'id' ? model.series_id : model.series_en}`}
                sub={locale === 'id' ? model.note_id : model.note_en}
                onClick={() => onModel(id)}
              />
            );
          })}
        </div>
        <div className="split">
          <div className="stat-card">
            <div className="stat-label">{t('dock.dim')}</div>
            <div className="stat-value mono">{cap ? `${cap.car_w_mm}×${cap.car_d_mm}×${cap.car_h_mm}` : '—'}</div>
            <div className="stat-sub">{t('common.mm')} · {cap?.load_kg ?? 0} kg</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">{t('wizard.standardWord')} / {t('wizard.optionalWord')}</div>
            <div className="stat-value">ARD · UCMP</div>
            <div className="stat-sub">EN 81-20/50 · EN 12015/16</div>
          </div>
        </div>
        <div className="note-box">{localized({ en: getModelById(config.modelId).note_en, id: getModelById(config.modelId).note_id }, locale)}</div>
      </>
    );
  }

  if (step === 'cabin') {
    return (
      <>
        <p className="wizard-hint">{t('wizard.cabinHint')}</p>
        <div className="chip-row">
          <button type="button" className="chip" onClick={() => focusPart('walls')}>{t('wizard.focusWalls')}</button>
          <button type="button" className="chip" onClick={() => focusPart('ceiling')}>{t('wizard.focusCeiling')}</button>
          <button type="button" className="chip" onClick={() => focusPart('floor')}>{t('wizard.focusFloor')}</button>
        </div>
        <div className="option-list">
          {curated.map((id) => {
            const p = getPresetById(id);
            if (!p) return null;
            return (
              <button
                key={id}
                type="button"
                className={`wiz-option ${config.presetId === id ? 'is-active' : ''}`}
                onClick={() => applyPreset(id)}
              >
                <span className="wiz-dot">{p.series.slice(0, 2)}</span>
                <span className="wiz-option-main">
                  <span className="wiz-option-title">{locale === 'id' ? p.name_id : p.name_en}</span>
                  <span className="wiz-option-sub">{locale === 'id' ? p.tag_id : p.tag_en}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="field-row">
          <label className="field">
            <span className="field-label">{t('dock.wallFinish')}</span>
            <select className="select" value={config.sideWall} onChange={(e) => patchConfig({ sideWall: e.target.value })}>
              {wallOptions.map((w) => (
                <option key={w.code} value={w.code}>{w.code} · {pickLabel(w, locale)}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t('dock.rearWall')}</span>
            <select className="select" value={config.rearWall} onChange={(e) => patchConfig({ rearWall: e.target.value })}>
              {wallOptions.map((w) => (
                <option key={w.code} value={w.code}>{w.code} · {pickLabel(w, locale)}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t('dock.ceilingFinish')}</span>
            <select className="select" value={config.ceiling} onChange={(e) => patchConfig({ ceiling: e.target.value })}>
              {ceilings.map((c) => (
                <option key={c.code} value={c.code}>{c.code} · {pickLabel(c, locale)}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t('dock.floorFinish')}</span>
            <select className="select" value={config.floor} onChange={(e) => patchConfig({ floor: e.target.value })}>
              {floors.map((f) => (
                <option key={f.code} value={f.code}>{f.code} · {pickLabel(f, locale)}</option>
              ))}
            </select>
          </label>
        </div>
      </>
    );
  }

  if (step === 'touch') {
    return (
      <>
        <p className="wizard-hint">{t('wizard.touchHint')}</p>
        <div className="chip-row">
          <button type="button" className="chip" onClick={() => focusPart('cop')}>{t('wizard.focusCop')}</button>
          <button type="button" className="chip" onClick={() => focusPart('buttons')}>{t('wizard.focusButtons')}</button>
          <button type="button" className="chip" onClick={() => focusPart('handrail')}>{t('wizard.focusHandrail')}</button>
        </div>
        <div className="wiz-display">
          <div>
            <div className="wiz-display-meta">{t('wizard.liveDisplay')} · {config.cop}</div>
            <strong>{pressedFloor}</strong>
          </div>
          <div className="wiz-display-meta" style={{ alignItems: 'flex-end' }}>
            <span>{t('wizard.selectedFloor')}</span>
            <span className="wiz-display-arrow">▲</span>
          </div>
        </div>
        <div className="field-row">
          <label className="field">
            <span className="field-label">{t('wizard.copSelect')}</span>
            <select className="select" value={config.cop} onChange={(e) => patchConfig({ cop: e.target.value as any })}>
              {cops.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t('wizard.displaySelect')}</span>
            <select className="select" value={config.display} onChange={(e) => patchConfig({ display: e.target.value as any })}>
              {displays.map((d) => <option key={d.code} value={d.code}>{pickLabel(d, locale)}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t('wizard.buttonSelect')}</span>
            <select className="select" value={config.button} onChange={(e) => patchConfig({ button: e.target.value as any })}>
              {buttonFinishes.map((b) => <option key={b.code} value={b.code}>{b.code}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t('dock.handrail')}</span>
            <select className="select" value={config.handrail} onChange={(e) => patchConfig({ handrail: e.target.value })}>
              {handrails.map((h) => <option key={h.code} value={h.code}>{h.code} · {pickLabel(h, locale)}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t('wizard.handrailPlacement')}</span>
            <select className="select" value={config.handrailPlacement} onChange={(e) => patchConfig({ handrailPlacement: e.target.value as any })}>
              {['none', 'rear', 'sides', 'three-sides'].map((p) => (
                <option key={p} value={p}>{t(`wizard.placement.${p}`)}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t('wizard.auxCop')}</span>
            <button
              type="button"
              className={`chip ${config.auxiliaryDisabilityCop ? 'is-active' : ''}`}
              onClick={() => patchConfig({ auxiliaryDisabilityCop: !config.auxiliaryDisabilityCop })}
              style={{ height: 31, justifyContent: 'center' }}
            >
              {config.auxiliaryDisabilityCop ? t('common.on') : t('common.off')}
            </button>
          </label>
        </div>
        <div>
          <span className="field-label">{t('wizard.pressFloor')}</span>
          <div className="floor-grid">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                className={`floor-btn ${pressedFloor === n ? 'is-active' : ''}`}
                onClick={() => {
                  setPressedFloor(n);
                  focusPart('buttons');
                }}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </>
    );
  }

  // tech step
  return (
    <>
      <p className="wizard-hint">{t('wizard.techHint')}</p>
      <div className="option-list">
        <OptionButton
          active={mechMotion}
          dot="⚙"
          title={mechMotion ? t('wizard.stopMechanism') : t('wizard.runMechanism')}
          sub={t('wizard.mechSub')}
          onClick={() => {
            setMechMotion(!mechMotion);
            focusPart('xray');
          }}
        />
        <OptionButton
          active={simMode === 'ard'}
          dot="↯"
          title={t('wizard.runArd')}
          sub={t('wizard.ardSub')}
          onClick={() => {
            setSimMode('ard');
            setXrayMode(true);
            focusPart('xray');
          }}
        />
        <OptionButton
          active={simMode === 'seismic'}
          dot="≈"
          title={t('wizard.runSeismic')}
          sub={t('wizard.seismicSub')}
          onClick={() => {
            setSimMode('seismic');
            setXrayMode(true);
            focusPart('xray');
          }}
        />
        <OptionButton
          active={xrayMode}
          dot="◇"
          title={t('wizard.xray')}
          sub={t('wizard.xraySub')}
          onClick={() => {
            setXrayMode(!xrayMode);
            focusPart('xray');
          }}
        />
      </div>
      {(simMode !== 'idle' || mechMotion) ? (
        <div className="note-box">
          {simMode === 'ard' ? t('wizard.ardActive') : simMode === 'seismic' ? t('wizard.seismicActive') : t('wizard.live')}
        </div>
      ) : null}
      <div className="badge-row">
        <span className="badge crimson">{t('wizard.standardCountN', { n: stdTotal })}</span>
        <span className="badge">{t('wizard.optionalFeatures')}: {optGroupCount}</span>
      </div>
      <div className="feature-list">
        {stdItems.slice(0, 9).map((item, i) => (
          <div className="feature-row" key={i}><span>{translateFunctionName(item, locale)}</span><span className="feature-code">●</span></div>
        ))}
      </div>
    </>
  );
}

function EscalatorSteps({
  step,
  config,
  patch,
  activeModel,
  onModel,
  onToggleRun,
  xrayMode,
  onXray,
  onFocus,
  locale,
  t,
}: {
  step: GuidedStepId;
  config: EscalatorConfig;
  patch: (p: Partial<EscalatorConfig>) => void;
  activeModel: string;
  onModel: (id: any) => void;
  onToggleRun: () => void;
  xrayMode: boolean;
  onXray: (v: boolean) => void;
  onFocus: (f: any) => void;
  locale: 'en' | 'id';
  t: TFunc;
}) {
  const layout = useMemo(() => computeEscalatorLayout(config), [config]);
  const reactions = useMemo(() => computeReactionForces(config), [config]);
  const model = layout.model;

  if (step === 'machine') {
    const groups: Array<{ key: string; ids: string[] }> = [
      { key: 'commercial', ids: ['FES-302', 'FES-352', 'FES-303'] },
      { key: 'public', ids: ['FEH302', 'FEH303', 'FEH352'] },
      { key: 'highRise', ids: ['FEH20'] },
      { key: 'conveyor', ids: ['FET10', 'FET12', 'FEF10', 'FEF12', 'FEB-302'] },
      { key: 'movingWalk', ids: ['FEW'] },
    ];
    return (
      <>
        <p className="wizard-hint">{t('wizard.esc.machineHint')}</p>
        {groups.map((g) => (
          <div key={g.key}>
            <span className="field-label">{t(`wizard.${g.key}`)}</span>
            <div className="option-list">
              {g.ids.map((id) => {
                const m = escalatorModels.find((x) => x.id === id);
                if (!m) return null;
                const isConv = m.category === 'conveyor';
                return (
                  <OptionButton
                    key={id}
                    active={activeModel === id}
                    dot={m.family.slice(0, 3)}
                    title={`${m.id} · ${m.angle_deg}°${m.id === 'FEW' ? ' · 0–6°' : ''}`}
                    sub={`${isConv ? (m.family === 'FEB' ? t('wizard.trolley') : t('wizard.conveyor')) : t('wizard.public')} · ${m.speed_ms} m/s · ${m.id === 'FEW' ? '20–120 m' : `${m.rise_min_m}–${m.rise_max_m} m`}`}
                    onClick={() => onModel(m.id)}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </>
    );
  }

  if (step === 'cabin') {
    const isFEW = model.id === 'FEW';
    const riseMin = isFEW ? 20000 : Math.round(model.rise_min_m * 1000);
    const riseMax = isFEW ? 30000 : Math.round(model.rise_max_m * 1000);
    const step = isFEW ? 500 : model.rise_max_m > 10 ? 100 : 50;
    const widths = model.step_widths_mm;
    return (
      <>
        <p className="wizard-hint">{t('wizard.esc.sizeHint')}</p>
        <div className="range-wrap">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span className="field-label">{isFEW ? t('wizard.length') : t('wizard.rise')}</span>
            <strong style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
              {isFEW ? `${formatM(config.riseMm)} m` : `${formatM(config.riseMm)} m`}
            </strong>
          </div>
          <input
            className="range"
            type="range"
            min={riseMin}
            max={riseMax}
            step={step}
            value={Math.min(riseMax, Math.max(riseMin, config.riseMm))}
            onChange={(e) => patch({ riseMm: Number(e.target.value) })}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between' }} className="stat-sub">
            <span>{formatM(riseMin)} m</span>
            <span>{formatM(riseMax)} m</span>
          </div>
        </div>
        <div>
          <span className="field-label">{isFEW ? t('wizard.palletWidth') : t('wizard.stepWidth')}</span>
          <div className="chip-row">
            {widths.map((w) => (
              <button
                key={w}
                type="button"
                className={`chip ${config.stepWidthMm === w ? 'is-active' : ''}`}
                onClick={() => patch({ stepWidthMm: w })}
              >
                {w} mm
              </button>
            ))}
          </div>
        </div>
        <div className="split">
          <div className="stat-card">
            <div className="stat-label">{isFEW ? t('wizard.length') : t('wizard.rise')}</div>
            <div className="stat-value mono">{layout.lengthM.toFixed(2)} m</div>
            <div className="stat-sub">{isFEW ? t('wizard.walkLength') : `L = AA + H×${model.cc_factor} + BB`}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">{t('wizard.steps')}</div>
            <div className="stat-value mono">{layout.stepCount}</div>
            <div className="stat-sub">{model.angle_deg > 0 ? `${model.angle_deg}° · 400 mm pitch` : t('wizard.palletPitch')}</div>
          </div>
        </div>
        <div>
          <span className="field-label">{t('wizard.reactions')} · kN</span>
          <div className="split">
            <div className="stat-card">
              <div className="stat-label">R1</div>
              <div className="stat-value mono">{reactions.R1.toFixed(1)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">R2</div>
              <div className="stat-value mono">{reactions.R2.toFixed(1)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">R3</div>
              <div className="stat-value mono">{reactions.R3.toFixed(1)}</div>
            </div>
            {reactions.R4 != null ? (
              <div className="stat-card">
                <div className="stat-label">R4</div>
                <div className="stat-value mono">{reactions.R4.toFixed(1)}</div>
              </div>
            ) : null}
          </div>
          <div className="note-box" style={{ marginTop: 6 }}>{translateReactionNote(reactions.note, locale)}</div>
        </div>
        {isFEW ? <div className="note-box">{t('wizard.fewNote')}</div> : null}
      </>
    );
  }

  if (step === 'touch') {
    return (
      <>
        <p className="wizard-hint">{t('wizard.esc.styleHint')}</p>
        <div className="chip-row">
          <button type="button" className="chip" onClick={() => onFocus('esc-comb')}>{t('wizard.focusNewel')}</button>
          <button type="button" className="chip" onClick={() => onFocus('esc-hero')}>{t('wizard.focusHero')}</button>
        </div>
        <div>
          <span className="field-label">{t('wizard.balustrade')}</span>
          <div className="option-list">
            <OptionButton
              active={config.balustrade === 'slim-glass'}
              dot="◌"
              title={t('wizard.balustrade.glass')}
              sub={t('wizard.balustradeGlassSub')}
              onClick={() => patch({ balustrade: 'slim-glass' })}
            />
            <OptionButton
              active={config.balustrade === 'inclined-ss'}
              dot="▰"
              title={t('wizard.balustrade.ss')}
              sub={t('wizard.balustradeSsSub')}
              onClick={() => patch({ balustrade: 'inclined-ss' })}
            />
          </div>
        </div>
        <div>
          <span className="field-label">{t('wizard.handrailColor')}</span>
          <div className="swatch-row">
            {handrailColors.map((c) => (
              <button
                key={c.name}
                type="button"
                className={`swatch-btn ${config.handrailColor === c.name ? 'is-active' : ''}`}
                title={locale === 'id' ? c.label_id : c.name}
                onClick={() => patch({ handrailColor: c.name as any })}
              >
                <span style={{ background: c.swatch }} />
              </button>
            ))}
          </div>
          <div className="stat-sub" style={{ marginTop: 4 }}>{locale === 'id' ? handrailColors.find((c) => c.name === config.handrailColor)?.label_id : config.handrailColor}</div>
        </div>
        <div className="split">
          <button
            type="button"
            className={`chip ${config.skirtLed ? 'is-active' : ''}`}
            onClick={() => patch({ skirtLed: !config.skirtLed })}
            style={{ justifyContent: 'center', padding: '8px 10px' }}
          >
            {t('wizard.skirtLed')}: {config.skirtLed ? t('common.on') : t('common.off')}
          </button>
          <button
            type="button"
            className={`chip ${config.combLed ? 'is-active' : ''}`}
            onClick={() => patch({ combLed: !config.combLed })}
            style={{ justifyContent: 'center', padding: '8px 10px' }}
          >
            {t('wizard.combLed')}: {config.combLed ? t('common.on') : t('common.off')}
          </button>
        </div>
        <div className="split">
          <div className="stat-card">
            <div className="stat-label">{t('wizard.speed')}</div>
            <div className="stat-value mono">{model.speed_ms} m/s</div>
            <div className="stat-sub">{model.speed_options_ms.join(' / ')} m/s</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">{t('wizard.inclination')}</div>
            <div className="stat-value mono">{model.angle_deg}°</div>
            <div className="stat-sub">{model.standard_ref}</div>
          </div>
        </div>
      </>
    );
  }

  // tech step
  const col =
    model.id === 'FES-302' || model.id === 'FES-352' || model.id === 'FES-303' || model.id === 'FEB-302'
      ? 'FES'
      : model.id === 'FEH20'
        ? 'FEH20'
        : model.id.startsWith('FEH')
          ? 'FEH'
          : model.id === 'FEW'
            ? 'FEW'
            : 'FET_FEF';
  const rows = escalatorFeatures.filter((f) => (f as any)[col] !== 'X').slice(0, 10);
  const stdCount = escalatorFeatures.filter((f) => (f as any)[col] === '●').length;
  const optCount = escalatorFeatures.filter((f) => (f as any)[col] === '○').length;
  return (
    <>
      <p className="wizard-hint">{t('wizard.esc.techHint')}</p>
      <div className="option-list">
        <OptionButton
          active={config.running}
          dot={config.running ? '■' : '▶'}
          title={config.running ? t('wizard.pause') : t('wizard.play')}
          sub={t('wizard.escRunSub')}
          onClick={onToggleRun}
        />
        <OptionButton
          active={xrayMode}
          dot="◇"
          title={t('wizard.xray')}
          sub={t('wizard.escXraySub')}
          onClick={() => {
            onXray(!xrayMode);
            onFocus('esc-truss');
          }}
        />
      </div>
      <div className="chip-row">
        <button type="button" className="chip" onClick={() => onFocus('esc-truss')}>{t('wizard.focusTruss')}</button>
        <button type="button" className="chip" onClick={() => onFocus('esc-comb')}>{t('wizard.focusNewel')}</button>
      </div>
      <div className="badge-row">
        <span className="badge crimson">{stdCount} {t('wizard.standardWord')}</span>
        <span className="badge">{optCount} {t('wizard.optionalWord')}</span>
        <span className="badge">{model.standard_ref}</span>
      </div>
      {model.id === 'FEB-302' ? <div className="note-box">{t('wizard.febNote')}</div> : null}
      <div className="feature-list">
        {rows.map((f) => {
          const sym = (f as any)[col];
          return (
            <div className="feature-row" key={f.no}>
              <span>{locale === 'id' ? f.name_id : f.name_en}</span>
              <span className={`feature-code ${sym === '●' ? 'matrix-yes' : sym === '○' ? 'matrix-opt' : 'matrix-no'}`}>{sym}</span>
            </div>
          );
        })}
      </div>
      <div className="note-box">{t('wizard.catalogNote')}</div>
    </>
  );
}
