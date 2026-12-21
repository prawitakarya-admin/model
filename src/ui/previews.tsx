import type { JSX } from 'react';
import type { ButtonCode, DoorTypeCode } from '../types/sjec';
import { finishBg } from './finishVisuals';

/** Ceiling motifs keyed by the catalog's ceiling `style`. */
export function CeilingMotif({ style }: { style: string }): JSX.Element | null {
  switch (style) {
    case 'quad-acrylic':
      return (
        <span
          className="absolute inset-[5px] grid grid-cols-2 grid-rows-2 gap-[2px]"
          aria-hidden="true"
        >
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className="rounded-[2px] bg-white/55 shadow-[0_0_6px_rgba(255,250,235,0.45)]"
            />
          ))}
        </span>
      );
    case 'linear-slots':
      return (
        <span
          className="absolute inset-x-[11%] bottom-[6px] top-[6px] flex flex-col justify-between"
          aria-hidden="true"
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className="h-[2px] rounded-full bg-white/80 shadow-[0_0_5px_rgba(255,247,225,0.65)]"
            />
          ))}
        </span>
      );
    case 'ribbed-vault':
      return (
        <>
          <span
            className="absolute inset-[5px] rounded-[3px]"
            style={{
              background:
                'repeating-linear-gradient(90deg, rgba(255,255,255,.55) 0 2px, rgba(0,0,0,.16) 2px 5px)',
            }}
            aria-hidden="true"
          />
          <span
            className="absolute left-[15%] right-[15%] top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-white/90 shadow-[0_0_7px_rgba(255,247,225,0.7)]"
            aria-hidden="true"
          />
        </>
      );
    case 'center-backlit':
      return (
        <span
          className="absolute inset-[6px_20%] rounded-[3px] border border-white/45 bg-white/70 shadow-[0_0_10px_rgba(255,246,225,0.75)]"
          aria-hidden="true"
        />
      );
    case 'mirror-downlights':
      return (
        <>
          <span
            className="absolute left-[18%] top-1/2 h-[5px] w-[5px] -translate-y-1/2 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)]"
            aria-hidden="true"
          />
          <span
            className="absolute left-1/2 top-1/2 h-[5px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)]"
            aria-hidden="true"
          />
          <span
            className="absolute right-[18%] top-1/2 h-[5px] w-[5px] -translate-y-1/2 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)]"
            aria-hidden="true"
          />
        </>
      );
    case 'perimeter-ring':
      return (
        <>
          <span
            className="absolute inset-[5px] rounded-[3px] border border-white/65"
            aria-hidden="true"
          />
          <span
            className="absolute left-[24%] top-[24%] h-[5px] w-[5px] rounded-[1px] bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]"
            aria-hidden="true"
          />
          <span
            className="absolute right-[24%] top-[24%] h-[5px] w-[5px] rounded-[1px] bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]"
            aria-hidden="true"
          />
          <span
            className="absolute bottom-[24%] left-[24%] h-[5px] w-[5px] rounded-[1px] bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]"
            aria-hidden="true"
          />
          <span
            className="absolute bottom-[24%] right-[24%] h-[5px] w-[5px] rounded-[1px] bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]"
            aria-hidden="true"
          />
        </>
      );
    default:
      return (
        <span
          className="absolute inset-x-[18%] top-[7px] h-[2px] rounded-full bg-white/85 shadow-[0_0_6px_rgba(255,246,225,0.7)]"
          aria-hidden="true"
        />
      );
  }
}

