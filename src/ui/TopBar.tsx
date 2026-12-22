import type * as React from 'react';
import type { JSX } from 'react';
import { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  DoorClosed,
  DoorOpen,
  Maximize2,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Sun,
  Users,
} from 'lucide-react';
import { getCapacitySpec, getModelById, passengerModels } from '../data/catalog';
import { localized, useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import { LocaleSwitch } from './LocaleSwitch';
import { ModeSwitch } from './ModeSwitch';
import { useUiStore } from './useUiStore';

export function TopBar(): JSX.Element {
  const t = useT();
  const locale = t.locale;

  const config = useAppStore((s) => s.config);
  const studioTheme = useAppStore((s) => s.studioTheme);
  const doorOpen = useAppStore((s) => s.doorOpen);
  const productMode = useAppStore((s) => s.productMode);
  const crowdEnabled = useAppStore((s) => s.crowdEnabled);
  const experienceMode = useAppStore((s) => s.experienceMode);

  const setStudioTheme = useAppStore((s) => s.setStudioTheme);
  const toggleDoorOpen = useAppStore((s) => s.toggleDoorOpen);
  const setPresentationMode = useAppStore((s) => s.setPresentationMode);
  const setModel = useAppStore((s) => s.setModel);
  const setCapacity = useAppStore((s) => s.setCapacity);
  const setCrowdEnabled = useAppStore((s) => s.setCrowdEnabled);
  const setExperienceMode = useAppStore((s) => s.setExperienceMode);

  const dockOpen = useUiStore((s) => s.dockOpen);
  const toggleDock = useUiStore((s) => s.toggleDock);

  const [capacityOpen, setCapacityOpen] = useState(false);
  const capacityRef = useRef<HTMLDivElement>(null);
  const capacityTriggerRef = useRef<HTMLButtonElement>(null);
  const capacityOptionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const model = getModelById(config.modelId);
  const capacity = getCapacitySpec(config.modelId, config.capacityId);
  const modelBadge = t(
    config.modelId === 'sjec-m300' ? 'model.m300' : 'model.m670',
  );
  const series = localized(locale, model.series_en, model.series_id);

  useEffect(() => {
    if (!capacityOpen) return;

    const selectedIndex = model.capacities.findIndex(
      (item) => item.id === capacity.id,
    );
    const focusTarget =
      capacityOptionRefs.current[selectedIndex >= 0 ? selectedIndex : 0] ??
      capacityOptionRefs.current[0];
    focusTarget?.focus();

    const handlePointerDown = (event: PointerEvent) => {
      if (
        capacityRef.current &&
        !capacityRef.current.contains(event.target as Node)
      ) {
        setCapacityOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setCapacityOpen(false);
        capacityTriggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capacityOpen]);

  const closeCapacityMenu = (returnFocus: boolean) => {
    setCapacityOpen(false);
    if (returnFocus) {
      window.requestAnimationFrame(() => capacityTriggerRef.current?.focus());
    }
  };

  const handleOptionKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const count = model.capacities.length;
    if (count === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      capacityOptionRefs.current[(index + 1) % count]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      capacityOptionRefs.current[(index - 1 + count) % count]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      capacityOptionRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      capacityOptionRefs.current[count - 1]?.focus();
    } else if (event.key === 'Tab') {
      setCapacityOpen(false);
    }
  };

  const isLight = studioTheme === 'gallery-light';
  const themeLabel = isLight ? t('theme.gallery') : t('theme.boardroom');
  const themeAction = isLight
    ? t('theme.switchToBoardroom')
    : t('theme.switchToGallery');
  const ThemeIcon = isLight ? Sun : Moon;

  const doorStateLabel = doorOpen ? t('door.labelOpen') : t('door.labelClosed');
  const doorActionLabel = doorOpen ? t('door.actionOpen') : t('door.actionClose');

  return (
    <header className="pointer-events-none absolute inset-x-3 top-3 z-40">
      <div className="ui-panel topbar pointer-events-auto flex h-[56px] items-center gap-2 px-2.5">
        {/* Brand lockup */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="brand-mark" aria-hidden="true">
            <span className="brand-door" />
            <span className="brand-seam" />
            <span className="brand-door" />
          </span>
          <div className="min-w-0 leading-none topbar-brand-text">
            <h1 className="flex items-baseline gap-1.5 whitespace-nowrap font-semibold text-[var(--ink)]">
              <span className="text-[14px] tracking-[-0.025em]">
                PT Prawita Karya
              </span>
              <span
                className="text-[12px] font-medium text-[var(--muted)]"
                aria-hidden="true"
              >
                ×
              </span>
              <span className="font-mono text-[11.5px] font-bold tracking-[0.1em]">
                SJEC
              </span>
            </h1>
            <p className="topbar-brand-sub mt-1 text-[11px] font-semibold uppercase leading-none tracking-[0.042em] text-[var(--muted)]">
              {t('brand.subtitle')}
            </p>
          </div>
        </div>

        {/* Product mode · model & capacity (elevator only) */}
        <div
          className="flex flex-none items-center gap-2"
          role="group"
          aria-label={t('topbar.controlsAria')}
        >
          <ModeSwitch />

          {productMode === 'elevator' ? (
            <div
              className="model-rail topbar-model-rail"
              role="group"
              aria-label={t('model.label')}
            >
              {passengerModels.map((item) => {
                const active = config.modelId === item.id;
                const label = t(
                  item.id === 'sjec-m300' ? 'model.m300' : 'model.m670',
                );
                const itemSeries = localized(
                  locale,
                  item.series_en,
                  item.series_id,
                );
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`model-${item.id}`}
                    aria-pressed={active}
                    title={`${label} — ${itemSeries}`}
                    onClick={() => {
                      setModel(item.id);
                      setCapacityOpen(false);
                    }}
                    className="model-btn"
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          ) : null}

          {productMode === 'elevator' ? (
            <div ref={capacityRef} className="relative">
              <button
                ref={capacityTriggerRef}
                type="button"
                data-testid="capacity-dropdown"
                aria-haspopup="listbox"
                aria-expanded={capacityOpen}
                aria-controls="capacity-listbox"
                aria-label={t('capacity.selectAria')}
                title={`${t('capacity.selectAria')} — ${modelBadge} · ${series}`}
                onClick={() => setCapacityOpen((open) => !open)}
                onKeyDown={(event) => {
                  if (
                    !capacityOpen &&
                    (event.key === 'ArrowDown' || event.key === 'ArrowUp')
                  ) {
                    event.preventDefault();
                    setCapacityOpen(true);
                  }
                }}
                className="control-btn capacity-trigger"
              >
                <Users size={14} strokeWidth={1.9} aria-hidden="true" />
                <span className="font-mono text-[11.5px] font-semibold tracking-[-0.01em] text-[var(--ink)]">
                  {capacity.load_kg} kg
                </span>
                <span className="hidden text-[11px] font-medium text-[var(--muted)] 2xl:inline">
                  {capacity.car_w_mm}×{capacity.car_d_mm} mm
                </span>
                <ChevronDown
                  size={14}
                  strokeWidth={2}
                  aria-hidden="true"
                  className={`text-[var(--muted)] transition-transform duration-200 ${
                    capacityOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {capacityOpen ? (
                <div
                  id="capacity-listbox"
                  className="ui-panel capacity-menu animate-pop-in absolute left-1/2 top-[calc(100%+8px)] z-50 w-[310px] -translate-x-1/2 p-1.5"
                  role="listbox"
                  aria-label={t('capacity.label')}
                >
                  <div className="flex items-center justify-between gap-2 px-2 pb-1.5 pt-1">
                    <span
                      className="ui-eyebrow min-w-0 leading-tight"
                      title={`${modelBadge} — ${series}`}
                    >
                      {modelBadge} · {series}
                    </span>
                    <span className="ui-eyebrow flex-none">
                      {t('capacity.carDims')}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {model.capacities.map((spec, index) => {
                      const selected = spec.id === capacity.id;
                      return (
                        <button
                          key={spec.id}
                          ref={(node) => {
                            capacityOptionRefs.current[index] = node;
                          }}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          tabIndex={selected ? 0 : -1}
                          data-testid={`capacity-${spec.id}`}
                          onClick={() => {
                            setCapacity(spec.id);
                            closeCapacityMenu(true);
                          }}
                          onKeyDown={(event) =>
                            handleOptionKeyDown(event, index)
                          }
                          className="capacity-option"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block font-mono text-[12px] font-semibold leading-none tracking-[-0.01em] text-[var(--ink)]">
                              {spec.load_kg} kg
                              <span className="ml-1.5 font-sans text-[11px] font-medium tracking-normal text-[var(--muted)]">
                                · {t('capacity.persons', { n: spec.persons })}
                              </span>
                            </span>
                          </span>
                          <span className="ui-mono flex-none text-[11px] font-medium text-[var(--ink-2)]">
                            {spec.car_w_mm} × {spec.car_d_mm} mm
                          </span>
                          {selected ? (
                            <Check
                              size={14}
                              strokeWidth={2.4}
                              className="flex-none text-[var(--ink)]"
                              aria-hidden="true"
                            />
                          ) : (
                            <span
                              className="w-[14px] flex-none"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Utility controls */}
        <div className="flex flex-1 items-center justify-end gap-1">
          <button
            type="button"
            data-testid="crowd-toggle"
            aria-label={t('topbar.peopleAria')}
            aria-pressed={crowdEnabled}
            title={t('topbar.peopleAria')}
            onClick={() => setCrowdEnabled(!crowdEnabled)}
            className="control-btn is-state topbar-people"
          >
            {crowdEnabled ? (
              <Check size={13} strokeWidth={2.4} aria-hidden="true" />
            ) : (
              <Users size={15} strokeWidth={1.9} aria-hidden="true" />
            )}
            <span className="hidden xl:inline">{t('topbar.people')}</span>
          </button>

          <button
            type="button"
            data-testid="use-case-toggle"
            aria-label={t('topbar.useCaseAria')}
            title={t('topbar.useCaseAria')}
            onClick={() => {
              setCapacityOpen(false);
              useAppStore.setState({ showUseCaseOverlay: true });
            }}
            className="control-btn topbar-usecase"
          >
            <Building2 size={15} strokeWidth={1.9} aria-hidden="true" />
            <span>{t('topbar.useCase')}</span>
          </button>

          <div
            className="experience-switch"
            role="group"
            aria-label={t('experience.label')}
          >
            <button
              type="button"
              data-testid="experience-guided"
              aria-pressed={experienceMode === 'guided'}
              aria-label={t('experience.guidedAria')}
              title={t('experience.guidedAria')}
              onClick={() => setExperienceMode('guided')}
              className="experience-opt"
            >
              {experienceMode === 'guided' ? (
                <Check size={12} strokeWidth={2.6} aria-hidden="true" />
              ) : null}
              <span>{t('mode.guided')}</span>
            </button>
            <button
              type="button"
              data-testid="experience-engineer"
              aria-pressed={experienceMode === 'engineer'}
              aria-label={t('experience.engineerAria')}
              title={t('experience.engineerAria')}
              onClick={() => setExperienceMode('engineer')}
              className="experience-opt"
            >
              {experienceMode === 'engineer' ? (
                <Check size={12} strokeWidth={2.6} aria-hidden="true" />
              ) : null}
              <span>{t('mode.engineer')}</span>
            </button>
          </div>

          {productMode === 'elevator' ? (
            <button
              type="button"
              data-testid="door-toggle"
              aria-label={doorStateLabel}
              aria-pressed={doorOpen}
              title={doorActionLabel}
              onClick={toggleDoorOpen}
              className="control-btn is-state"
            >
              {doorOpen ? (
                <DoorOpen size={16} strokeWidth={1.9} aria-hidden="true" />
              ) : (
                <DoorClosed size={16} strokeWidth={1.9} aria-hidden="true" />
              )}
              <span className="hidden 2xl:inline">{doorStateLabel}</span>
            </button>
          ) : null}

          <button
            type="button"
            data-testid="theme-toggle"
            aria-label={themeLabel}
            aria-pressed={!isLight}
            title={themeAction}
            onClick={() =>
              setStudioTheme(isLight ? 'boardroom-dark' : 'gallery-light')
            }
            className="control-btn is-state"
          >
            <ThemeIcon size={16} strokeWidth={1.9} aria-hidden="true" />
            <span className="hidden 2xl:inline">{themeLabel}</span>
          </button>

          <LocaleSwitch />

          <span
            className="mx-0.5 h-4 w-px flex-none bg-[var(--hairline)]"
            aria-hidden="true"
          />

          <button
            type="button"
            data-testid="presentation-toggle"
            aria-label={t('presentation.enter')}
            title={t('presentation.hintShort')}
            onClick={() => setPresentationMode(true)}
            className="control-btn is-quiet icon-btn"
          >
            <Maximize2 size={16} strokeWidth={1.9} aria-hidden="true" />
          </button>

          {experienceMode === 'engineer' ? (
            <button
              type="button"
              data-testid="dock-toggle"
              aria-label={dockOpen ? t('dock.collapse') : t('dock.expand')}
              aria-expanded={dockOpen}
              title={dockOpen ? t('dock.collapse') : t('dock.expand')}
              onClick={toggleDock}
              className="control-btn is-quiet icon-btn"
            >
              {dockOpen ? (
                <PanelRightClose
                  size={17}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              ) : (
                <PanelRightOpen
                  size={17}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              )}
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
