import { useMemo } from 'react';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { getCapacitySpec, getCeilingFinish } from '../../data/catalog';
import { finishCodeToPbr, getPbrMaterial } from '../materials/pbrLibrary';

export function CeilingAssembly({ code }: { code: string }) {
  const config = useAppStore((s) => s.config);
  const cap = getCapacitySpec(config.modelId, config.capacityId);
  const finish = getCeilingFinish(code);
  const w = Math.max(0.9, (cap?.car_w_mm ?? 1600) / 1000);
  const d = Math.max(0.9, (cap?.car_d_mm ?? 1400) / 1000);
  const h = Math.max(2.1, (cap?.car_h_mm ?? 2300) / 1000);
  const depth = Math.max(0.06, Math.min(0.18, (finish?.height_mm || 100) / 1000));

  const mats = useMemo(() => {
    const frameKey = code === 'SC-202' ? 'darkTi' : code.startsWith('SC-3') || code === 'DA630' ? 'goldTi' : code === 'SC-503' || code === 'SC-504' ? 'mirror' : finishCodeToPbr(config.ceiling);
    const frame = getPbrMaterial(frameKey as any);
    return {
      frame,
      trim: getPbrMaterial('hairline'),
      dark: getPbrMaterial('dark'),
      led: new THREE.MeshStandardMaterial({ color: '#fff4df', emissive: '#ffe4b2', emissiveIntensity: 1.75, roughness: 0.4 }),
      soft: new THREE.MeshStandardMaterial({ color: '#f7f4ec', emissive: '#fff0d0', emissiveIntensity: 0.85, roughness: 0.35 }),
      acrylic: new THREE.MeshStandardMaterial({ color: '#f8f4e8', emissive: '#fff0c8', emissiveIntensity: 0.55, roughness: 0.25, transparent: true, opacity: 0.82 }),
    };
  }, [code, config.ceiling]);

  const y = h - 0.04;
  const margin = 0.085;
  const innerW = Math.max(0.4, w - margin * 2);
  const innerD = Math.max(0.4, d - margin * 2);
  const split = w > 1.6 && (code === 'SC-202' || code === 'SC-112' || code === 'SC-503');
  const lampCount = code === 'DA602' || code === 'DA603' ? 4 : code === 'SC-102' || code === 'SC-101' || code === 'SC-103' ? 2 : 4;

  return (
    <group>
      {/* perimeter recessed housing */}
      <mesh position={[0, y - depth / 2, -d / 2 + margin / 2]} material={mats.frame} castShadow>
        <boxGeometry args={[w, depth, margin]} />
      </mesh>
      <mesh position={[0, y - depth / 2, d / 2 - margin / 2]} material={mats.frame} castShadow>
        <boxGeometry args={[w, depth, margin]} />
      </mesh>
      <mesh position={[-w / 2 + margin / 2, y - depth / 2, 0]} material={mats.frame}>
        <boxGeometry args={[margin, depth, innerD]} />
      </mesh>
      <mesh position={[w / 2 - margin / 2, y - depth / 2, 0]} material={mats.frame}>
        <boxGeometry args={[margin, depth, innerD]} />
      </mesh>

      {/* cove shadow gap */}
      <mesh position={[0, y - depth * 0.42, -d / 2 + margin + 0.012]} material={mats.led}>
        <boxGeometry args={[innerW - 0.06, 0.014, 0.02]} />
      </mesh>
      <mesh position={[0, y - depth * 0.42, d / 2 - margin - 0.012]} material={mats.led}>
        <boxGeometry args={[innerW - 0.06, 0.014, 0.02]} />
      </mesh>
      <mesh position={[-w / 2 + margin + 0.012, y - depth * 0.42, 0]} material={mats.led}>
        <boxGeometry args={[0.02, 0.014, innerD - 0.06]} />
      </mesh>
      <mesh position={[w / 2 - margin - 0.012, y - depth * 0.42, 0]} material={mats.led}>
        <boxGeometry args={[0.02, 0.014, innerD - 0.06]} />
      </mesh>

      {/* central acrylic / diffuser panel */}
      {split ? (
        <>
          <mesh position={[-innerW / 4 - 0.01, y - depth * 0.55, 0]} material={mats.acrylic}>
            <boxGeometry args={[innerW / 2 - 0.025, 0.022, innerD]} />
          </mesh>
          <mesh position={[innerW / 4 + 0.01, y - depth * 0.55, 0]} material={mats.acrylic}>
            <boxGeometry args={[innerW / 2 - 0.025, 0.022, innerD]} />
          </mesh>
          <mesh position={[0, y - depth * 0.5, 0]} material={mats.dark}>
            <boxGeometry args={[0.035, depth * 0.28, innerD]} />
          </mesh>
        </>
      ) : (
        <mesh position={[0, y - depth * 0.55, 0]} material={mats.acrylic}>
          <boxGeometry args={[innerW * 0.72, 0.024, innerD * 0.72]} />
        </mesh>
      )}

      {/* LED downlights / lamps */}
      {Array.from({ length: lampCount }).map((_, i) => {
        const cols = Math.min(4, lampCount);
        const col = i % 2 === 0 ? -innerW * 0.27 : innerW * 0.27;
        const row = Math.floor(i / 2) === 0 ? -innerD * 0.24 : innerD * 0.24;
        return (
          <group key={`lamp-${i}`} position={[col, y - depth * 0.76, row]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.trim}>
              <cylinderGeometry args={[0.052, 0.052, 0.012, 24]} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.008]} material={mats.led}>
              <cylinderGeometry args={[0.036, 0.036, 0.01, 24]} />
            </mesh>
          </group>
        );
      })}

      {/* ventilation slots */}
      {[-1, 1].map((s) => (
        <mesh key={`vent-${s}`} position={[s * innerW * 0.38, y - depth * 0.72, 0]} material={mats.dark}>
          <boxGeometry args={[0.09, 0.012, innerD * 0.45]} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={`slot-${i}`} position={[innerW * 0.38, y - depth * 0.78, (i - 1) * 0.08]} material={mats.trim}>
          <boxGeometry args={[0.08, 0.006, 0.012]} />
        </mesh>
      ))}

      {/* floating halo ring for premium ceilings */}
      {(code === 'SC-301' || code === 'SC-303' || code === 'SC-304' || code === 'DA630' || code === 'SC-504') ? (
        <mesh position={[0, y - depth * 0.86, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.led}>
          <torusGeometry args={[Math.min(innerW, innerD) * 0.25, 0.008, 8, 36]} />
        </mesh>
      ) : null}
    </group>
  );
}
