import { useEffect } from 'react';
import { StudioCanvas } from '../scene/StudioCanvas';
import { AppShell } from '../ui/AppShell';
import { useAppStore } from '../store/useAppStore';
import { ELEVATOR_CAMERA_IDS, ESCALATOR_CAMERA_IDS } from '../data/catalog';
import '../index.css';

const CAMERA_KEYS = ['1', '2', '3', '4', '5', '6'] as const;

function isTextInput(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    !!target.isContentEditable
  );
}

function isInteractive(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (isTextInput(target)) return true;
  const tag = target.tagName;
  if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return true;
  const role = target.getAttribute('role');
  return (
    role === 'button' ||
    role === 'tab' ||
    role === 'option' ||
    role === 'switch' ||
    role === 'checkbox' ||
    role === 'menuitem' ||
    role === 'slider'
  );
}

export default function Showroom() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      const store = useAppStore.getState();

      if (e.key === 'Escape') {
        if (store.showUseCaseOverlay) {
          store.dismissUseCasePicker();
        } else if (store.activeHotspot !== null) {
          store.selectHotspot(null);
        } else if (store.simMode !== 'idle') {
          store.setSimMode('idle');
        }
        return;
      }

      if (isTextInput(e.target)) return;

      if (key === 'h') {
        store.togglePresentationMode();
        return;
      }

      const camIndex = CAMERA_KEYS.indexOf(key as (typeof CAMERA_KEYS)[number]);
      if (camIndex >= 0) {
        if (store.productMode === 'escalator') {
          const escPreset = ESCALATOR_CAMERA_IDS[Math.min(camIndex, ESCALATOR_CAMERA_IDS.length - 1)];
          if (escPreset) store.setCameraPreset(escPreset);
        } else {
          const preset = ELEVATOR_CAMERA_IDS[camIndex];
          if (preset) store.setCameraPreset(preset);
        }
        return;
      }

      if (key === 't') {
        store.setStudioTheme(store.studioTheme === 'gallery-light' ? 'boardroom-dark' : 'gallery-light');
        return;
      }
      if (key === 'd') {
        store.toggleDoorOpen();
        return;
      }
      if (key === 'g') {
        store.setExperienceMode(store.experienceMode === 'guided' ? 'engineer' : 'guided');
        return;
      }
      if (key === 'x') {
        store.toggleXrayMode();
        return;
      }
      if (key === 'm') {
        store.setMechMotion(!store.mechMotion);
        return;
      }
      if (key === 'w') {
        store.setCrowdEnabled(!store.crowdEnabled);
        return;
      }
      if (key === 'e') {
        if (store.productCategory === 'elevator' || store.productCategory === 'observation' || store.productCategory === 'cargo') {
          store.setProductCategory('escalator');
        } else if (store.productCategory === 'escalator') {
          store.setProductCategory('conveyor');
        } else {
          store.setProductCategory('elevator');
        }
        return;
      }
      if (e.code === 'Space' || key === ' ') {
        if (!isInteractive(e.target)) {
          e.preventDefault();
          if (store.productMode === 'escalator') {
            if (store.productCategory === 'conveyor') store.toggleConveyorRunning();
            else store.toggleEscalatorRunning();
          } else {
            store.toggleDoorOpen();
          }
        }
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
