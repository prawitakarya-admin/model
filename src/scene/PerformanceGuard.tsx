import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useAppStore } from '../store/useAppStore';

const SLOW_FRAME_MS = 22;
const SLOW_FRAME_SEC = SLOW_FRAME_MS / 1000;
const MIN_DPR = 1.0;
const DPR_STEP = 0.125;
const SLOW_STREAK = 8;

/**
 * Runtime guardian for the demand-rendered stage:
 * 1. Compiles every shader/program once on boot (gl.compile) so switching
 *    use cases / themes never triggers a mid-meeting shader-compile stutter.
 * 2. Watches active frame deltas and eases pixel ratio 1.5 → 1.0 in small
 *    steps only when sustained frame time exceeds 22 ms.
 * 3. Temporarily pauses the architectural crowd while the camera is in the
 *    macro `cop` / `buttons` inspection framings, restoring the user's prior
 *    crowd preference when leaving.
 */
export function PerformanceGuard(): null {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const setDpr = useThree((s) => s.setDpr);
  const invalidate = useThree((s) => s.invalidate);
  const focusTarget = useAppStore((s) => s.focusTarget);

  const compiled = useRef(false);
  const slowStreak = useRef(0);
  const pausedCrowd = useRef<boolean | null>(null);

  // 1) Pre-compile once on boot.
  useEffect(() => {
    if (compiled.current) return;
    compiled.current = true;
    try {
      gl.compile(scene, camera);
    } catch {
      // Non-fatal: renderer will still compile on first use.
    }
    invalidate();
  }, [gl, scene, camera, invalidate]);

  // 2) Adaptive DPR: only steps down after sustained slow active frames.
  useFrame((_, delta) => {
    // With frameloop="demand" an idle gap looks like a huge delta; ignore it.
    if (delta <= 0 || delta > 0.1) {
      slowStreak.current = 0;
      return;
    }
    if (delta > SLOW_FRAME_SEC) {
      slowStreak.current += 1;
      if (slowStreak.current < SLOW_STREAK) return;
      slowStreak.current = 0;
      const current = gl.getPixelRatio();
      if (current <= MIN_DPR + 0.001) return;
      const next = Math.max(MIN_DPR, Math.round((current - DPR_STEP) * 1000) / 1000);
      if (next < current) {
        setDpr(next);
        invalidate();
      }
    } else if (slowStreak.current > 0) {
      slowStreak.current -= 1;
    }
  });

  // 3) Macro inspection crowd pause + preference restore.
  useEffect(() => {
    const isMacro = focusTarget === 'buttons' || focusTarget === 'cop';
    if (isMacro) {
      if (pausedCrowd.current !== null) return;
      const current = useAppStore.getState().crowdEnabled;
      if (current) {
        pausedCrowd.current = true;
        useAppStore.getState().setCrowdEnabled(false);
      }
    } else if (pausedCrowd.current !== null) {
      const restore = pausedCrowd.current;
      pausedCrowd.current = null;
      if (restore) useAppStore.getState().setCrowdEnabled(true);
    }
  }, [focusTarget]);

  useEffect(
    () => () => {
      if (pausedCrowd.current) {
        pausedCrowd.current = null;
        useAppStore.getState().setCrowdEnabled(true);
      }
    },
    [],
  );

  return null;
}
