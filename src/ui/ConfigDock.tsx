import type * as React from 'react';
import type { JSX } from 'react';
import { useEffect, useRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Check,
  ClipboardList,
  Layers,
  LayoutGrid,
  Lightbulb,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Scan,
  SlidersHorizontal,
} from 'lucide-react';
import {
  USE_CASE_PRESETS,
  getModelById,
} from '../data/catalog';
import type { TranslationKey } from '../i18n/translations';
import { localized, useT } from '../i18n/translations';
import { useAppStore } from '../store/useAppStore';
import type { UseCaseId } from '../types/sjec';
import { EmbedControls } from './EmbedControls';
import { HotspotDrawer } from './HotspotDrawer';
import { CeilingFloorTab } from './tabs/CeilingFloorTab';
import { EscalatorTab } from './tabs/EscalatorTab';
import { FixturesTab } from './tabs/FixturesTab';
import { PresetsTab } from './tabs/PresetsTab';
import { SpecsTab } from './tabs/SpecsTab';
import { WallsTab } from './tabs/WallsTab';
import { useUiStore } from './useUiStore';
import type { DockTab } from './useUiStore';

const DOCK_USE_CASES: UseCaseId[] = [
  'office',
  'mall',
  'hospital',
  'hotel',
  'studio',
];

const TABS: {
  id: DockTab;
  icon: LucideIcon;
  labelKey: TranslationKey;
  testId: string;
}[] = [
  { id: 'presets', icon: LayoutGrid, labelKey: 'tab.presets', testId: 'tab-presets' },
  { id: 'walls', icon: Layers, labelKey: 'tab.walls', testId: 'tab-walls' },
  {
    id: 'ceiling-floor',
    icon: Lightbulb,
    labelKey: 'tab.ceilingFloor',
    testId: 'tab-ceiling-floor',
  },
  {
    id: 'fixtures',
    icon: SlidersHorizontal,
    labelKey: 'tab.fixtures',
    testId: 'tab-fixtures',
  },
  { id: 'specs', icon: ClipboardList, labelKey: 'tab.specs', testId: 'tab-specs' },
];

