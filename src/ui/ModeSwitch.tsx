import type { JSX } from 'react';
import type { TranslationKey } from '../i18n/translations';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type { ProductMode } from '../types/sjec';

const MODES: { id: ProductMode; key: string }[] = [
  { id: 'elevator', key: 'mode.elevator' },
  { id: 'escalator', key: 'mode.escalator' },
];

/**
 * Quiet segmented product pill (Elevator | Escalator).
 * Active = solid inverted ink pill; inactive = transparent ghost. Hairline only.
 * `compact` trims padding for the EmbedControls strip.
 */
export function ModeSwitch(props?: { compact?: boolean }): JSX.Element {
  const compact = props?.compact ?? false;
  const t = useT();
  // Frozen contract §7 keys; Q6 lands them in translations.ts in parallel.
  const tr = (key: string): string => t(key as TranslationKey);
  const productMode = useAppStore((s) => s.productMode);
  const setProductMode = useAppStore((s) => s.setProductMode);

  return (
    <div
      className="mode-switch inline-flex flex-none items-center gap-0.5 rounded-[10px] border border-[var(--hairline)] bg-[var(--panel-soft)] p-0.5"
      role="group"
      aria-label={tr('mode.groupAria')}
      title={tr('mode.label')}
    >
      {MODES.map((m) => {
        const active = productMode === m.id;
        return (
          <button
            key={m.id}
            type="button"
            data-testid={`mode-${m.id}`}
            aria-pressed={active}
            onClick={() => setProductMode(m.id)}
            className={`inline-flex items-center justify-center whitespace-nowrap rounded-[7px] font-semibold leading-none text-[var(--ink-2)] transition-colors duration-150 hover:bg-[var(--panel-soft-hover)] hover:text-[var(--ink)] active:scale-[0.97] aria-pressed:bg-[var(--active-bg)] aria-pressed:text-[var(--active-fg)] aria-pressed:hover:bg-[var(--active-bg)] aria-pressed:hover:text-[var(--active-fg)] ${
              compact ? 'h-6 px-2 text-[11px]' : 'h-7 px-2.5 text-[11.5px]'
            } [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:px-3`}
          >
            {tr(m.key)}
          </button>
        );
      })}
    </div>
  );
}