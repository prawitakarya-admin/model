import type { JSX } from 'react';
import { Activity, Building2, Settings, ShieldCheck, Zap } from 'lucide-react';
import {
  getButtonFinish,
  getCapacitySpec,
  getCeilingFinish,
  getCopFinish,
  getDoorFinish,
  getFloorFinish,
  getHandrailFinish,
  getModelById,
  getWallFinish,
} from '../../data/catalog';
import type { TranslationKey } from '../../i18n/translations';
import {
  localizeController,
  localizeDrive,
  localized,
  pickLabel,
  useT,
} from '../../i18n/translations';
import { useAppStore } from '../../store/useAppStore';
import type { DisplayCode } from '../../types/sjec';
import { DockSectionHeader, SpecRow } from '../DockPrimitives';
import { DISPLAY_CODES } from '../finishVisuals';

const DISPLAY_KEYS: Record<DisplayCode, TranslationKey> = {
  'segment-led': 'display.segment',
  'dot-matrix': 'display.dot',
  'lcd-10': 'display.lcd',
};

function formatSpeed(value: number): string {
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
}

function ScheduleRow({
  label,
  name,
  code,
}: {
  label: string;
  name: string;
  code: string;
}): JSX.Element {
  return (
    <div className="schedule-row">
      <span className="spec-label">{label}</span>
      <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
        <span
          className="min-w-0 truncate text-[11.5px] leading-tight text-[var(--muted)]"
          title={name}
        >
          {name}
        </span>
        <span className="schedule-code" title={code}>
          {code}
        </span>
      </span>
    </div>
  );
}

