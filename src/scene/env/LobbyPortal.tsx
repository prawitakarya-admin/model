import { useMemo } from 'react';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { getCapacitySpec, getPresetById } from '../../data/catalog';
import { Fob340Asset } from '../assets/AssetLoader';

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
      sill: new THREE.MeshStandardMaterial({ color: '#b9bec2', metalness: 0.9, roughness: 0.22 }),
      dark: new THREE.MeshStandardMaterial({ color: '#15171a', metalness: 0.3, roughness: 0.5 }),
      glass: new THREE.MeshStandardMaterial({ color: '#c6d8e2', transparent: true, opacity: xrayMode ? 0.12 : 0.35, roughness: 0.08, metalness: 0.1 }),
      led: new THREE.MeshStandardMaterial({ color: '#ffd28a', emissive: '#ffb85c', emissiveIntensity: 1.8, roughness: 0.35 }),
      red: new THREE.MeshStandardMaterial({ color: '#b61722', emissive: '#5a0508', emissiveIntensity: 0.5, roughness: 0.4 }),
      screen: new THREE.MeshStandardMaterial({ color: '#0a1014', emissive: '#1d4c62', emissiveIntensity: 0.8, roughness: 0.25 }),
    };
  }, [finishCode, xrayMode]);

  if (productMode !== 'elevator') return null;

  const jambX = doorW / 2 + 0.14;
  const headerY = 2.34;

  return (
    <group>
      {/* chamfered architrave jambs */}
      {[-1, 1].map((side) => (
        <group key={`jamb-${side}`}>
          <mesh position={[side * jambX, 1.18, 1.38]} castShadow material={mats.frame}>
            <boxGeometry args={[0.14, 2.36, 0.3]} />
          </mesh>
          <mesh position={[side * (jambX - 0.09), 1.18, 1.48]} castShadow material={mats.trim}>
            <boxGeometry args={[0.035, 2.3, 0.1]} />
          </mesh>
          <mesh position={[side * (jambX + 0.04), 1.18, 1.205]} rotation={[0, 0, side * 0.16]} castShadow material={mats.frame}>
            <boxGeometry args={[0.1, 2.34, 0.07]} />
          </mesh>
        </group>
      ))}

      {/* header transom */}
      <mesh position={[0, headerY + 0.12, 1.4]} castShadow material={mats.frame}>
        <boxGeometry args={[doorW + 0.52, 0.28, 0.34]} />
      </mesh>
      <mesh position={[0, headerY - 0.04, 1.48]} material={mats.trim}>
        <boxGeometry args={[doorW + 0.36, 0.045, 0.08]} />
      </mesh>
      <mesh position={[0, headerY + 0.02, 1.56]} material={mats.led}>
        <boxGeometry args={[doorW * 0.72, 0.025, 0.015]} />
      </mesh>

      {/* threshold / grooved sill */}
      <mesh position={[0, 0.018, 1.36]} receiveShadow material={mats.sill}>
        <boxGeometry args={[doorW + 0.3, 0.036, 0.46]} />
      </mesh>
      {[-0.11, -0.055, 0, 0.055, 0.11].map((dx) => (
        <mesh key={`groove-${dx}`} position={[dx, 0.037, 1.36]} material={mats.dark}>
          <boxGeometry args={[0.012, 0.006, 0.4]} />
        </mesh>
      ))}

      {/* side return cheeks */}
      {[-1, 1].map((side) => (
        <mesh key={`cheek-${side}`} position={[side * (jambX + 0.24), 1.18, 1.25]} castShadow material={mats.dark}>
          <boxGeometry args={[0.16, 2.36, 0.14]} />
        </mesh>
      ))}

      {/* overhead DZD-1 hall lantern */}
      <group position={[0, 2.82, 1.34]}>
        <mesh material={mats.frame}>
          <boxGeometry args={[0.11, 0.28, 0.055]} />
        </mesh>
        <mesh position={[0, 0.02, 0.032]} material={mats.screen}>
          <planeGeometry args={[0.08, 0.2]} />
        </mesh>
        <mesh position={[0, 0.03, 0.034]} material={mats.led}>
          <coneGeometry args={[0.024, 0.05, 3]} />
        </mesh>
        <mesh position={[0, -0.055, 0.034]} material={mats.screen}>
          <planeGeometry args={[0.055, 0.03]} />
        </mesh>
      </group>

      {/* wall-mounted FOB-340 on the right side wall return */}
      <group position={[jambX + 0.72, 1.28, 1.63]} rotation={[0, -0.18, 0]}>
        <Fob340Asset scale={1.25} />
        {/* lit landing display strip */}
        <mesh position={[0, 0.02, 0.045]} material={mats.screen}>
          <planeGeometry args={[0.095, 0.05]} />
        </mesh>
        <mesh position={[0, 0.02, 0.047]} material={mats.led}>
          <boxGeometry args={[0.072, 0.006, 0.004]} />
        </mesh>
        <mesh position={[-0.032, -0.07, 0.04]} material={mats.led}>
          <circleGeometry args={[0.011, 16]} />
        </mesh>
        <mesh position={[0.032, -0.07, 0.04]} material={mats.screen}>
          <circleGeometry args={[0.011, 16]} />
        </mesh>
        <mesh position={[0.02, -0.11, 0.042]} material={mats.red}>
          <circleGeometry args={[0.006, 12]} />
        </mesh>
      </group>

      {/* subtle floor/column flanking portal */}
      {[-1, 1].map((side) => (
        <group key={`flank-${side}`}>
          <mesh position={[side * (jambX + 0.58), 1.28, 1.05]} castShadow material={mats.frame}>
            <boxGeometry args={[0.12, 2.56, 0.12]} />
          </mesh>
          <mesh position={[side * (jambX + 0.58), 0.03, 1.05]} material={mats.sill}>
            <boxGeometry args={[0.18, 0.06, 0.18]} />
          </mesh>
        </group>
      ))}

      {/* floor indicator plate / call content (pressed floor shown subtly) */}
      <mesh position={[jambX + 0.72, 1.55, 1.58]} material={mats.screen}>
        <planeGeometry args={[0.09, 0.028]} />
      </mesh>
      <mesh position={[jambX + 0.72 + (pressedFloor - 6) * 0.006, 1.55, 1.585]} material={mats.led}>
        <boxGeometry args={[0.02, 0.01, 0.004]} />
      </mesh>

      {/* glass sidelights above/jamb accents */}
      <mesh position={[0, headerY + 0.42, 1.39]} material={mats.glass}>
        <boxGeometry args={[doorW + 0.4, 0.32, 0.025]} />
      </mesh>
    </group>
  );
}
