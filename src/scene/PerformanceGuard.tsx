import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

export function PerformanceGuard(): null {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const setDpr = useThree((s) => s.setDpr);
  const compiled = useRef(false);
  const frames = useRef(0);
  const slow = useRef(0);
  const downgraded = useRef(false);

  useEffect(() => {
    if (compiled.current) return;
    compiled.current = true;
    try {
      gl.compile(scene, camera);
    } catch {
      /* ignore prewarm issues */
    }
  }, [gl, scene, camera]);

  useFrame((_, delta) => {
    if (downgraded.current) return;
    frames.current += 1;
    if (frames.current < 18) return;
    if (delta > 0.022) slow.current += 1;
    if (frames.current > 90) {
      if (slow.current > frames.current * 0.45) {
        downgraded.current = true;
        setDpr(1);
      } else {
        downgraded.current = true;
      }
    }
  });

  return null;
}
