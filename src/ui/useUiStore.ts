import { create } from 'zustand';

export type DockTab = 'presets' | 'walls' | 'ceiling-floor' | 'fixtures' | 'specs';

interface UiState {
  dockOpen: boolean;
  activeTab: DockTab;
  lastPresetId: string;
  toggleDock: () => void;
  setDockOpen: (open: boolean) => void;
  setActiveTab: (tab: DockTab) => void;
  setLastPresetId: (presetId: string) => void;
}

export const useUiStore = create<UiState>((set) => ({
  dockOpen: true,
  activeTab: 'presets',
  lastPresetId: 'JC-002',
  toggleDock: () => set((s) => ({ dockOpen: !s.dockOpen })),
  setDockOpen: (dockOpen) => set({ dockOpen }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setLastPresetId: (lastPresetId) => set({ lastPresetId }),
}));