/** Floor inlay overlays keyed by the catalog's floor `generator`. */
export function FloorMotif({
  generator,
}: {
  generator: string;
}): JSX.Element | null {
  switch (generator) {
    case 'marble-cream-border':
      return (
        <span
          className="absolute inset-[4px] rounded-[2px] border-2"
          style={{ borderColor: 'rgba(28, 27, 26, 0.7)' }}
          aria-hidden="true"
        />
      );
    case 'marble-carrara-border':
      return (
        <span
          className="absolute inset-[4px] rounded-[2px] border-2"
          style={{ borderColor: 'rgba(108, 112, 117, 0.72)' }}
          aria-hidden="true"
        />
      );
    case 'marble-runners':
      return (
        <>
          <span
            className="absolute inset-y-0 left-[12%] w-[11%]"
            style={{ background: 'rgba(35, 38, 42, 0.66)' }}
            aria-hidden="true"
          />
          <span
            className="absolute inset-y-0 right-[12%] w-[11%]"
            style={{ background: 'rgba(35, 38, 42, 0.66)' }}
            aria-hidden="true"
          />
        </>
      );
    case 'marble-center-strip':
      return (
        <span
          className="absolute inset-y-0 left-1/2 w-[11%] -translate-x-1/2"
          style={{ background: 'rgba(35, 38, 42, 0.58)' }}
          aria-hidden="true"
        />
      );
    case 'marble-luxury-frame':
      return (
        <span
          className="absolute inset-[4px] rounded-[2px] border-2"
          style={{ borderColor: 'rgba(58, 42, 30, 0.78)' }}
          aria-hidden="true"
        />
      );
    default:
      return null;
  }
}

/** Handrail profile silhouettes keyed by the catalog's handrail `profile`. */
export function HandrailSilhouette({
  profile,
  code,
}: {
  profile: string;
  code: string;
}): JSX.Element {
  const background = finishBg('handrail', code);

  if (profile === 'round-double') {
    return (
      <span className="rail-silhouette" aria-hidden="true">
        <span className="rail-bar" style={{ background, height: 4 }} />
        <span className="rail-bar" style={{ background, height: 4 }} />
      </span>
    );
  }

  if (profile === 'flat-bar') {
    return (
      <span className="rail-silhouette" aria-hidden="true">
        <span className="rail-flat" style={{ background }} />
      </span>
    );
  }

  if (profile === 'round-wood-accent') {
    return (
      <span className="rail-silhouette" aria-hidden="true">
        <span className="flex w-full items-center gap-[2px]">
          <span className="rail-bar flex-1" style={{ background }} />
          <span className="rail-wood" />
          <span className="rail-bar flex-1" style={{ background }} />
        </span>
      </span>
    );
  }

  if (profile === 'round-curved') {
    return (
      <span className="rail-silhouette" aria-hidden="true">
        <svg
          viewBox="0 0 100 28"
          preserveAspectRatio="none"
          className="h-full w-full"
        >
          <path
            d="M8 22 Q50 0 92 22"
            fill="none"
            stroke="#c2c8ce"
            strokeWidth="5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M8 21 Q50 -1 92 21"
            fill="none"
            stroke="rgba(255,255,255,0.55)"
            strokeWidth="1.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </span>
    );
  }

  return (
    <span className="rail-silhouette" aria-hidden="true">
      <span className="rail-bar" style={{ background }} />
    </span>
  );
}

/** Round (BC001) vs square (BS001) braille button preview. */
export function ButtonGlyph({ code }: { code: ButtonCode }): JSX.Element {
  return (
    <span
      className={`button-shape ${
        code === 'BC001' ? 'button-shape--round' : 'button-shape--square'
      }`}
      style={{ background: finishBg('button', code) }}
      aria-hidden="true"
    >
      <span className="button-shape-core" />
    </span>
  );
}

/** Center-opening 2-panel vs splayed-jamb vs side-opening 1-panel door glyph. */
export function DoorGlyph({ code }: { code: DoorTypeCode }): JSX.Element {
  const centerOpening = code.startsWith('CO-');
  const splayed = code === 'CO-SPLAY';

  return (
    <span
      className={`door-preview ${splayed ? 'door-preview--splay' : ''}`}
      aria-hidden="true"
    >
      <span className="door-frame" />
      {centerOpening ? (
        <>
          <span className="door-leaf door-leaf--left" />
          <span className="door-leaf door-leaf--right" />
        </>
      ) : (
        <>
          <span className="door-leaf door-leaf--single" />
          <span className="door-fixed" />
        </>
      )}
    </span>
  );
}
