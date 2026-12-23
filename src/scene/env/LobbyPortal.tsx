import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { getCapacitySpec, getPresetById } from '../../data/catalog';
import { Fob340Asset } from '../assets/AssetLoader';
import { mergeBoxes, mergeGeometriesList, boxGeo } from '../utils/batch';
import type { BoxSpec } from '../utils/batch';

const tmp = new THREE.Object3D();

function placed(g: THREE.BufferGeometry, pos: [number, number, number], rot?: [number, number, number]): THREE.BufferGeometry {
  tmp.position.set(pos[0], pos[1], pos[2]);
  tmp.rotation.set(rot?.[0] ?? 0, rot?.[1] ?? 0, rot?.[2] ?? 0);
  tmp.scale.set(1, 1, 1);
  tmp.updateMatrix();
  g.applyMatrix4(tmp.matrix);
  return g;
}

/** World matrix of the wall-mounted FOB-340 group (kept in sync with the JSX below). */
function fobMatrix(jambX: number): THREE.Matrix4 {
  tmp.position.set(jambX + 0.72, 1.28, 1.63);
  tmp.rotation.set(0, -0.18, 0);
  tmp.scale.set(1, 1, 1);
  tmp.updateMatrix();
  return tmp.matrix.clone();
}

interface PortalGeos {
  frame: THREE.BufferGeometry;
  trim: THREE.BufferGeometry;
  dark: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
  led: THREE.BufferGeometry;
  screen: THREE.BufferGeometry;
  red: THREE.BufferGeometry;
}

function buildPortalGeos(doorW: number, pressedFloor: number): PortalGeos {
  const jambX = doorW / 2 + 0.14;
  const headerY = 2.34;
  const fobM = fobMatrix(jambX);

  // Stainless frame: jambs, chamfers, header, lantern housing, flank columns.
  // Sill + flank bases merged here too (near-identical stainless finish).
  const frameBoxes: BoxSpec[] = [];
  for (const side of [-1, 1]) {
    frameBoxes.push({ size: [0.14, 2.36, 0.3], pos: [side * jambX, 1.18, 1.38] });
    frameBoxes.push({ size: [0.1, 2.34, 0.07], pos: [side * (jambX + 0.04), 1.18, 1.205], rot: [0, 0, side * 0.16] });
    frameBoxes.push({ size: [0.12, 2.56, 0.12], pos: [side * (jambX + 0.58), 1.28, 1.05] });
    frameBoxes.push({ size: [0.18, 0.06, 0.18], pos: [side * (jambX + 0.58), 0.03, 1.05] });
  }
  frameBoxes.push({ size: [doorW + 0.52, 0.28, 0.34], pos: [0, headerY + 0.12, 1.4] });
  frameBoxes.push({ size: [0.11, 0.28, 0.055], pos: [0, 2.82, 1.34] });
  frameBoxes.push({ size: [doorW + 0.3, 0.036, 0.46], pos: [0, 0.018, 1.36] });

  // Dark reveals: jamb shadow trims, header strip, sill grooves, side cheeks.
  const darkBoxes: BoxSpec[] = [];
  const trimBoxes: BoxSpec[] = [];
  for (const side of [-1, 1]) {
    trimBoxes.push({ size: [0.035, 2.3, 0.1], pos: [side * (jambX - 0.09), 1.18, 1.48] });
    darkBoxes.push({ size: [0.16, 2.36, 0.14], pos: [side * (jambX + 0.24), 1.18, 1.25] });
  }
  trimBoxes.push({ size: [doorW + 0.36, 0.045, 0.08], pos: [0, headerY - 0.04, 1.48] });
  for (const dx of [-0.11, -0.055, 0, 0.055, 0.11]) {
    darkBoxes.push({ size: [0.012, 0.006, 0.4], pos: [dx, 0.037, 1.36] });
  }

  // LED elements: header strip, lantern arrow, FOB strip + call dot, floor tick.
  const ledParts: THREE.BufferGeometry[] = [
    boxGeo([doorW * 0.72, 0.025, 0.015], [0, headerY + 0.02, 1.56]),
    placed(new THREE.ConeGeometry(0.024, 0.05, 3), [0, 2.85, 1.374]),
    boxGeo([0.072, 0.006, 0.004], [0, 0.02, 0.047]).applyMatrix4(fobM),
    placed(new THREE.CircleGeometry(0.011, 16), [-0.032, -0.07, 0.04]).applyMatrix4(fobM),
    boxGeo([0.02, 0.01, 0.004], [jambX + 0.72 + (pressedFloor - 6) * 0.006, 1.55, 1.585]),
  ];

  // Screen elements: lantern display, FOB display + dot, floor indicator plate.
  const screenParts: THREE.BufferGeometry[] = [
    placed(new THREE.PlaneGeometry(0.08, 0.2), [0, 2.84, 1.372]),
    placed(new THREE.PlaneGeometry(0.055, 0.03), [0, 2.765, 1.374]),
    placed(new THREE.PlaneGeometry(0.095, 0.05), [0, 0.02, 0.045]).applyMatrix4(fobM),
    placed(new THREE.CircleGeometry(0.011, 16), [0.032, -0.07, 0.04]).applyMatrix4(fobM),
    placed(new THREE.PlaneGeometry(0.09, 0.028), [jambX + 0.72, 1.55, 1.58]),
  ];

  const red = placed(new THREE.CircleGeometry(0.006, 12), [0.02, -0.11, 0.042]).applyMatrix4(fobM);

  return {
    frame: mergeBoxes(frameBoxes),
    trim: mergeBoxes(trimBoxes),
    dark: mergeBoxes(darkBoxes),
    glass: mergeBoxes([{ size: [doorW + 0.4, 0.32, 0.025], pos: [0, headerY + 0.42, 1.39] }]),
    led: mergeGeometriesList(ledParts),
    screen: mergeGeometriesList(screenParts),
    red,
  };
}

