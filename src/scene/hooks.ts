import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { getCapacitySpec } from '../data/catalog';
import type { CapacitySpec } from '../data/catalog';
import { useAppStore } from '../store/useAppStore';

export interface CabinDims {
  W: number;
  D: number;
  H: number;
  doorW: number;
  doorH: number;
  spec: CapacitySpec;
}

/** Live millimeter-accurate cabin dimensions (1 unit = 1 m). */
export function useCabinDims(): CabinDims {
  const modelId = useAppStore((s) => s.config.modelId);
  const capacityId = useAppStore((s) => s.config.capacityId);
  return useMemo(() => {
    const spec = getCapacitySpec(modelId, capacityId);
    return {
      W: spec.car_w_mm / 1000,
      D: spec.car_d_mm / 1000,
      H: spec.car_h_mm / 1000,
      doorW: Math.min(spec.door_w_mm / 1000, spec.car_w_mm / 1000 - 0.12),
      doorH: Math.min(spec.door_h_mm / 1000, spec.car_h_mm / 1000 - 0.08),
      spec,
    };
  }, [modelId, capacityId]);
}

/** Demand frameloop: any store mutation must wake the renderer. */
export function useInvalidateOnStoreChange(): void {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => useAppStore.subscribe(() => invalidate()), [invalidate]);
}

/** Memoized disposable resource; previous value is disposed on change/unmount. */
export function useDisposable<T extends { dispose: () => void }>(factory: () => T, deps: unknown[]): T {
  const value = useMemo(factory, deps);
  useEffect(() => () => value.dispose(), [value]);
  return value;
}

/** Memoized list of disposable resources. */
export function useDisposableList<T extends { dispose: () => void }>(
  factory: () => T[],
  deps: unknown[],
): T[] {
  const value = useMemo(factory, deps);
  useEffect(() => () => value.forEach((v) => v.dispose()), [value]);
  return value;
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
