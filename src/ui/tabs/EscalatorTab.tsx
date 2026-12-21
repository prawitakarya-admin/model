import type { JSX } from 'react';
import { Pause, Play } from 'lucide-react';
import {
  ESCALATOR_STEP_WIDTHS,
  computeEscalatorLengthMm,
  getEscalatorModel,
  outerWidthForStepWidth,
} from '../../data/catalog';
import type { TranslationKey, TFunction } from '../../i18n/translations';
import { useT } from '../../i18n/translations';
import { useAppStore } from '../../store/useAppStore';
import type {
  BalustradeType,
  EscalatorModelId,
} from '../../types/sjec';

const MODELS: { id: EscalatorModelId; key: string }[] = [
  { id: 'FES-302', key: 'esc.model.fes302' },
  { id: 'FES-352', key: 'esc.model.fes352' },
  { id: 'FEH302', key: 'esc.model.feh302' },
];

const BALUSTRADES: { id: BalustradeType; key: string }[] = [
  { id: 'slim-glass', key: 'esc.balustrade.slimGlass' },
  { id: 'inclined-ss', key: 'esc.balustrade.inclinedSs' },
];

const fmtMm = (mm: number): string => new Intl.NumberFormat('en-US').format(mm);

function SectionHeading({
  n,
  label,
  aside,
}: {
  n: string;
  label: string;
  aside?: string;
}): JSX.Element {
  return (
    <div className="flex min-w-0 items-baseline gap-2">
      <span className="flex-none font-mono text-[11px] font-semibold tabular-nums text-[var(--faint)]">
        {n}
      </span>
      <span className="group-label-title min-w-0 flex-1 truncate">{label}</span>
      {aside ? (
        <span className="flex-none font-mono text-[12px] font-semibold tabular-nums text-[var(--ink)]">
          {aside}
        </span>
      ) : null}
    </div>
  );
}

function BalustradeGlyph({ kind }: { kind: BalustradeType }): JSX.Element {
  if (kind === 'slim-glass') {
    return (
      <svg width="20" height="16" viewBox="0 0 22 18" aria-hidden="true" className="flex-none text-[var(--ink-2)]">
        <rect x="8" y="2" width="6" height="14" rx="1" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <line x1="9.6" y1="4.5" x2="12.4" y2="13.5" stroke="currentColor" strokeWidth="0.8" opacity="0.45" />
      </svg>
    );
  }
  return (
    <svg width="20" height="16" viewBox="0 0 22 18" aria-hidden="true" className="flex-none text-[var(--ink-2)]">
      <path d="M4 16 L14 2 L18 2 L8 16 Z" fill="currentColor" opacity="0.72" />
    </svg>
  );
}

function ReadoutCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}): JSX.Element {
  return (
    <div className="min-w-0 rounded-[9px] border border-[var(--hairline)] bg-[var(--panel-soft)] px-2 py-1.5">
      <p className="truncate text-[11px] font-semibold uppercase leading-tight tracking-[0.04em] text-[var(--faint)]">
        {label}
      </p>
      <p className="mt-0.5 font-mono text-[12.5px] font-semibold tabular-nums leading-none text-[var(--ink)]">
        {value}
      </p>
      {sub ? (
        <p className="mt-0.5 font-mono text-[11px] tabular-nums leading-none text-[var(--muted)]">
          {sub}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Full dock body for escalator mode. Rendered by ConfigDock inside the dock
 * shell panel (the dock header already names the model + "Escalator
 * Configurator", so this body starts directly with section 01 and stays
 * compact enough that all five sections fit the 768 px viewport scroller).
 */
export function EscalatorTab(): JSX.Element {
  const t: TFunction = useT();
  // Frozen contract §7 keys.
  const tr = (key: string, vars?: Record<string, string>): string =>
    t(key as TranslationKey, vars);
  const locale = t.locale;

  const escalatorConfig = useAppStore((s) => s.escalatorConfig);
  const patchEscalatorConfig = useAppStore((s) => s.patchEscalatorConfig);
  const toggleEscalatorRunning = useAppStore((s) => s.toggleEscalatorRunning);

  const { modelId, riseMm, stepWidthMm, balustrade, skirtLed, combLed, running } =
    escalatorConfig;
  const model = getEscalatorModel(modelId);
  const duty = locale === 'id' ? model.duty_id : model.duty_en;

  const lengthMm = computeEscalatorLengthMm(modelId, riseMm);
  const outerWidthMm = outerWidthForStepWidth(stepWidthMm);
  const stepsApprox = Math.ceil(riseMm / 400); // ceil(H / 0.4 m)
  const riseM = (riseMm / 1000).toFixed(2);

  return (
    <div className="escalator-tab flex min-w-0 flex-col gap-3 animate-tab-in">
      {/* 01 · Model */}
      <section className="min-w-0">
        <SectionHeading n="01" label={tr('esc.model.label')} />
        <div
          className="segmented mt-1.5 grid-cols-3"
          role="group"
          aria-label={tr('esc.model.label')}
        >
          {MODELS.map((m) => (
            <button
              key={m.id}
              type="button"
              data-testid={`esc-model-${m.id}`}
              aria-pressed={modelId === m.id}
              onClick={() => patchEscalatorConfig({ modelId: m.id })}
              className="segmented-item font-mono"
            >
              {tr(m.key)}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11.5px] leading-snug text-[var(--muted)]">{duty}</p>
      </section>

      {/* 02 · Rise H + live engineering readouts */}
      <section className="min-w-0">
        <SectionHeading n="02" label={tr('esc.rise.label')} aside={`H = ${riseM} m`} />
        <input
          type="range"
          min={3000}
          max={9000}
          step={50}
          value={riseMm}
          data-testid="esc-rise"
          aria-label={tr('esc.rise.label')}
          onChange={(e) => patchEscalatorConfig({ riseMm: Number(e.target.value) })}
          className="mt-1.5 w-full cursor-pointer accent-[var(--ink)]"
        />
        <div className="flex items-center justify-between font-mono text-[11px] leading-none tabular-nums text-[var(--faint)]">
          <span>3.0 m</span>
          <span>9.0 m</span>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <ReadoutCard
            label={tr('esc.readout.length')}
            value={`${fmtMm(lengthMm)} mm`}
            sub={`${(lengthMm / 1000).toFixed(2)} m`}
          />
          <ReadoutCard
            label={tr('esc.readout.outerWidth')}
            value={`${fmtMm(outerWidthMm)} mm`}
            sub={`${(outerWidthMm / 1000).toFixed(2)} m`}
          />
          <ReadoutCard
            label={tr('esc.readout.angle')}
            value={`${model.angle_deg}°`}
            sub="SNI 03-6573"
          />
          <ReadoutCard
            label={tr('esc.readout.steps')}
            value={`≈ ${stepsApprox}`}
            sub="400 mm / step"
          />
        </div>

        <p className="mt-1.5 break-words font-mono text-[11px] tabular-nums leading-snug text-[var(--faint)]">
          {tr('esc.formula', {
            a: String(model.aa_mm),
            f: String(model.cc_factor),
            b: String(model.bb_mm),
          })}
        </p>
      </section>

      {/* 03 · Step width */}
      <section className="min-w-0">
        <SectionHeading n="03" label={tr('esc.stepWidth.label')} />
        <div
          className="segmented mt-1.5 grid-cols-3"
          role="group"
          aria-label={tr('esc.stepWidth.label')}
        >
          {ESCALATOR_STEP_WIDTHS.map((w) => (
            <button
              key={w}
              type="button"
              data-testid={`esc-step-${w}`}
              aria-pressed={stepWidthMm === w}
              onClick={() => patchEscalatorConfig({ stepWidthMm: w })}
              className="segmented-item font-mono tabular-nums"
            >
              {w} mm
            </button>
          ))}
        </div>
      </section>

      {/* 04 · Balustrade + LED lighting */}
      <section className="min-w-0">
        <SectionHeading n="04" label={tr('esc.balustrade.label')} />
        <div
          className="mt-1.5 grid grid-cols-2 gap-1.5"
          role="group"
          aria-label={tr('esc.balustrade.label')}
        >
          {BALUSTRADES.map((b) => (
            <button
              key={b.id}
              type="button"
              data-testid={`esc-balustrade-${b.id}`}
              aria-pressed={balustrade === b.id}
              onClick={() => patchEscalatorConfig({ balustrade: b.id })}
              className="shape-card"
            >
              <BalustradeGlyph kind={b.id} />
              <span className="min-w-0 truncate text-[11.5px] font-semibold text-[var(--ink)]">
                {tr(b.key)}
              </span>
            </button>
          ))}
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            role="switch"
            aria-checked={skirtLed}
            aria-label={tr('esc.led.skirt')}
            data-testid="esc-led-skirt"
            onClick={() => patchEscalatorConfig({ skirtLed: !skirtLed })}
            className="toggle-card !gap-2 !px-2.5"
          >
            <span className="min-w-0 flex-1 truncate text-left text-[12px] font-medium text-[var(--ink)]">
              {tr('esc.led.skirt')}
            </span>
            <span className="toggle-switch" aria-hidden="true">
              <span className="toggle-knob" />
            </span>
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={combLed}
            aria-label={tr('esc.led.comb')}
            data-testid="esc-led-comb"
            onClick={() => patchEscalatorConfig({ combLed: !combLed })}
            className="toggle-card !gap-2 !px-2.5"
          >
            <span className="min-w-0 flex-1 truncate text-left text-[12px] font-medium text-[var(--ink)]">
              {tr('esc.led.comb')}
            </span>
            <span className="toggle-switch" aria-hidden="true">
              <span className="toggle-knob" />
            </span>
          </button>
        </div>
      </section>

      {/* 05 · Step motion (paused by default) */}
      <section className="min-w-0">
        <SectionHeading n="05" label={tr('esc.motion.label')} />
        <div className="mt-1.5 flex min-w-0 items-center gap-2">
          <button
            type="button"
            data-testid="esc-motion"
            aria-pressed={running}
            aria-label={tr('esc.motion.aria')}
            onClick={toggleEscalatorRunning}
            className="sync-btn min-w-0 flex-1"
          >
            {running ? (
              <Pause size={14} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Play size={14} strokeWidth={2} aria-hidden="true" />
            )}
            <span className="truncate">
              {running ? tr('esc.motion.pause') : tr('esc.motion.play')}
            </span>
          </button>
          <span className="inline-flex h-[26px] flex-none items-center gap-1.5 rounded-full border border-[var(--hairline)] px-2.5 text-[11px] font-semibold text-[var(--ink-2)]">
            <span
              className={`h-[5px] w-[5px] flex-none rounded-full ${
                running ? 'bg-[var(--crimson)]' : 'bg-[var(--faint)]'
              }`}
              aria-hidden="true"
            />
            {running ? tr('esc.motion.running') : tr('esc.motion.paused')}
          </span>
        </div>
        <p className="mt-1 text-[11.5px] leading-snug text-[var(--muted)]">
          {tr('esc.note.default')}
        </p>
      </section>
    </div>
  );
}