export function ConfigDock(): JSX.Element | null {
  const t = useT();
  const locale = t.locale;

  const config = useAppStore((s) => s.config);
  const embedMode = useAppStore((s) => s.embedMode);
  const applyPreset = useAppStore((s) => s.applyPreset);
  const productMode = useAppStore((s) => s.productMode);
  const activeHotspot = useAppStore((s) => s.activeHotspot);
  const escalatorModelId = useAppStore((s) => s.escalatorConfig.modelId);
  const experienceMode = useAppStore((s) => s.experienceMode);
  const useCase = useAppStore((s) => s.useCase);
  const selectUseCase = useAppStore((s) => s.selectUseCase);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const setXrayMode = useAppStore((s) => s.setXrayMode);

  const dockOpen = useUiStore((s) => s.dockOpen);
  const activeTab = useUiStore((s) => s.activeTab);
  const lastPresetId = useUiStore((s) => s.lastPresetId);
  const setDockOpen = useUiStore((s) => s.setDockOpen);
  const setActiveTab = useUiStore((s) => s.setActiveTab);

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeTab !== 'presets' && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  // Fresh scroll position whenever the dock swaps product or hotspot context.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [productMode, activeHotspot]);

  // A hotspot selected from the 3D scene must always land in an open dock.
  useEffect(() => {
    if (activeHotspot !== null) setDockOpen(true);
  }, [activeHotspot, setDockOpen]);

  useEffect(() => {
    if (config.presetId) useUiStore.getState().setLastPresetId(config.presetId);
  }, [config.presetId]);

  const isHotspot = activeHotspot !== null;
  const isEscalator = productMode === 'escalator';
  const showElevatorTabs = !isHotspot && !isEscalator;

  const model = getModelById(config.modelId);
  const modelShort =
    config.modelId === 'sjec-m300' ? t('model.m300') : t('model.m670');
  const series = localized(locale, model.series_en, model.series_id);
  const eyebrowModel = isEscalator ? escalatorModelId : modelShort;
  const eyebrowTitle = isEscalator
    ? escalatorModelId
    : `${modelShort} — ${series}`;
  const dockTitle = isHotspot
    ? t('dock.hotspotTitle')
    : isEscalator
      ? t('esc.tabTitle')
      : t('dock.title');
  const panelId = isHotspot
    ? 'dock-panel-hotspot'
    : isEscalator
      ? 'dock-panel-escalator'
      : `dock-panel-${activeTab}`;

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TABS.length - 1;
    }
    if (nextIndex === null) return;

    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  if (experienceMode === 'guided' && !embedMode) {
    return null;
  }

  if (!dockOpen) {
    return (
      <div className="pointer-events-none absolute right-3 top-1/2 z-30 -translate-y-1/2">
        <button
          type="button"
          data-testid="dock-reopen"
          aria-label={t('dock.expand')}
          title={t('dock.expand')}
          onClick={() => setDockOpen(true)}
          className="ui-panel pointer-events-auto flex flex-col items-center gap-2 rounded-xl px-2 py-3 text-[var(--ink-2)] transition-colors hover:text-[var(--ink)]"
        >
          <PanelRightOpen size={16} strokeWidth={1.9} aria-hidden="true" />
          <span className="dock-reopen font-bold uppercase">
            {t('dock.short')}
          </span>
        </button>
      </div>
    );
  }

  return (
    <aside
      className="config-dock ui-panel animate-dock-in pointer-events-auto flex flex-col"
      data-testid="config-dock"
      aria-label={dockTitle}
    >
      <header className="flex items-start gap-2 px-3 pb-2.5 pt-3">
        <div className="min-w-0 flex-1">
          <p
            className="ui-eyebrow"
            title={eyebrowTitle}
          >
            SJEC · {eyebrowModel}
          </p>
          <div className="mt-1 flex min-w-0 items-center gap-2">
            <h2 className="text-[15px] font-semibold leading-tight tracking-[-0.02em] text-[var(--ink)]">
              {dockTitle}
            </h2>
            {showElevatorTabs && config.presetId ? (
              <span className="series-pill flex-none">
                <span>{config.presetId}</span>
              </span>
            ) : null}
          </div>
          {showElevatorTabs && !config.presetId ? (
            <button
              type="button"
              data-testid="revert-preset"
              onClick={() => applyPreset(lastPresetId)}
              title={t('dock.revert', { id: lastPresetId })}
              className="revert-btn mt-1.5"
            >
              <RotateCcw size={12} strokeWidth={2} aria-hidden="true" />
              <span>{t('dock.revert', { id: lastPresetId })}</span>
            </button>
          ) : null}
        </div>
        <button
          type="button"
          data-testid="dock-xray-toggle"
          aria-label={t('xray.aria')}
          aria-pressed={xrayMode}
          title={t('xray.toggle')}
          onClick={() => setXrayMode(!xrayMode)}
          className="control-btn is-state icon-btn flex-none"
        >
          <Scan size={16} strokeWidth={1.9} aria-hidden="true" />
        </button>
        <button
          type="button"
          data-testid="dock-collapse"
          aria-label={t('dock.collapse')}
          title={t('dock.collapse')}
          onClick={() => setDockOpen(false)}
          className="control-btn is-quiet icon-btn flex-none"
        >
          <PanelRightClose size={17} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </header>

      {embedMode ? <EmbedControls /> : null}

      <div
        className="dock-env"
        role="group"
        aria-label={t('dock.envAria')}
      >
        <span className="ui-eyebrow dock-env-label">
          {t('dock.useCase')}
        </span>
        <div className="dock-env-grid">
          {DOCK_USE_CASES.map((id) => {
            const active = useCase === id;
            const label =
              id === 'studio'
                ? t('dock.studio')
                : localized(
                    locale,
                    USE_CASE_PRESETS[id].title.en,
                    USE_CASE_PRESETS[id].title.id,
                  );
            return (
              <button
                key={id}
                type="button"
                data-testid={`dock-usecase-${id}`}
                aria-pressed={active}
                onClick={() => selectUseCase(id)}
                className="dock-env-btn"
              >
                {active ? (
                  <Check size={12} strokeWidth={2.6} aria-hidden="true" />
                ) : null}
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {showElevatorTabs ? (
      <div
        className="dock-tabs"
        role="tablist"
        aria-label={t('dock.tabsAria')}
      >
        {TABS.map((tab, index) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              id={`dock-tab-${tab.id}`}
              type="button"
              role="tab"
              data-testid={tab.testId}
              aria-selected={active}
              aria-controls={`dock-panel-${tab.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className="dock-tab"
            >
              <Icon
                size={16}
                strokeWidth={active ? 2.1 : 1.7}
                aria-hidden="true"
              />
              <span>{t(tab.labelKey)}</span>
            </button>
          );
        })}
      </div>
      ) : null}

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          id={panelId}
          role={showElevatorTabs ? 'tabpanel' : 'region'}
          aria-labelledby={
            showElevatorTabs ? `dock-tab-${activeTab}` : undefined
          }
          aria-label={showElevatorTabs ? undefined : dockTitle}
          tabIndex={0}
          className="config-dock-scroll h-full overflow-y-auto px-3 pb-5 pt-3.5"
        >
          {isHotspot ? (
            <div key={`hotspot-${activeHotspot}`} className="animate-tab-in">
              <HotspotDrawer />
            </div>
          ) : isEscalator ? (
            <div key="escalator" className="animate-tab-in">
              <EscalatorTab />
            </div>
          ) : (
            <div key={activeTab} className="animate-tab-in">
              {activeTab === 'presets' ? <PresetsTab /> : null}
              {activeTab === 'walls' ? <WallsTab /> : null}
              {activeTab === 'ceiling-floor' ? <CeilingFloorTab /> : null}
              {activeTab === 'fixtures' ? <FixturesTab /> : null}
              {activeTab === 'specs' ? <SpecsTab /> : null}
            </div>
          )}
        </div>
        <div className="dock-edge-fade dock-edge-fade--top" aria-hidden="true" />
        <div
          className="dock-edge-fade dock-edge-fade--bottom"
          aria-hidden="true"
        />
      </div>
    </aside>
  );
}
