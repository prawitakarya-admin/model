import { useState } from 'react';
import {
  buttons,
  cabinPresets,
  ceilings,
  conveyorModels,
  cops,
  displays,
  doors,
  elevatorFunctions,
  elevatorModels,
  escalatorFeatures,
  escalatorModels,
  fobs,
  floors,
  getCapacitySpec,
  getEscalatorModel,
  handrailColors,
  handrails,
  walls,
} from '../data/catalog';
import { pickLabel, translateFunctionName, translateReactionNote, useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type { EscalatorConfig, ModelId } from '../types/sjec';
import { computeEscalatorLayout, computeReactionForces } from '../scene/escalator/escalatorMath';

export function ConfigDock() {
  const t = useT();
  const locale = useAppStore((s) => s.locale);
  const experienceMode = useAppStore((s) => s.experienceMode);
  const presentationMode = useAppStore((s) => s.presentationMode);
  const productMode = useAppStore((s) => s.productMode);
  const productCategory = useAppStore((s) => s.productCategory);
  const activeModel = useAppStore((s) => s.activeModel);
  const config = useAppStore((s) => s.config);
  const escalatorConfig = useAppStore((s) => s.escalatorConfig);
  const conveyorConfig = useAppStore((s) => s.conveyorConfig);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const [open, setOpen] = useState(true);

  const setActiveModel = useAppStore((s) => s.setActiveModel);
  const setCapacity = useAppStore((s) => s.setCapacity);
  const patchConfig = useAppStore((s) => s.patchConfig);
  const applyPreset = useAppStore((s) => s.applyPreset);
  const patchEscalatorConfig = useAppStore((s) => s.patchEscalatorConfig);
  const patchConveyorConfig = useAppStore((s) => s.patchConveyorConfig);
  const setProductCategory = useAppStore((s) => s.setProductCategory);
  const setXrayMode = useAppStore((s) => s.setXrayMode);
  const toggleEscalatorRunning = useAppStore((s) => s.toggleEscalatorRunning);
  const toggleConveyorRunning = useAppStore((s) => s.toggleConveyorRunning);

  if (experienceMode !== 'engineer' || presentationMode) return null;

  if (!open) {
    return (
      <button type="button" className="dock-reopen" onClick={() => setOpen(true)}>
        ⚙ {t('dock.expand')}
      </button>
    );
  }

  const model = elevatorModels.find((m) => m.id === config.modelId) ?? elevatorModels[0];
  const escConfig = productCategory === 'conveyor' ? conveyorConfig : escalatorConfig;
  const escLayout = computeEscalatorLayout(escConfig);
  const reactions = computeReactionForces(escConfig);
  const escModel = getEscalatorModel(escLayout.model.id);
  const patchEsc = productCategory === 'conveyor' ? patchConveyorConfig : patchEscalatorConfig;

  const stdCount = elevatorFunctions.standard.reduce((n, g) => n + g.items.length, 0);

  return (
    <aside className="dock-panel" aria-label={t('dock.title')}>
      <div className="panel-head">
        <div>
          <div className="panel-eyebrow">{t('dock.eyebrow')}</div>
          <h2 className="panel-title">{t('dock.title')}</h2>
        </div>
        <button type="button" className="panel-close" onClick={() => setOpen(false)} title={t('dock.collapse')} aria-label={t('dock.collapse')}>
          ×
        </button>
      </div>
      <div className="dock-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={productMode === 'elevator'}
          className={`dock-tab ${productMode === 'elevator' ? 'is-active' : ''}`}
          onClick={() => {
            if (productMode !== 'elevator') setProductCategory('elevator');
          }}
        >
          {t('dock.tabElevator')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={productMode === 'escalator'}
          className={`dock-tab ${productMode === 'escalator' ? 'is-active' : ''}`}
          onClick={() => {
            if (productMode !== 'escalator') setProductCategory('escalator');
          }}
        >
          {t('dock.tabEscalator')}
        </button>
      </div>

      <div className="dock-body">
        {productMode === 'elevator' ? (
          <>
            <div className="dock-section">
              <div className="dock-section-title">
                <strong>{t('dock.model')}</strong>
                <span>{t('dock.modelCount', { n: elevatorModels.length })}</span>
              </div>
              <div className="dock-grid">
                <label className="field">
                  <span className="field-label">{t('dock.model')}</span>
                  <select
                    className="select"
                    value={config.modelId}
                    onChange={(e) => setActiveModel(e.target.value as ModelId)}
                  >
                    {elevatorModels.map((m) => (
                      <option key={m.id} value={m.id}>{m.id} · {t(`cat.${m.category}`)}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('dock.capacity')}</span>
                  <select className="select" value={config.capacityId} onChange={(e) => setCapacity(e.target.value)}>
                    {model.capacities.map((c) => (
                      <option key={c.id} value={c.id}>{c.load_kg} kg · {c.persons} {t('common.persons')}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('dock.speed')}</span>
                  <select className="select" value={config.speedMs} onChange={(e) => patchConfig({ speedMs: Number(e.target.value) })}>
                    {model.speed_options_ms.map((s) => <option key={s} value={s}>{s} m/s</option>)}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('dock.preset')}</span>
                  <select
                    className="select"
                    value={config.presetId ?? ''}
                    onChange={(e) => {
                      if (e.target.value) applyPreset(e.target.value);
                    }}
                  >
                    <option value="">{t('common.custom')}</option>
                    {cabinPresets.map((p) => (
                      <option key={p.id} value={p.id}>{p.id} · {locale === 'id' ? p.name_id : p.name_en}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="dock-stat-list">
                <div className="dock-stat-line"><span>{t('dock.dim')}</span><span>{getCapacitySpec(config.modelId, config.capacityId)?.car_layout}</span></div>
                <div className="dock-stat-line"><span>{t('dock.series')}</span><span>{locale === 'id' ? model.series_id : model.series_en}</span></div>
                <div className="dock-stat-line"><span>{t('dock.ardDrive')}</span><span>{model.standard_ard ? 'ARD ●' : 'ARD ○'} · PM Gearless</span></div>
              </div>
            </div>

            <div className="dock-section">
              <div className="dock-section-title">
                <strong>{t('dock.cabinBlocks')}</strong>
                <span>{t('dock.presetsCount', { n: cabinPresets.length })}</span>
              </div>
              <div className="dock-preset-grid" style={{ maxHeight: 152, overflowY: 'auto' }}>
                {cabinPresets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`dock-preset ${config.presetId === p.id ? 'is-active' : ''}`}
                    onClick={() => applyPreset(p.id)}
                    title={locale === 'id' ? p.name_id : p.name_en}
                  >
                    <b>{p.id}</b>
                    <span>{locale === 'id' ? p.name_id : p.name_en}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="dock-section">
              <div className="dock-section-title"><strong>{t('dock.elevCabin')}</strong><span>{t('dock.finishCounts', { walls: walls.length, ceilings: ceilings.length, floors: floors.length })}</span></div>
              <div className="dock-grid">
                <label className="field">
                  <span className="field-label">{t('dock.wallFinish')}</span>
                  <select className="select" value={config.sideWall} onChange={(e) => patchConfig({ sideWall: e.target.value })}>
                    {walls.map((w) => <option key={w.code} value={w.code}>{w.code} · {pickLabel(w, locale)}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('dock.rearWall')}</span>
                  <select className="select" value={config.rearWall} onChange={(e) => patchConfig({ rearWall: e.target.value })}>
                    {walls.map((w) => <option key={w.code} value={w.code}>{w.code} · {pickLabel(w, locale)}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('dock.ceilingFinish')}</span>
                  <select className="select" value={config.ceiling} onChange={(e) => patchConfig({ ceiling: e.target.value })}>
                    {ceilings.map((c) => <option key={c.code} value={c.code}>{c.code} · {pickLabel(c, locale)}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('dock.floorFinish')}</span>
                  <select className="select" value={config.floor} onChange={(e) => patchConfig({ floor: e.target.value })}>
                    {floors.map((f) => <option key={f.code} value={f.code}>{f.code} · {pickLabel(f, locale)}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('dock.handrail')}</span>
                  <select className="select" value={config.handrail} onChange={(e) => patchConfig({ handrail: e.target.value })}>
                    {handrails.map((h) => <option key={h.code} value={h.code}>{h.code} · {pickLabel(h, locale)}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('dock.handrailPlacement')}</span>
                  <select className="select" value={config.handrailPlacement} onChange={(e) => patchConfig({ handrailPlacement: e.target.value as any })}>
                    {['none', 'rear', 'sides', 'three-sides'].map((p) => <option key={p} value={p}>{t(`wizard.placement.${p}`)}</option>)}
                  </select>
                </label>
              </div>
            </div>

            <div className="dock-section">
              <div className="dock-section-title"><strong>{t('dock.cop')} / {t('dock.fob')}</strong><span>{cops.length} COP · {fobs.length} FOB</span></div>
              <div className="dock-grid">
                <label className="field">
                  <span className="field-label">{t('dock.cop')}</span>
                  <select className="select" value={config.cop} onChange={(e) => patchConfig({ cop: e.target.value as any })}>
                    {cops.map((c) => <option key={c.code} value={c.code}>{c.code} · {t(`dock.copPlacement.${c.placement}`)}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('dock.display')}</span>
                  <select className="select" value={config.display} onChange={(e) => patchConfig({ display: e.target.value as any })}>
                    {displays.map((d) => <option key={d.code} value={d.code}>{d.code}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('dock.button')}</span>
                  <select className="select" value={config.button} onChange={(e) => patchConfig({ button: e.target.value as any })}>
                    {buttons.map((b) => <option key={b.code} value={b.code}>{b.code}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('dock.doorType')}</span>
                  <select className="select" value={config.doorType} onChange={(e) => patchConfig({ doorType: e.target.value as any })}>
                    {doors.map((d) => <option key={d.code} value={d.code}>{d.code}</option>)}
                  </select>
                </label>
              </div>
              <div className="chip-row">
                <button
                  type="button"
                  className={`chip ${config.auxiliaryDisabilityCop ? 'is-active' : ''}`}
                  onClick={() => patchConfig({ auxiliaryDisabilityCop: !config.auxiliaryDisabilityCop })}
                >
                  CD-400 · {config.auxiliaryDisabilityCop ? t('common.on') : t('common.off')}
                </button>
              </div>
              <div className="dock-stat-list">
                <div className="dock-stat-line"><span>{t('dock.fob')}</span><span>{fobs.map((f) => f.code).join(' · ')}</span></div>
              </div>
            </div>

            <div className="dock-section">
              <div className="dock-section-title">
                <strong>{t('dock.functionsN', { n: stdCount })}</strong>
                <span>{t('dock.stdCount', { n: stdCount })}</span>
              </div>
              <div className="note-box">{t('dock.functionsSummary', { std: stdCount, grp: elevatorFunctions.optional.length })}</div>
              <div className="feature-list">
                {elevatorFunctions.standard.map((g) => (
                  <details key={g.group} style={{ borderBottom: '1px dashed var(--line)', paddingBottom: 4 }}>
                    <summary style={{ cursor: 'pointer', fontSize: 9.5, fontWeight: 650, padding: '3px 0' }}>
                      {translateFunctionName(g.group, locale)} · {g.items.length}
                    </summary>
                    {g.items.map((item) => (
                      <div key={item} className="feature-row"><span>{translateFunctionName(item, locale)}</span><span className="feature-code">●</span></div>
                    ))}
                  </details>
                ))}
                {elevatorFunctions.optional.map((g) => (
                  <details key={g.group} style={{ borderBottom: '1px dashed var(--line)', paddingBottom: 4 }}>
                    <summary style={{ cursor: 'pointer', fontSize: 9.5, fontWeight: 600, padding: '3px 0', color: 'var(--muted)' }}>
                      {translateFunctionName(g.group, locale)} · {g.items.length} {t('dock.optSuffix')}
                    </summary>
                    {g.items.map((item) => (
                      <div key={item} className="feature-row"><span>{translateFunctionName(item, locale)}</span><span className="feature-code" style={{ color: 'var(--warn)' }}>○</span></div>
                    ))}
                  </details>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="dock-section">
              <div className="dock-section-title">
                <strong>{t('dock.escModels')}</strong>
                <span>{t('dock.skuCount', { n: escalatorModels.length })}</span>
              </div>
              <div className="field">
                <span className="field-label">{t('dock.model')}</span>
                <select
                  className="select"
                  value={escConfig.modelId}
                  onChange={(e) => setActiveModel(e.target.value as any)}
                >
                  {escalatorModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id} · {m.family} · {m.id === 'FEW' ? '0–6°' : `${m.angle_deg}°`}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dock-preset-grid">
                {escalatorModels.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`dock-preset ${escConfig.modelId === m.id ? 'is-active' : ''}`}
                    onClick={() => setActiveModel(m.id)}
                  >
                    <b>{m.id}</b>
                    <span>{m.family} · {t(`cat.${m.category}`)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="dock-section">
              <div className="dock-section-title"><strong>{t('dock.geometry')}</strong><span>{escModel.standard_ref}</span></div>
              <div className="dock-grid">
                <label className="field">
                  <span className="field-label">{escModel.id === 'FEW' ? t('wizard.length') : t('wizard.rise')} (mm)</span>
                  <input
                    className="text-input"
                    type="number"
                    min={escModel.id === 'FEW' ? 20000 : escModel.rise_min_m * 1000}
                    max={escModel.id === 'FEW' ? 30000 : escModel.rise_max_m * 1000}
                    step={escModel.id === 'FEW' ? 500 : 50}
                    value={escConfig.riseMm}
                    onChange={(e) => patchEsc({ riseMm: Number(e.target.value) || 0 })}
                  />
                </label>
                <label className="field">
                  <span className="field-label">{escModel.id === 'FEW' ? t('wizard.palletWidth') : t('wizard.stepWidth')}</span>
                  <select className="select" value={escConfig.stepWidthMm} onChange={(e) => patchEsc({ stepWidthMm: Number(e.target.value) as any })}>
                    {escModel.step_widths_mm.map((w) => <option key={w} value={w}>{w} mm</option>)}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('wizard.balustrade')}</span>
                  <select className="select" value={escConfig.balustrade} onChange={(e) => patchEsc({ balustrade: e.target.value as any })}>
                    <option value="slim-glass">{t('wizard.balustrade.glass')}</option>
                    <option value="inclined-ss">{t('wizard.balustrade.ss')}</option>
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('wizard.handrailColor')}</span>
                  <select className="select" value={escConfig.handrailColor} onChange={(e) => patchEsc({ handrailColor: e.target.value as any })}>
                    {handrailColors.map((c) => <option key={c.name} value={c.name}>{locale === 'id' ? c.label_id : c.name}</option>)}
                  </select>
                </label>
              </div>
              <div className="swatch-row">
                {handrailColors.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    className={`swatch-btn ${escConfig.handrailColor === c.name ? 'is-active' : ''}`}
                    onClick={() => patchEsc({ handrailColor: c.name as any })}
                    title={c.name}
                  >
                    <span style={{ background: c.swatch }} />
                  </button>
                ))}
              </div>
              <div className="chip-row">
                <button type="button" className={`chip ${escConfig.skirtLed ? 'is-active' : ''}`} onClick={() => patchEsc({ skirtLed: !escConfig.skirtLed })}>
                  {t('wizard.skirtLed')}: {escConfig.skirtLed ? t('common.on') : t('common.off')}
                </button>
                <button type="button" className={`chip ${escConfig.combLed ? 'is-active' : ''}`} onClick={() => patchEsc({ combLed: !escConfig.combLed })}>
                  {t('wizard.combLed')}: {escConfig.combLed ? t('common.on') : t('common.off')}
                </button>
                <button
                  type="button"
                  className={`chip ${escConfig.running ? 'is-active' : ''}`}
                  onClick={() => (productCategory === 'conveyor' ? toggleConveyorRunning() : toggleEscalatorRunning())}
                >
                  {escConfig.running ? t('controls.pause') : t('controls.play')}
                </button>
                <button type="button" className={`chip ${xrayMode ? 'is-active' : ''}`} onClick={() => setXrayMode(!xrayMode)}>
                  {t('controls.xray')}
                </button>
              </div>
              <div className="dock-stat-list">
                <div className="dock-stat-line"><span>{t('wizard.inclination')}</span><span>{escModel.id === 'FEW' ? '0–6°' : `${escModel.angle_deg}°`}</span></div>
                <div className="dock-stat-line"><span>{t('wizard.speed')}</span><span>{escModel.speed_ms} m/s</span></div>
                <div className="dock-stat-line"><span>{t('wizard.length')} L</span><span>{escLayout.lengthM.toFixed(3)} m</span></div>
                <div className="dock-stat-line"><span>{t('wizard.steps')}</span><span>{escLayout.stepCount} × 400 mm</span></div>
                <div className="dock-stat-line"><span>{t('dock.widthOuter')}</span><span>{escLayout.widthM.toFixed(2)} / {escLayout.outerWidthM.toFixed(3)} m</span></div>
                <div className="dock-stat-line"><span>R1 / R2 / R3</span><span>{reactions.R1.toFixed(1)} / {reactions.R2.toFixed(1)} / {reactions.R3.toFixed(1)} kN{reactions.R4 != null ? ` · R4 ${reactions.R4.toFixed(1)}` : ''}</span></div>
              </div>
              <div className="note-box">{translateReactionNote(reactions.note, locale)}</div>
              {escModel.id === 'FEW' ? <div className="note-box">{t('wizard.fewNote')}</div> : null}
            </div>

            <div className="dock-section">
              <div className="dock-section-title">
                <strong>{t('dock.featuresTitle')}</strong>
                <span>{escalatorFeatures.length}</span>
              </div>
              <div className="note-box">{t('dock.legend')}</div>
              {escModel.id === 'FEB-302' ? <div className="note-box">{t('dock.outsideMatrix')}</div> : null}
              <div className="matrix-scroll">
                <table className="matrix-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th style={{ textAlign: 'left' }}>{t('dock.matrixFunction')}</th>
                      <th>FES</th>
                      <th>FEH</th>
                      <th>FEH20</th>
                      <th>FET/FEF</th>
                      <th>FEW</th>
                    </tr>
                  </thead>
                  <tbody>
                    {escalatorFeatures.map((f) => (
                      <tr key={f.no}>
                        <td>{f.no}</td>
                        <td>{locale === 'id' ? f.name_id : f.name_en}</td>
                        {(['FES', 'FEH', 'FEH20', 'FET_FEF', 'FEW'] as const).map((col) => {
                          const sym = f[col];
                          return (
                            <td key={col} className={sym === '●' ? 'matrix-yes' : sym === '○' ? 'matrix-opt' : 'matrix-no'}>
                              {sym}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
