import { useEffect } from 'react';
import { StudioCanvas } from './scene/StudioCanvas';
import { AppShell } from './ui/AppShell';
import { useAppStore } from './store/useAppStore';
import { CAMERA_PRESETS } from './data/catalog';

const CAMERA_KEYS = ['1', '2', '3', '4', '5'] as const;

export default function App() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      const store = useAppStore.getState();
      if (key === 'h') {
        store.togglePresentationMode();
        return;
      }
      const camIndex = CAMERA_KEYS.indexOf(key as (typeof CAMERA_KEYS)[number]);
      if (camIndex >= 0) {
        const preset = CAMERA_PRESETS[camIndex];
        if (preset) store.setCameraPreset(preset.id);
        return;
      }
      if (key === 't') {
        store.setStudioTheme(store.studioTheme === 'gallery-light' ? 'boardroom-dark' : 'gallery-light');
        return;
      }
      if (key === 'd') {
        store.toggleDoorOpen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <AppShell>
      <StudioCanvas />
    </AppShell>
  );
}
