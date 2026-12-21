import type { JSX } from 'react';
import { Accessibility, Ruler } from 'lucide-react';
import {
  buttons,
  cops,
  doors,
  getButtonFinish,
  getCapacitySpec,
  getCopFinish,
  getDoorFinish,
  getHandrailFinish,
  handrails,
} from '../../data/catalog';
import type { TranslationKey } from '../../i18n/translations';
import { pickLabel, useT } from '../../i18n/translations';
import { useAppStore } from '../../store/useAppStore';
import type {
  ButtonCode,
  CopCode,
  DisplayCode,
  DoorTypeCode,
  HandrailPlacement,
} from '../../types/sjec';
import { DockSectionHeader, GroupHeader } from '../DockPrimitives';
import { ButtonGlyph, DoorGlyph, HandrailSilhouette } from '../previews';

const PLACEMENTS: { id: HandrailPlacement; key: TranslationKey }[] = [
  { id: 'none', key: 'placement.none' },
  { id: 'rear', key: 'placement.rear' },
  { id: 'sides', key: 'placement.sides' },
  { id: 'three-sides', key: 'placement.threeSides' },
];

const COP_KEYS: Record<CopCode, TranslationKey> = {
  COB050: 'cop.front',
  COB070: 'cop.side',
};

const DISPLAY_KEYS: Record<DisplayCode, TranslationKey> = {
  'segment-led': 'display.segment',
  'dot-matrix': 'display.dot',
  'lcd-10': 'display.lcd',
};

