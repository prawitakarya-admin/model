import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useAppStore } from '../../store/useAppStore';
import type { SimMode } from '../../types/sjec';
import { ArdSequence } from './ArdSequence';
import { SeismicSequence } from './SeismicSequence';

/** Frozen contract: every simulation runs exactly 8.0 s of phase 0 → 1. */
const SIM_MS = 8000;
/** External-reset / scrub deadband, expressed in wall-ms (0.25 s). */
const RESYNC_DEADBAND_MS = 250;

interface DriveState {
  mode: SimMode;
  /** Wall-clock anchor: phase = (performance.now() − startedAt) / SIM_MS. */
  startedAt: number;
  /** Last phase we published, to detect external store changes. */
  lastPublished: number;
}

/**
 * Deterministic simulation clock (Pass-2 contract §5), WALL-CLOCK driven.
 *
 * - Phase advances on performance.now(), so 0 → 1 completes in exactly 8.0
 *   real seconds at any frame rate (headless SwiftShader at 1–2 fps included).
 *   At 60 fps the steps are small and smooth for per-frame sequence refs.
 * - Invalidates every active frame (frameloop is "demand"); once phase lands
 *   exactly on 1 it stops — zero invalidations while idle or finished.
 * - Resyncs on mode change, external reset/scrub (0.25 s deadband vs the
 *   store's <0.002 dedupe) and on remount with a phase already > 0.
 * - Never mutates the global `doorOpen`; door behavior is derived locally by
 *   DoorAssembly from simMode/simPhase.
 */
export function SimController(): null {
  const simMode = useAppStore((s) => s.simMode);
  const invalidate = useThree((s) => s.invalidate);

  // Lazy init from the live store so a remount mid-simulation resumes cleanly.
  const drive = useRef<DriveState | null>(null);
  if (drive.current === null) {
    const s = useAppStore.getState();
    drive.current = {
      mode: s.simMode,
      startedAt: s.simMode === 'idle' ? 0 : performance.now() - s.simPhase * SIM_MS,
      lastPublished: s.simPhase,
    };
  }

  // Anchor the wall clock at React commit (a few ms after setSimMode), NOT at
  // the first rendered frame — under SwiftShader the first sim frame can stall
  // seconds on shader compilation, and the 8 s must count from mode change.
  // Also kicks the demand loop once (single shot, never an idle loop).
  useEffect(() => {
    const r = drive.current;
    if (!r) return;
    const s = useAppStore.getState();
    if (s.simMode === 'idle') {
      r.mode = 'idle';
      r.startedAt = 0;
      r.lastPublished = 0;
      return;
    }
    if (r.mode !== s.simMode) {
      r.mode = s.simMode;
      r.startedAt = performance.now() - s.simPhase * SIM_MS;
      r.lastPublished = s.simPhase;
    }
    if (s.simPhase < 0.02) {
      // Publish an immediate first tick at commit (kept consistent with the
      // wall-clock anchor) so the HUD progress rail responds even when the
      // first sim frame stalls on shader compilation (software GL).
      r.startedAt = performance.now() - 0.02 * SIM_MS;
      s.setSimPhase(0.02);
      r.lastPublished = 0.02;
    }
    if (useAppStore.getState().simPhase < 1) invalidate();
  }, [simMode, invalidate]);

  useFrame(() => {
    const { simMode: mode, simPhase: phase, setSimPhase } = useAppStore.getState();
    const r = drive.current;
    if (!r) return;

    if (mode === 'idle') {
      r.mode = mode;
      r.startedAt = 0;
      r.lastPublished = 0;
      return; // idle → zero invalidations
    }

    const now = performance.now();
    if (r.mode !== mode) {
      // New simulation (setSimMode resets phase to 0) or first active frame.
      r.mode = mode;
      r.startedAt = now - phase * SIM_MS;
      r.lastPublished = phase;
    } else if (Math.abs(phase - r.lastPublished) * SIM_MS > RESYNC_DEADBAND_MS) {
      // External reset / scrub: the store moved without us. Comparing against
      // our last publish (not wall elapsed) keeps the deadband immune to the
      // store's dedupe lag and to coarse publish cadence at low fps.
      r.startedAt = now - phase * SIM_MS;
      r.lastPublished = phase;
    }

    if (phase >= 1) return; // complete → hold final state, no invalidation

    const raw = (now - r.startedAt) / SIM_MS;
    // Cap intermediate publishes below 1 so the final step always clears the
    // store's < 0.002 dedupe threshold and lands exactly on 1.
    const next = raw >= 1 ? 1 : Math.min(raw, 0.9975);
    if (next !== phase) {
      setSimPhase(next);
      r.lastPublished = next;
    }
    invalidate();
  });

  // Contract §5 freezes the `(): null` signature; the sequence elements are
  // mounted internally, so the cast keeps the frozen type surface intact.
  return (
    simMode === 'ard' ? <ArdSequence /> : simMode === 'seismic' ? <SeismicSequence /> : null
  ) as unknown as null;
}
