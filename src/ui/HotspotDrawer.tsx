import type { JSX } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getHotspotById, getHotspotsByProduct } from '../data/catalog';
import type { TranslationKey } from '../i18n/translations';
import { useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';

/**
 * Compliance hotspot detail, rendered by ConfigDock INSIDE the dock shell in
 * place of the tablist/tabpanel. Returns null when no hotspot is active.
 * Scrollable body + pinned prev/next/close footer; fits 300–330 px dock width.
 */
export function HotspotDrawer(): JSX.Element | null {
  const t = useT();
  // Frozen contract §7 keys; Q6 lands them in translations.ts in parallel.
  const tr = (key: string, vars?: Record<string, string>): string =>
    t(key as TranslationKey, vars);

  const activeHotspot = useAppStore((s) => s.activeHotspot);
  const productMode = useAppStore((s) => s.productMode);
  const selectHotspot = useAppStore((s) => s.selectHotspot);

  if (activeHotspot === null) return null;
  const def = getHotspotById(activeHotspot);
  if (!def) return null;

  const list = getHotspotsByProduct(productMode);
  const found = list.findIndex((h) => h.id === activeHotspot);
  const idx = found >= 0 ? found : 0;
  const n = list.length;
  const prev = n > 0 ? list[(idx - 1 + n) % n] : undefined;
  const next = n > 0 ? list[(idx + 1) % n] : undefined;
  const counter = tr('hotspot.counter', { i: String(idx + 1), n: String(n) });

  return (
    <div
      className="hotspot-drawer flex h-full max-h-full min-h-0 min-w-0 flex-col animate-tab-in"
      role="region"
      aria-label={tr('hotspot.aria')}
    >
      <div className="config-dock-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-3 pt-4 max-h-[calc(100dvh-250px)]">
        {/* Eyebrow + position counter */}
        <div className="flex min-w-0 items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
            {tr('hotspot.eyebrow')}
          </span>
          <span className="flex-none whitespace-nowrap font-mono text-[11px] font-semibold tabular-nums text-[var(--faint)]">
            {counter}
          </span>
        </div>

        <h2 className="mt-2 break-words text-[16px] font-semibold leading-snug tracking-[-0.01em] text-[var(--ink)]">
          {def.title[t.locale]}
        </h2>

        {/* Standard reference pill */}
        <div className="mt-2.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--muted)]">
            {tr('hotspot.standard')}
          </span>
          <span className="inline-block max-w-full break-words rounded-[5px] border border-[var(--hairline-strong)] px-1.5 py-[3px] font-mono text-[11px] font-semibold leading-tight text-[var(--ink-2)]">
            {def.codeRef}
          </span>
        </div>

        <p className="mt-3 text-[12.5px] leading-[1.6] text-[var(--muted)]">
          {def.summary[t.locale]}
        </p>

        {/* OEM edge callout — single crimson left rail */}
        <div className="mt-3.5 rounded-[10px] border border-[var(--hairline)] border-l-2 border-l-[var(--crimson)] bg-[var(--panel-soft)] p-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--ink-2)]">
            {tr('hotspot.oemEdge')}
          </p>
          <p className="mt-1 text-[12px] leading-[1.55] text-[var(--ink-2)]">
            {def.oemEdge[t.locale]}
          </p>
        </div>
      </div>

      {/* Footer: wrap-around prev/next + counter, close */}
      <div className="flex flex-none items-center gap-1 border-t border-[var(--hairline)] px-3 py-2">
        <button
          type="button"
          data-testid="hotspot-prev"
          disabled={!prev}
          aria-label={tr('hotspot.prev')}
          title={tr('hotspot.prev')}
          onClick={() => prev && selectHotspot(prev.id)}
          className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-lg text-[var(--ink-2)] transition-colors duration-150 hover:bg-[var(--panel-soft-hover)] hover:text-[var(--ink)] disabled:opacity-40 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
        >
          <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
        </button>
        <span className="flex-none whitespace-nowrap px-1 font-mono text-[11px] font-semibold tabular-nums text-[var(--faint)]">
          {counter}
        </span>
        <button
          type="button"
          data-testid="hotspot-next"
          disabled={!next}
          aria-label={tr('hotspot.next')}
          title={tr('hotspot.next')}
          onClick={() => next && selectHotspot(next.id)}
          className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-lg text-[var(--ink-2)] transition-colors duration-150 hover:bg-[var(--panel-soft-hover)] hover:text-[var(--ink)] disabled:opacity-40 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
        >
          <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
        </button>
        <span className="min-w-0 flex-1" aria-hidden="true" />
        <button
          type="button"
          data-testid="hotspot-close"
          aria-label={tr('hotspot.close')}
          onClick={() => selectHotspot(null)}
          className="inline-flex h-9 flex-none items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-semibold text-[var(--ink-2)] transition-colors duration-150 hover:bg-[var(--panel-soft-hover)] hover:text-[var(--ink)] [@media(pointer:coarse)]:h-11"
        >
          <X size={14} strokeWidth={2} aria-hidden="true" />
          <span className="max-w-[84px] truncate">{tr('hotspot.close')}</span>
        </button>
      </div>
    </div>
  );
}