export function FixturesTab(): JSX.Element {
  const t = useT();
  const locale = t.locale;
  const config = useAppStore((s) => s.config);
  const patchConfig = useAppStore((s) => s.patchConfig);

  const capacity = getCapacitySpec(config.modelId, config.capacityId);
  const handrailFinish = getHandrailFinish(config.handrail);
  const handrailName = pickLabel(handrailFinish, locale, config.handrail);
  const copFinish = getCopFinish(config.cop);
  const copName = pickLabel(
    copFinish ?? { label_en: config.cop },
    locale,
    config.cop,
  );
  const buttonFinish = getButtonFinish(config.button);
  const buttonName = buttonFinish
    ? pickLabel(buttonFinish, locale, config.button)
    : config.button;
  const doorFinish = getDoorFinish(config.doorType);
  const doorName = doorFinish
    ? pickLabel(doorFinish, locale, config.doorType)
    : config.doorType;

  const placementLabel = t(
    PLACEMENTS.find((p) => p.id === config.handrailPlacement)?.key ??
      'placement.rear',
  );

  return (
    <div>
      <DockSectionHeader
        eyebrow={t('fixtures.eyebrow')}
        title={t('fixtures.title')}
        desc={t('fixtures.desc')}
      />

      <div className="space-y-4">
        {/* Handrail */}
        <section aria-label={t('fixtures.handrail')}>
          <GroupHeader
            title={t('fixtures.handrail')}
            value={`${config.handrail} · ${handrailName}`}
          />
          <div className="grid grid-cols-5 gap-1.5">
            {handrails.map((handrail) => {
              const active = config.handrail === handrail.code;
              const name = pickLabel(handrail, locale, handrail.code);
              return (
                <button
                  key={handrail.code}
                  type="button"
                  data-testid={`handrail-${handrail.code}`}
                  aria-pressed={active}
                  aria-label={t('fixtures.handrailAria', {
                    code: handrail.code,
                    name,
                  })}
                  title={`${handrail.code} · ${name}`}
                  onClick={() => patchConfig({ handrail: handrail.code })}
                  className="rail-card"
                >
                  <HandrailSilhouette
                    profile={handrail.profile}
                    code={handrail.code}
                  />
                  <span className="truncate text-center font-mono text-[10.5px] font-semibold leading-none tracking-[-0.02em] text-[var(--ink)]">
                    {handrail.code}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3">
            <GroupHeader
              title={t('fixtures.placement')}
              value={placementLabel}
            />
            <div
              className="segmented grid-cols-4"
              role="group"
              aria-label={t('fixtures.placement')}
            >
              {PLACEMENTS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  data-testid={`placement-${option.id}`}
                  aria-pressed={config.handrailPlacement === option.id}
                  onClick={() => patchConfig({ handrailPlacement: option.id })}
                  className="segmented-item"
                >
                  {t(option.key)}
                </button>
              ))}
            </div>
          </div>
        </section>

        <div className="ui-hairline" />

        {/* Car Operating Panel */}
        <section aria-label={t('fixtures.cop')}>
          <h4 className="ui-eyebrow mb-2 text-[var(--ink-2)]">
            {t('fixtures.cop')}
          </h4>

          <GroupHeader
            title={t('fixtures.copLocation')}
            value={`${config.cop} · ${copName}`}
          />
          <div
            className="segmented grid-cols-2"
            role="group"
            aria-label={t('fixtures.copLocation')}
          >
            {cops.map((cop) => {
              const code = cop.code as CopCode;
              const active = config.cop === code;
              const fullName = pickLabel(cop, locale, code);
              return (
                <button
                  key={code}
                  type="button"
                  data-testid={`cop-${code}`}
                  aria-pressed={active}
                  aria-label={`${t('fixtures.copLocation')} ${code} ${t(
                    COP_KEYS[code],
                  )}`}
                  title={`${code} · ${fullName}`}
                  onClick={() => patchConfig({ cop: code })}
                  className="segmented-item min-h-[46px]"
                >
                  <span className="truncate font-mono text-[11.5px] font-semibold leading-none tracking-[-0.01em]">
                    {code}
                  </span>
                  <span className="text-[11px] leading-tight">
                    {t(COP_KEYS[code])}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3">
            <GroupHeader
              title={t('fixtures.display')}
              value={t(DISPLAY_KEYS[config.display])}
            />
            <div
              className="segmented grid-cols-3"
              role="group"
              aria-label={t('fixtures.display')}
            >
              {(Object.keys(DISPLAY_KEYS) as DisplayCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  data-testid={`display-${code}`}
                  aria-pressed={config.display === code}
                  aria-label={`${t('fixtures.display')} ${t(
                    DISPLAY_KEYS[code],
                  )}`}
                  onClick={() => patchConfig({ display: code })}
                  className="segmented-item min-h-[48px]"
                >
                  <span className="block text-[11.5px] leading-[1.2]">
                    {t(DISPLAY_KEYS[code])}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3">
            <GroupHeader
              title={t('fixtures.button')}
              value={`${config.button} · ${buttonName}`}
            />
            <div
              className="grid grid-cols-2 gap-1.5"
              role="group"
              aria-label={t('fixtures.button')}
            >
              {buttons.map((button) => {
                const code = button.code as ButtonCode;
                const active = config.button === code;
                const name = pickLabel(button, locale, code);
                return (
                  <button
                    key={code}
                    type="button"
                    data-testid={`button-${code}`}
                    aria-pressed={active}
                    aria-label={t('fixtures.buttonAria', { code, name })}
                    title={`${code} · ${name}`}
                    onClick={() => patchConfig({ button: code })}
                    className="shape-card"
                  >
                    <ButtonGlyph code={code} />
                    <span className="min-w-0 flex-1">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="finish-dot" aria-hidden="true" />
                        <span className="truncate font-mono text-[11.5px] font-semibold leading-none tracking-[-0.01em] text-[var(--ink)]">
                          {code}
                        </span>
                      </span>
                      <span className="mt-1 min-h-[41px] text-[11px] leading-[1.25] text-[var(--muted)]">
                        {name}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* EN 81-70 auxiliary COP — the whole card is the switch target */}
        <section aria-label={t('fixtures.cd400Title')}>
          <button
            type="button"
            role="switch"
            aria-checked={config.auxiliaryDisabilityCop}
            aria-label={t('fixtures.cd400Title')}
            data-testid="toggle-cd400"
            onClick={() =>
              patchConfig({
                auxiliaryDisabilityCop: !config.auxiliaryDisabilityCop,
                presetId: config.presetId,
              })
            }
            className="toggle-card"
          >
            <span
              className="flex h-9 w-9 flex-none items-center justify-center rounded-lg border border-[var(--hairline)] bg-[var(--panel-soft)] text-[var(--ink-2)]"
              aria-hidden="true"
            >
              <Accessibility size={17} strokeWidth={1.9} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                <span className="text-[13px] font-semibold leading-snug tracking-[-0.008em] text-[var(--ink)]">
                  {t('fixtures.cd400Title')}
                </span>
                <span className="series-pill">
                  <span>{t('fixtures.cd400Badge')}</span>
                </span>
              </span>
              <span className="mt-0.5 block text-[12px] leading-snug text-[var(--muted)]">
                {t('fixtures.cd400Desc')}
              </span>
            </span>
            <span className="toggle-switch" aria-hidden="true">
              <span className="toggle-knob" />
            </span>
          </button>
        </section>

        <div className="ui-hairline" />

        {/* Door system */}
        <section aria-label={t('fixtures.doorType')}>
          <GroupHeader
            title={t('fixtures.doorType')}
            value={`${config.doorType} · ${doorName}`}
          />
          <div
            className="grid grid-cols-3 gap-1.5"
            role="group"
            aria-label={t('fixtures.doorType')}
          >
            {doors.map((door) => {
              const code = door.code as DoorTypeCode;
              const active = config.doorType === code;
              const name = pickLabel(door, locale, code);
              return (
                <button
                  key={code}
                  type="button"
                  data-testid={`doortype-${code}`}
                  aria-pressed={active}
                  aria-label={t('fixtures.doorAria', { code, name })}
                  title={`${code} · ${name}`}
                  onClick={() => patchConfig({ doorType: code })}
                  className="asset-card"
                >
                  <DoorGlyph code={code} />
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="finish-dot" aria-hidden="true" />
                    <span className="truncate font-mono text-[11px] font-semibold leading-none tracking-[-0.02em] text-[var(--ink)]">
                      {code}
                    </span>
                  </span>
                  <span className="min-h-[41px] text-[11px] leading-[1.25] text-[var(--muted)]">
                    {name}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-2 flex items-center gap-1.5 text-[12px] text-[var(--muted)]">
            <Ruler size={12} strokeWidth={1.9} aria-hidden="true" />
            <span>
              {t('fixtures.doorClear', {
                w: capacity.door_w_mm,
                h: capacity.door_h_mm,
              })}
            </span>
          </p>
        </section>
      </div>
    </div>
  );
}
