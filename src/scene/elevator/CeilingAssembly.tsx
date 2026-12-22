import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { getCapacitySpec, getCeilingFinish } from '../../data/catalog';
import { finishCodeToPbr, getPbrMaterial, type PbrKey } from '../materials/pbrLibrary';
import { boxGeo, mergeBoxes, mergeGeometriesList, type BoxSpec } from '../utils/batch';

const _o = new THREE.Object3D();
function place(g: THREE.BufferGeometry, p: [number, number, number], r: [number, number, number] = [0, 0, 0]): THREE.BufferGeometry {
  _o.position.set(p[0], p[1], p[2]);
  _o.rotation.set(r[0], r[1], r[2]);
  _o.scale.set(1, 1, 1);
  _o.updateMatrix();
  g.applyMatrix4(_o.matrix);
  return g;
}

export function CeilingAssembly({ code }: { code: string }) {
  const config = useAppStore((s) => s.config);
  const cap = getCapacitySpec(config.modelId, config.capacityId);
  const finish = getCeilingFinish(code);
  const w = Math.max(0.9, (cap?.car_w_mm ?? 1600) / 1000);
  const d = Math.max(0.9, (cap?.car_d_mm ?? 1400) / 1000);
  const h = Math.max(2.1, (cap?.car_h_mm ?? 2300) / 1000);
  const depth = Math.max(0.06, Math.min(0.18, (finish?.height_mm || 100) / 1000));

  const mats = useMemo(() => {
    const frameKey: PbrKey =
      code === 'SC-202' ? 'darkTi' : code.startsWith('SC-3') || code === 'DA630' ? 'goldTi' : code === 'SC-503' || code === 'SC-504' ? 'mirror' : finishCodeToPbr(config.ceiling);
    return {
      frame: getPbrMaterial(frameKey),
      trim: getPbrMaterial('hairline'),
      dark: getPbrMaterial('dark'),
      led: new THREE.MeshStandardMaterial({ color: '#fff4df', emissive: '#ffe4b2', emissiveIntensity: 1.75, roughness: 0.4 }),
      acrylic: new THREE.MeshStandardMaterial({ color: '#f8f4e8', emissive: '#fff0c8', emissiveIntensity: 0.55, roughness: 0.25, transparent: true, opacity: 0.82 }),
    };
  }, [code, config.ceiling]);
  useEffect(
    () => () => {
      mats.led.dispose();
      mats.acrylic.dispose();
    },
    [mats],
  );

  const y = h - 0.04;
  const margin = 0.085;
  const innerW = Math.max(0.4, w - margin * 2);
  const innerD = Math.max(0.4, d - margin * 2);
  const split = w > 1.6 && (code === 'SC-202' || code === 'SC-112' || code === 'SC-503');
  const lampCount = code === 'DA602' || code === 'DA603' ? 4 : code === 'SC-102' || code === 'SC-101' || code === 'SC-103' ? 2 : 4;
  const halo = code === 'SC-301' || code === 'SC-303' || code === 'SC-304' || code === 'DA630' || code === 'SC-504';

  // Five merged batches: frame housing, LED (coves + lamp cores + halo),
  // acrylic diffuser, dark (vents + split divider), trim (lamp rings + slots).
  const geos = useMemo(() => {
    const frame = mergeBoxes([
      { size: [w, depth, margin], pos: [0, y - depth / 2, -d / 2 + margin / 2] },
      { size: [w, depth, margin], pos: [0, y - depth / 2, d / 2 - margin / 2] },
      { size: [margin, depth, innerD], pos: [-w / 2 + margin / 2, y - depth / 2, 0] },
      { size: [margin, depth, innerD], pos: [w / 2 - margin / 2, y - depth / 2, 0] },
    ]);

    const ledParts = [
      boxGeo([innerW - 0.06, 0.014, 0.02], [0, y - depth * 0.42, -d / 2 + margin + 0.012]),
      boxGeo([innerW - 0.06, 0.014, 0.02], [0, y - depth * 0.42, d / 2 - margin - 0.012]),
      boxGeo([0.02, 0.014, innerD - 0.06], [-w / 2 + margin + 0.012, y - depth * 0.42, 0]),
      boxGeo([0.02, 0.014, innerD - 0.06], [w / 2 - margin - 0.012, y - depth * 0.42, 0]),
    ];
    const trimParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < lampCount; i++) {
      const col = i % 2 === 0 ? -innerW * 0.27 : innerW * 0.27;
      const row = Math.floor(i / 2) === 0 ? -innerD * 0.24 : innerD * 0.24;
      trimParts.push(place(new THREE.CylinderGeometry(0.052, 0.052, 0.012, 24), [col, y - depth * 0.76, row], [Math.PI / 2, 0, 0]));
      ledParts.push(place(new THREE.CylinderGeometry(0.036, 0.036, 0.01, 24), [col, y - depth * 0.76 - 0.008, row], [Math.PI / 2, 0, 0]));
    }
    if (halo) {
      ledParts.push(place(new THREE.TorusGeometry(Math.min(innerW, innerD) * 0.25, 0.008, 8, 36), [0, y - depth * 0.86, 0], [Math.PI / 2, 0, 0]));
    }
    const led = mergeGeometriesList(ledParts);
    ledParts.forEach((g) => g.dispose());

    const acrylicBoxes: BoxSpec[] = split
      ? [
          { size: [innerW / 2 - 0.025, 0.022, innerD], pos: [-innerW / 4 - 0.01, y - depth * 0.55, 0] },
          { size: [innerW / 2 - 0.025, 0.022, innerD], pos: [innerW / 4 + 0.01, y - depth * 0.55, 0] },
        ]
      : [{ size: [innerW * 0.72, 0.024, innerD * 0.72], pos: [0, y - depth * 0.55, 0] }];
    const acrylic = mergeBoxes(acrylicBoxes);

    const darkBoxes: BoxSpec[] = [
      { size: [0.09, 0.012, innerD * 0.45], pos: [-innerW * 0.38, y - depth * 0.72, 0] },
      { size: [0.09, 0.012, innerD * 0.45], pos: [innerW * 0.38, y - depth * 0.72, 0] },
    ];
    if (split) darkBoxes.push({ size: [0.035, depth * 0.28, innerD], pos: [0, y - depth * 0.5, 0] });
    const dark = mergeBoxes(darkBoxes);

    for (let i = 0; i < 3; i++) {
      trimParts.push(boxGeo([0.08, 0.006, 0.012], [innerW * 0.38, y - depth * 0.78, (i - 1) * 0.08]));
    }
    const trim = mergeGeometriesList(trimParts);
    trimParts.forEach((g) => g.dispose());

    return { frame, led, acrylic, dark, trim };
  }, [w, d, h, y, depth, innerW, innerD, split, lampCount, halo]);
  useEffect(
    () => () => {
      geos.frame.dispose();
      geos.led.dispose();
      geos.acrylic.dispose();
      geos.dark.dispose();
      geos.trim.dispose();
    },
    [geos],
  );

  return (
    <group>
      <mesh geometry={geos.frame} material={mats.frame} castShadow />
      <mesh geometry={geos.led} material={mats.led} />
      <mesh geometry={geos.acrylic} material={mats.acrylic} />
      <mesh geometry={geos.dark} material={mats.dark} />
      <mesh geometry={geos.trim} material={mats.trim} />
    </group>
  );
}