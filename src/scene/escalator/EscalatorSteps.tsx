import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { EscalatorLayout } from './escalatorMath';

let treadTexture: THREE.CanvasTexture | null = null;
function getTreadTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (treadTexture) return treadTexture;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#8f9599';
  ctx.fillRect(0, 0, 256, 128);
  for (let x = 6; x < 256; x += 12) {
    ctx.fillStyle = 'rgba(35,38,40,0.55)';
    ctx.fillRect(x, 0, 3, 128);
    ctx.fillStyle = 'rgba(235,238,240,0.25)';
    ctx.fillRect(x + 3, 0, 2, 128);
  }
  for (let y = 0; y < 128; y += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  treadTexture = tex;
  return tex;
}

interface PathOut {
  z: number;
  y: number;
  rotX: number;
}

/** Writes into `out` to avoid per-frame allocations (demand frameloop rule). */
function pathPoint(s: number, layout: EscalatorLayout, out: PathOut): void {
  const { lowerLandingZ, inclineBottomZ, inclineTopZ, landingRunM, riseM, baseDeckY, isHorizontalWalk } = layout;
  const angleRad = (layout.angleDeg * Math.PI) / 180;
  if (isHorizontalWalk) {
    out.z = lowerLandingZ - Math.max(0, Math.min(layout.lengthM, s));
    out.y = baseDeckY;
    out.rotX = 0;
    return;
  }
  const inclineRun = Math.max(0.05, inclineBottomZ - inclineTopZ);
  const incLen = Math.hypot(inclineRun, riseM);
  if (s <= landingRunM) {
    out.z = lowerLandingZ - s;
    out.y = baseDeckY;
    out.rotX = 0;
    return;
  }
  if (s <= landingRunM + incLen) {
    const t = (s - landingRunM) / Math.max(0.001, incLen);
    out.z = inclineBottomZ - t * inclineRun;
    out.y = baseDeckY + t * riseM;
    // escalator treads stay horizontal; conveyor pallets follow the slope
    out.rotX = layout.isConveyor ? angleRad : 0;
    return;
  }
  const t2 = s - landingRunM - incLen;
  out.z = inclineTopZ - Math.min(landingRunM, t2);
  out.y = baseDeckY + riseM;
  out.rotX = 0;
}

function pathLength(layout: EscalatorLayout): number {
  if (layout.isHorizontalWalk) return layout.lengthM;
  const inclineRun = Math.max(0.05, layout.inclineBottomZ - layout.inclineTopZ);
  return layout.landingRunM * 2 + Math.hypot(inclineRun, layout.riseM);
}

export function EscalatorSteps({ layout, running }: { layout: EscalatorLayout; running: boolean }) {
  const treadRef = useRef<THREE.InstancedMesh>(null);
  const edgeRef = useRef<THREE.InstancedMesh>(null);
  const travel = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  const totalPath = useMemo(() => pathLength(layout), [layout]);
  const pitch = 0.4;
  const count = Math.max(8, Math.min(220, Math.floor(totalPath / pitch) + 2));
  const treadW = Math.max(0.32, layout.widthM - 0.1);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pathOut = useMemo<PathOut>(() => ({ z: 0, y: 0, rotX: 0 }), []);
  const tex = useMemo(() => getTreadTexture(), []);

  const mats = useMemo(
    () => ({
      tread: new THREE.MeshStandardMaterial({
        color: '#bfc4c7',
        map: tex ?? undefined,
        metalness: 0.72,
        roughness: 0.34,
      }),
      edge: new THREE.MeshStandardMaterial({ color: '#e0ab0a', metalness: 0.25, roughness: 0.42 }),
    }),
    [tex],
  );

  const update = (trav: number) => {
    const treads = treadRef.current;
    const edges = edgeRef.current;
    if (!treads || !edges) return;
    for (let i = 0; i < count; i++) {
      const s = (i * pitch + trav) % totalPath;
      pathPoint(s, layout, pathOut);
      const p = pathOut;
      dummy.position.set(0, p.y, p.z);
      dummy.rotation.set(p.rotX, 0, 0);
      dummy.scale.set(treadW, 1, 1);
      dummy.updateMatrix();
      treads.setMatrixAt(i, dummy.matrix);
      // yellow demarcation strip near the leading edge
      const localZ = -0.155;
      const localY = 0.023;
      const cos = Math.cos(p.rotX);
      const sin = Math.sin(p.rotX);
      const oy = localY * cos - localZ * sin;
      const oz = localY * sin + localZ * cos;
      dummy.position.set(0, p.y + oy, p.z + oz);
      dummy.rotation.set(p.rotX, 0, 0);
      dummy.scale.set(treadW - 0.035, 1, 1);
      dummy.updateMatrix();
      edges.setMatrixAt(i, dummy.matrix);
    }
    treads.instanceMatrix.needsUpdate = true;
    edges.instanceMatrix.needsUpdate = true;
  };

  useEffect(() => {
    travel.current = 0;
    update(0);
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, count, totalPath]);

  useFrame((_, delta) => {
    if (!running) return;
    const dt = Math.min(delta, 0.05);
    travel.current = (travel.current + 0.5 * dt) % totalPath;
    update(travel.current);
    invalidate();
  });

  return (
    <group>
      <instancedMesh ref={treadRef} args={[undefined, mats.tread, count]} castShadow receiveShadow>
        <boxGeometry args={[1, 0.038, 0.355]} />
      </instancedMesh>
      <instancedMesh ref={edgeRef} args={[undefined, mats.edge, count]}>
        <boxGeometry args={[1, 0.012, 0.036]} />
      </instancedMesh>
    </group>
  );
}
