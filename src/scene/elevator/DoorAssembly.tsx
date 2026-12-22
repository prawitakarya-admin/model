import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { getCapacitySpec } from '../../data/catalog';
import { getFinishMaterial, getPbrMaterial } from '../materials/pbrLibrary';

export function DoorAssembly({ xrayOpacity = 1 }: { xrayOpacity?: number }) {
  const config = useAppStore((s) => s.config);
  const doorOpen = useAppStore((s) => s.doorOpen);
  const activeModel = useAppStore((s) => s.activeModel);
  const cap = getCapacitySpec(config.modelId, config.capacityId);
  const w = Math.max(1.0, (cap?.car_w_mm ?? 1600) / 1000);
  const d = Math.max(1.0, (cap?.car_d_mm ?? 1400) / 1000);
  const h = Math.max(2.15, (cap?.car_h_mm ?? 2300) / 1000);
  const doorW = Math.min(w - 0.35, Math.max(0.78, (cap?.door_w_mm ?? 900) / 1000));
  const doorH = Math.min(h - 0.15, Math.max(1.95, (cap?.door_h_mm ?? 2100) / 1000));
  const isCargo = useAppStore((s) => s.productCategory === 'cargo');
  const isObservation = String(activeModel).startsWith('HC-');
  const panelOpacity = xrayOpacity < 0.99 ? Math.max(0.3, xrayOpacity) : 1;

  const mats = useMemo(() => {
    const doorMat = getFinishMaterial(config.doorFinish, panelOpacity);
    return {
      door: doorMat,
      frame: getPbrMaterial('hairline'),
      trim: getPbrMaterial('steel'),
      dark: getPbrMaterial('dark'),
      sill: getPbrMaterial('mirror'),
      edge: new THREE.MeshStandardMaterial({ color: '#d6d9dc', metalness: 0.95, roughness: 0.14 }),
      yellow: getPbrMaterial('yellow'),
    };
  }, [config.doorFinish, panelOpacity]);

  const leftRef = useRef<THREE.Group>(null);
  const rightRef = useRef<THREE.Group>(null);
  const progress = useRef(doorOpen ? 1 : 0);
  const target = useRef(doorOpen ? 1 : 0);
  target.current = doorOpen ? 1 : 0;
  const invalidate = useThree((s) => s.invalidate);
  const baseLeft = -doorW / 4;
  const baseRight = doorW / 4;
  const maxSlide = doorW * 0.46;
  const zPos = d / 2 + 0.03;

  useFrame((_, delta) => {
    const p = progress.current;
    const t = target.current;
    if (Math.abs(p - t) < 0.001) {
      if (p !== t) {
        progress.current = t;
        if (leftRef.current) leftRef.current.position.x = baseLeft - t * maxSlide;
        if (rightRef.current) rightRef.current.position.x = baseRight + t * maxSlide;
        invalidate();
      }
      return;
    }
    const next = THREE.MathUtils.damp(p, t, 8.5, Math.min(delta, 0.05));
    progress.current = next;
    if (leftRef.current) leftRef.current.position.x = baseLeft - next * maxSlide;
    if (rightRef.current) rightRef.current.position.x = baseRight + next * maxSlide;
    invalidate();
  });

  const panelW = Math.max(0.34, doorW / 2 - 0.003);
  const edgeStripW = isCargo ? 0.06 : 0.022;

  return (
    <group>
      {/* header, jambs, and track */}
      <mesh position={[0, doorH + 0.065, zPos]} material={mats.frame} castShadow>
        <boxGeometry args={[doorW + 0.24, 0.13, 0.12]} />
      </mesh>
      <mesh position={[0, doorH + 0.02, zPos + 0.01]} material={mats.dark}>
        <boxGeometry args={[doorW + 0.06, 0.04, 0.06]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={`jamb-${s}`}>
          <mesh position={[s * (doorW / 2 + 0.045), doorH / 2 + 0.03, zPos]} material={mats.frame} castShadow>
            <boxGeometry args={[0.09, doorH + 0.1, 0.13]} />
          </mesh>
          <mesh position={[s * (doorW / 2 + 0.004), doorH / 2 + 0.03, zPos + 0.025]} material={mats.dark}>
            <boxGeometry args={[0.012, doorH - 0.02, 0.03]} />
          </mesh>
        </group>
      ))}
      {/* sill and floor track */}
      <mesh position={[0, 0.018, zPos + 0.02]} receiveShadow material={mats.sill}>
        <boxGeometry args={[doorW + 0.2, 0.036, 0.26]} />
      </mesh>
      <mesh position={[0, 0.038, zPos + 0.02]} material={mats.dark}>
        <boxGeometry args={[doorW, 0.006, 0.035]} />
      </mesh>
      {/* header light strip */}
      <mesh position={[0, doorH + 0.125, zPos + 0.07]} material={getPbrMaterial('led')}>
        <boxGeometry args={[doorW * 0.65, 0.012, 0.012]} />
      </mesh>
      {/* cargo / observation safety edge guards */}
      {isCargo ? (
        <>
          <mesh position={[0, 0.12, zPos + 0.02]} material={mats.yellow}>
            <boxGeometry args={[doorW + 0.08, 0.1, 0.12]} />
          </mesh>
        </>
      ) : null}

      {/* sliding panels */}
      {!isObservation ? (
        <>
          <group ref={leftRef} position={[baseLeft, doorH / 2 + 0.03, zPos + 0.022]}>
            <mesh material={mats.door} castShadow receiveShadow={false}>
              <boxGeometry args={[panelW, doorH - 0.025, 0.036]} />
            </mesh>
            <mesh position={[panelW / 2 - edgeStripW / 2, 0, 0.023]} material={mats.edge}>
              <boxGeometry args={[edgeStripW, doorH - 0.03, 0.014]} />
            </mesh>
            <mesh position={[-panelW / 2 + 0.018, 0, 0.023]} material={mats.trim}>
              <boxGeometry args={[0.022, doorH - 0.03, 0.012]} />
            </mesh>
            {!isCargo ? (
              <mesh position={[panelW / 2 - 0.055, 0, 0.023]} material={mats.trim}>
                <boxGeometry args={[0.016, doorH - 0.04, 0.012]} />
              </mesh>
            ) : null}
          </group>
          <group ref={rightRef} position={[baseRight, doorH / 2 + 0.03, zPos + 0.022]}>
            <mesh material={mats.door} castShadow receiveShadow={false}>
              <boxGeometry args={[panelW, doorH - 0.025, 0.036]} />
            </mesh>
            <mesh position={[-panelW / 2 + edgeStripW / 2, 0, 0.023]} material={mats.edge}>
              <boxGeometry args={[edgeStripW, doorH - 0.03, 0.014]} />
            </mesh>
            <mesh position={[panelW / 2 - 0.018, 0, 0.023]} material={mats.trim}>
              <boxGeometry args={[0.022, doorH - 0.03, 0.012]} />
            </mesh>
            {!isCargo ? (
              <mesh position={[-panelW / 2 + 0.055, 0, 0.023]} material={mats.trim}>
                <boxGeometry args={[0.016, doorH - 0.04, 0.012]} />
              </mesh>
            ) : null}
          </group>
        </>
      ) : (
        // Panoramic observation lift gets slim stainless-framed glass doors
        <>
          <group ref={leftRef} position={[baseLeft, doorH / 2 + 0.03, zPos + 0.022]}>
            <mesh material={mats.door} castShadow>
              <boxGeometry args={[panelW, doorH - 0.025, 0.032]} />
            </mesh>
            <mesh position={[panelW / 2 - 0.018, 0, 0.022]} material={mats.edge}>
              <boxGeometry args={[0.026, doorH - 0.03, 0.012]} />
            </mesh>
          </group>
          <group ref={rightRef} position={[baseRight, doorH / 2 + 0.03, zPos + 0.022]}>
            <mesh material={mats.door} castShadow>
              <boxGeometry args={[panelW, doorH - 0.025, 0.032]} />
            </mesh>
            <mesh position={[-panelW / 2 + 0.018, 0, 0.022]} material={mats.edge}>
              <boxGeometry args={[0.026, doorH - 0.03, 0.012]} />
            </mesh>
          </group>
        </>
      )}
    </group>
  );
}
