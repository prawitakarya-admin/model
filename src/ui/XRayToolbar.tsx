import type { JSX } from 'react';
import { Pause, Play, ScanLine } from 'lucide-react';
import type { TranslationKey } from '../i18n/translations';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type { SimMode } from '../types/sjec';

const SIM_MODES: { id: Exclude<SimMode, 'idle'>; key: string }[] = [
  { id: 'ard', key: 'sim.ard' },
  { id: 'seismic', key: 'sim.seismic' },
];

/**
 * Inline control group designed to sit INSIDE the CameraBar pill row — never a
 * second floating bar. X-Ray toggle + contextual group (elevator sim pills and
 * phase readout while X-Ray is on, or escalator step-motion play/pause).
 */
export function XRayToolbar(props?: { inline?: boolean }): JSX.Element {
  const inline = props?.inline ?? false;
  const t = useT();
  // Frozen contract §7 keys; Q6 lands them in translations.ts in parallel.
  const tr = (key: string, vars?: Record<string, string>): string =>
    t(key as TranslationKey, vars);

  const productMode = useAppStore((s) => s.productMode);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const simMode = useAppStore((s) => s.simMode);
  const simPhase = useAppStore((s) => s.simPhase);
  const running = useAppStore((s) => s.escalatorConfig.running);
  const toggleXrayMode = useAppStore((s) => s.toggleXrayMode);
  const setSimMode = useAppStore((s) => s.setSimMode);
  const toggleEscalatorRunning = useAppStore((s) => s.toggleEscalatorRunning);

  const showSim = productMode === 'elevator' && xrayMode;
  const showMotion = productMode === 'escalator';
  const pct = Math.round(Math.max(0, Math.min(1, simPhase)) * 100);

  return (
    <div
      className={`xray-toolbar inline-flex min-w-0 flex-none items-center gap-1 ${
        inline ? 'px-0.5' : 'px-1'
      }`}
      role="group"
      aria-label={tr('sim.toolbarAria')}
    >
      <button
        type="button"
        data-testid="xray-toggle"
        className="camera-btn"
        aria-pressed={xrayMode}
        aria-label={tr('xray.aria')}
        onClick={toggleXrayMode}
      >
        <ScanLine size={14} strokeWidth={2} aria-hidden="true" />
        <span>{tr('xray.toggle')}</span>
      </button>

      {showSim || showMotion ? (
        <span
          className="mx-0.5 h-4 w-px flex-none bg-[var(--hairline-strong)]"
          aria-hidden="true"
        />
      ) : null}

      {showSim ? (
        <>
          <div
            className="inline-flex flex-none items-center gap-0.5 rounded-[9px] border border-[var(--hairline)] bg-[var(--panel-soft)] p-0.5"
            role="group"
            aria-label={tr('sim.label')}
          >
            {SIM_MODES.map((m) => {
              const active = simMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`sim-${m.id}`}
                  aria-pressed={active}
                  title={active ? tr('sim.stop') : undefined}
                  onClick={() => setSimMode(active ? 'idle' : m.id)}
                  className="inline-flex h-[30px] items-center justify-center whitespace-nowrap rounded-[7px] px-2.5 text-[11px] font-semibold leading-none text-[var(--ink-2)] transition-colors duration-150 hover:bg-[var(--panel-soft-hover)] hover:text-[var(--ink)] active:scale-[0.97] aria-pressed:bg-[var(--active-bg)] aria-pressed:text-[var(--active-fg)] aria-pressed:hover:bg-[var(--active-bg)] aria-pressed:hover:text-[var(--active-fg)] [@media(pointer:coarse)]:h-11"
                >
                  {tr(m.key)}
                </button>
              );
            })}
          </div>

          <div
            className="ml-0.5 inline-flex flex-none items-center gap-1"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-label={tr('sim.phase')}
          >
            {simMode !== 'idle' ? (
              <span
                className="h-[5px] w-[5px] flex-none rounded-full bg-[var(--crimson)]"
                aria-hidden="true"
              />
            ) : null}
            <span className="relative h-[3px] w-10 flex-none overflow-hidden rounded-full bg-[var(--hairline)]">
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-[var(--ink)]"
                style={{ width: `${pct}%` }}
              />
            </span>
            <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--muted)]">
              {pct}%
            </span>
          </div>
        </>
      ) : null}

      {showMotion ? (
        <button
          type="button"
          data-testid="esc-motion-toolbar"
          className="camera-btn"
          aria-pressed={running}
          aria-label={tr('esc.motion.aria')}
          onClick={toggleEscalatorRunning}
        >
          {running ? (
            <Pause size={14} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Play size={14} strokeWidth={2} aria-hidden="true" />
          )}
          <span>{running ? tr('esc.motion.pause') : tr('esc.motion.play')}</span>
        </button>
      ) : null}
    </div>
  );
}