export function LobbyPortal() {
  const productMode = useAppStore((s) => s.productMode);
  const config = useAppStore((s) => s.config);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const pressedFloor = useAppStore((s) => s.pressedFloor);
  const cap = getCapacitySpec(config.modelId, config.capacityId);
  const doorW = Math.max(0.82, Math.min(1.5, (cap?.door_w_mm ?? 900) / 1000));
  const preset = config.presetId ? getPresetById(config.presetId) : undefined;
  const finishCode = config.doorFinish || preset?.doorFinish || 'HS-001';

  const mats = useMemo(() => {
    const stainlessColor =
      finishCode.startsWith('TI-GOLD') ? '#c7a45d' :
      finishCode.startsWith('TI-BRONZE') ? '#9c7c58' :
      finishCode.startsWith('TI-DARK') ? '#4a4c51' :
      finishCode.startsWith('RAL') ? '#c2c5c4' : '#c4c8cb';
    return {
      frame: new THREE.MeshStandardMaterial({ color: stainlessColor, metalness: 0.86, roughness: finishCode.startsWith('RAL') ? 0.52 : 0.26 }),
      trim: new THREE.MeshStandardMaterial({ color: '#2f3238', metalness: 0.55, roughness: 0.36 }),
      dark: new THREE.MeshStandardMaterial({ color: '#15171a', metalness: 0.3, roughness: 0.5 }),
      glass: new THREE.MeshStandardMaterial({ color: '#c6d8e2', transparent: true, opacity: xrayMode ? 0.12 : 0.35, roughness: 0.08, metalness: 0.1 }),
      led: new THREE.MeshStandardMaterial({ color: '#ffd28a', emissive: '#ffb85c', emissiveIntensity: 1.8, roughness: 0.35 }),
      red: new THREE.MeshStandardMaterial({ color: '#b61722', emissive: '#5a0508', emissiveIntensity: 0.5, roughness: 0.4 }),
      screen: new THREE.MeshStandardMaterial({ color: '#0a1014', emissive: '#1d4c62', emissiveIntensity: 0.8, roughness: 0.25 }),
    };
  }, [finishCode, xrayMode]);

  const geos = useMemo<PortalGeos | null>(
    () => (productMode === 'elevator' ? buildPortalGeos(doorW, pressedFloor) : null),
    [productMode, doorW, pressedFloor],
  );

  useEffect(() => {
    return () => {
      if (!geos) return;
      for (const g of Object.values(geos)) g.dispose();
    };
  }, [geos]);
  useEffect(() => {
    return () => {
      for (const m of Object.values(mats)) m.dispose();
    };
  }, [mats]);

  if (productMode !== 'elevator' || !geos) return null;

  const jambX = doorW / 2 + 0.14;

  return (
    <group>
      <mesh geometry={geos.frame} material={mats.frame} castShadow receiveShadow />
      <mesh geometry={geos.trim} material={mats.trim} receiveShadow />
      <mesh geometry={geos.dark} material={mats.dark} castShadow receiveShadow />
      <mesh geometry={geos.glass} material={mats.glass} />
      <mesh geometry={geos.led} material={mats.led} />
      <mesh geometry={geos.screen} material={mats.screen} />
      <mesh geometry={geos.red} material={mats.red} />

      {/* wall-mounted FOB-340 on the right side wall return */}
      <group position={[jambX + 0.72, 1.28, 1.63]} rotation={[0, -0.18, 0]}>
        <Fob340Asset scale={1.25} />
      </group>
    </group>
  );
}