export function SpecsTab(): JSX.Element {
  const t = useT();
  const locale = t.locale;
  const config = useAppStore((s) => s.config);
  const patchConfig = useAppStore((s) => s.patchConfig);

  const model = getModelById(config.modelId);
  const capacity = getCapacitySpec(config.modelId, config.capacityId);
  const modelName = t(config.modelId === 'sjec-m300' ? 'model.m300' : 'model.m670');
  const series = localized(locale, model.series_en, model.series_id);
  const drive = localizeDrive(model.drive, locale);
  const controller = localizeController(model.controller, locale);

  const wallLabel = (code: string) =>
    pickLabel(getWallFinish(code), locale, code);
  const ceiling = getCeilingFinish(config.ceiling);
  const floor = getFloorFinish(config.floor);
  const handrail = getHandrailFinish(config.handrail);
  const cop = getCopFinish(config.cop);
  const button = getButtonFinish(config.button);
  const door = getDoorFinish(config.doorType);

  const doorName = door
    ? pickLabel(door, locale, config.doorType)
    : config.doorType;

  const techCards = [
    {
      id: 'gearless',
      icon: Settings,
      title: t('specs.tech.gearless.title'),
      desc: t('specs.tech.gearless.desc'),
    },
    {
      id: 'ncurve',
      icon: Activity,
      title: t('specs.tech.ncurve.title'),
      desc: t('specs.tech.ncurve.desc'),
    },
    {
      id: 'regen',
      icon: Zap,
      title: t('specs.tech.regen.title'),
      desc: t('specs.tech.regen.desc'),
    },
    {
      id: 'safety',
      icon: ShieldCheck,
      title: t('specs.tech.safety.title'),
      desc: t('specs.tech.safety.desc'),
    },
  ];

  const credentials = [
    {
      value: t('specs.credUnitsValue'),
      label: t('specs.credUnitsLabel'),
      compact: false,
    },
    {
      value: t('specs.credProvincesValue'),
      label: t('specs.credProvincesLabel'),
      compact: false,
    },
    {
      value: t('specs.credCitiesValue'),
      label: t('specs.credCitiesLabel'),
      compact: false,
    },
    {
      value: t('specs.credProjectValue'),
      label: t('specs.credProjectLabel'),
      compact: true,
    },
  ];

  return (
    <div>
      <DockSectionHeader
        eyebrow={t('specs.eyebrow')}
        title={t('specs.title')}
        desc={t('specs.desc')}
      />

      <div className="space-y-4">
        {/* Model, drive & speed */}
        <section aria-label={t('specs.envelopeTitle')}>
          <div className="spec-card">
            <SpecRow label={t('specs.model')}>{modelName}</SpecRow>
            <SpecRow label={t('specs.series')}>{series}</SpecRow>
            <SpecRow label={t('specs.drive')}>{drive}</SpecRow>
            <SpecRow label={t('specs.controller')}>{controller}</SpecRow>
            <SpecRow label={t('specs.certifications')}>
              {model.certifications.length
                ? model.certifications.join(' · ')
                : '—'}
            </SpecRow>
            <SpecRow label={t('specs.standardArd')}>
              {model.standard_ard ? t('specs.included') : t('specs.optional')}
            </SpecRow>

            <div className="pt-2.5">
              <div className="group-label mb-1.5">
                <span className="group-label-title">{t('specs.speed')}</span>
                <span className="group-label-value">
                  {formatSpeed(config.speedMs)} {t('specs.speedUnit')}
                </span>
              </div>
              <div
                className="grid gap-1"
                role="group"
                aria-label={t('specs.speed')}
                style={{
                  gridTemplateColumns: 'repeat(auto-fit, minmax(46px, 1fr))',
                }}
              >
                {model.speed_options_ms.map((speed) => {
                  const active = Math.abs(config.speedMs - speed) < 0.001;
                  return (
                    <button
                      key={speed}
                      type="button"
                      data-testid={`speed-${speed}`}
                      aria-pressed={active}
                      onClick={() =>
                        patchConfig({
                          speedMs: speed,
                          presetId: config.presetId,
                        })
                      }
                      className="segmented-item"
                    >
                      <span className="font-mono text-[11.5px] font-semibold leading-none">
                        {formatSpeed(speed)}
                      </span>
                      <span className="text-[10.5px] leading-none">
                        {t('specs.speedUnit')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Architectural envelope */}
        <section aria-label={t('specs.envelopeTitle')}>
          <h4 className="ui-eyebrow mb-2 text-[var(--ink-2)]">
            {t('specs.envelopeTitle')}
          </h4>
          <div className="spec-card">
            <SpecRow label={t('specs.capacity')}>
              {capacity.load_kg} kg ·{' '}
              {t('capacity.persons', { n: capacity.persons })}
            </SpecRow>
            <SpecRow label={t('specs.carInterior')} mono>
              {capacity.car_w_mm} × {capacity.car_d_mm} × {capacity.car_h_mm}{' '}
              mm
            </SpecRow>
            <SpecRow label={t('specs.doorOpening')} mono>
              {capacity.door_w_mm} × {capacity.door_h_mm} mm
            </SpecRow>
            <SpecRow label={t('specs.shaft')} mono>
              {capacity.shaft_w_mm} × {capacity.shaft_d_mm} mm
            </SpecRow>
            <SpecRow label={t('specs.pit')} mono>
              {capacity.pit_mm} mm
            </SpecRow>
            <SpecRow label={t('specs.overhead')} mono>
              {capacity.overhead_mm} mm
            </SpecRow>
            <SpecRow label={t('specs.maxTravel')} mono>
              {model.max_travel_m} m
            </SpecRow>
          </div>
        </section>

        {/* Finish schedule */}
        <section aria-label={t('specs.finishTitle')}>
          <h4 className="ui-eyebrow mb-2 text-[var(--ink-2)]">
            {t('specs.finishTitle')}
          </h4>
          <div className="spec-card">
            <ScheduleRow
              label={t('specs.schedule.sideWall')}
              name={wallLabel(config.sideWall)}
              code={config.sideWall}
            />
            <ScheduleRow
              label={t('specs.schedule.rearWall')}
              name={wallLabel(config.rearWall)}
              code={config.rearWall}
            />
            <ScheduleRow
              label={t('specs.schedule.frontReturn')}
              name={wallLabel(config.frontReturn)}
              code={config.frontReturn}
            />
            <ScheduleRow
              label={t('specs.schedule.doorFinish')}
              name={wallLabel(config.doorFinish)}
              code={config.doorFinish}
            />
            <ScheduleRow
              label={t('specs.schedule.ceiling')}
              name={pickLabel(ceiling, locale, config.ceiling)}
              code={ceiling.code}
            />
            <ScheduleRow
              label={t('specs.schedule.floor')}
              name={pickLabel(floor, locale, config.floor)}
              code={floor.code}
            />
            <ScheduleRow
              label={t('specs.schedule.handrail')}
              name={pickLabel(handrail, locale, config.handrail)}
              code={handrail.code}
            />
            <ScheduleRow
              label={t('specs.schedule.cop')}
              name={cop ? pickLabel(cop, locale, config.cop) : config.cop}
              code={config.cop}
            />
            <ScheduleRow
              label={t('specs.schedule.display')}
              name={t(DISPLAY_KEYS[config.display])}
              code={DISPLAY_CODES[config.display]}
            />
            <ScheduleRow
              label={t('specs.schedule.button')}
              name={
                button
                  ? pickLabel(button, locale, config.button)
                  : config.button
              }
              code={config.button}
            />
            <ScheduleRow
              label={t('specs.schedule.doorType')}
              name={doorName}
              code={config.doorType}
            />
            <ScheduleRow
              label={t('specs.schedule.cd400')}
              name={
                config.auxiliaryDisabilityCop
                  ? t('common.on')
                  : t('common.off')
              }
              code={t('fixtures.cd400Badge')}
            />
          </div>
        </section>

        {/* SJEC core technology */}
        <section aria-label={t('specs.techTitle')}>
          <h4 className="ui-eyebrow mb-2 text-[var(--ink-2)]">
            {t('specs.techTitle')}
          </h4>
          <div className="grid grid-cols-2 gap-1.5">
            {techCards.map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.id} className="tech-card">
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-7 w-7 flex-none items-center justify-center rounded-md border border-[var(--hairline)] bg-[var(--panel-soft)] text-[var(--ink-2)]"
                      aria-hidden="true"
                    >
                      <Icon size={14} strokeWidth={1.9} />
                    </span>
                    <span className="text-[13px] font-semibold leading-tight tracking-[-0.01em] text-[var(--ink)]">
                      {card.title}
                    </span>
                  </div>
                  <p className="text-[12px] leading-[1.5] text-[var(--muted)]">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* PT Prawita Karya credentials */}
        <section
          className="rounded-xl border border-[var(--hairline)] bg-[var(--panel-soft)] p-3"
          aria-label={t('specs.credTitle')}
        >
          <div className="flex items-center gap-2">
            <Building2
              size={14}
              strokeWidth={1.9}
              className="text-[var(--ink-2)]"
              aria-hidden="true"
            />
            <h4 className="ui-eyebrow text-[var(--ink-2)]">
              {t('specs.credTitle')}
            </h4>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
            {credentials.map((stat) => (
              <div key={stat.label} className="cred-stat">
                <span
                  className={`ui-num font-semibold tracking-[-0.02em] text-[var(--ink)] ${
                    stat.compact
                      ? 'text-[13.5px] leading-tight'
                      : 'text-[18px] leading-none'
                  }`}
                >
                  {stat.value}
                </span>
                <span className="text-[10.5px] font-semibold uppercase leading-snug tracking-[0.06em] text-[var(--muted)]">
                  {stat.label}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
