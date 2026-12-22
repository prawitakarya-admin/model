import { useMemo } from 'react';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { getCapacitySpec } from '../../data/catalog';
import { getPbrMaterial, getFinishMaterial } from '../materials/pbrLibrary';
import { CopAssembly3D } from './CopAssembly3D';
import { CeilingAssembly } from './CeilingAssembly';

interface GlassPanel {
  pos: [number, number, number];
  rotY: number;
  width: number;
  height: number;
}

export function ObservationCabin({ xrayOpacity = 1 }: { xrayOpacity?: number }) {
  const config = useAppStore((s) => s.config);
  const activeModel = useAppStore((s) => s.activeModel);
  const cap = getCapacitySpec(config.modelId, config.capacityId);
  const model = String(activeModel);
  const w = Math.max(1.25, (cap?.car_w_mm ?? 1500) / 1000);
  const d = Math.max(1.25, (cap?.car_d_mm ?? 1500) / 1000);
  const h = Math.max(2.2, (cap?.car_h_mm ?? 2300) / 1000);
  const doorW = Math.min(w - 0.35, Math.max(0.8, (cap?.door_w_mm ?? 800) / 1000));
  const shape = model === 'HC-101' ? 'square' : model === 'HC-012' ? 'hexagon' : 'semicircle';
  const glassOpacity = xrayOpacity < 0.99 ? 0.08 : 0.18;

  const mats = useMemo(
    () => ({
      glass: new THREE.MeshStandardMaterial({
        color: '#b8d8e6',
        metalness: 0.1,
        roughness: 0.05,
        transparent: true,
        opacity: glassOpacity,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      frame: getPbrMaterial('hairline'),
      mirror: getPbrMaterial('mirror'),
      steel: getPbrMaterial('steel'),
      dark: getPbrMaterial('dark'),
      floor: new THREE.MeshStandardMaterial({ color: '#d8d2c7', roughness: 0.3, metalness: 0.06 }),
      ceil: new THREE.MeshStandardMaterial({ color: '#c8cccf', roughness: 0.3, metalness: 0.72 }),
      led: getPbrMaterial('led'),
      acrylic: new THREE.MeshStandardMaterial({ color: '#dff0fb', emissive: '#c4e8ff', emissiveIntensity: 1.2, roughness: 0.15, transparent: true, opacity: 0.8 }),
      wood: getFinishMaterial(config.sideWall),
    }),
    [config.sideWall, glassOpacity],
  );

  const panels = useMemo<GlassPanel[]>(() => {
    const top = h - 0.06;
    const height = top - 0.06;
    const cy = 0.06 + height / 2;
    const list: GlassPanel[] = [];
    if (shape === 'square') {
      list.push({ pos: [0, cy, -d / 2 + 0.03], rotY: 0, width: w - 0.08, height });
      list.push({ pos: [-w / 2 + 0.03, cy, 0], rotY: Math.PI / 2, width: d - 0.08, height });
      list.push({ pos: [w / 2 - 0.03, cy, 0], rotY: Math.PI / 2, width: d - 0.08, height });
    } else if (shape === 'hexagon') {
      const r = Math.min(w, d) * 0.5;
      const verts = [0, 60, 120, 180, 240, 300].map((deg) => {
        const a = (deg * Math.PI) / 180;
        return [Math.cos(a) * r, Math.sin(a) * r] as [number, number];
      });
      const edges: [number, number][] = [
        [0, 1], [2, 3], [3, 4], [4, 5], [5, 0],
      ];
      for (const [ia, ib] of edges) {
        const [x1, z1] = verts[ia];
        const [x2, z2] = verts[ib];
        const mx = (x1 + x2) / 2;
        const mz = (z1 + z2) / 2;
        const len = Math.hypot(x2 - x1, z2 - z1);
        const angle = Math.atan2(z2 - z1, x2 - x1);
        list.push({ pos: [mx, cy, mz], rotY: -angle, width: len, height });
      }
    } else {
      const r = Math.min(w, d) * 0.5;
      const segs = 6;
      for (let i = 0; i < segs; i++) {
        const deg = 180 + (i + 0.5) * (180 / segs);
        const a = (deg * Math.PI) / 180;
        const chord = 2 * r * Math.sin(Math.PI / (2 * segs)) + 0.01;
        list.push({
          pos: [Math.cos(a) * r, cy, Math.sin(a) * r + 0.08],
          rotY: -a - Math.PI / 2,
          width: chord,
          height,
        });
      }
      // connecting side glass from arc ends to front
      list.push({ pos: [-r + 0.03, cy, d * 0.22], rotY: Math.PI / 2, width: d * 0.5, height });
      list.push({ pos: [r - 0.03, cy, d * 0.22], rotY: Math.PI / 2, width: d * 0.5, height });
    }
    return list;
  }, [shape, w, d, h]);

  const entryPylonX = doorW / 2 + 0.2;

  return (
    <group>
      {/* floor */}
      <mesh position={[0, 0.03, 0]} receiveShadow material={mats.floor}>
        <boxGeometry args={[w - 0.03, 0.06, d - 0.03]} />
      </mesh>
      <mesh position={[0, 0.005, 0]} material={mats.dark}>
        <boxGeometry args={[w + 0.015, 0.01, d + 0.015]} />
      </mesh>
      {/* glass perimeter panels */}
      {panels.map((p, i) => (
        <group key={`glass-${i}`} position={p.pos} rotation={[0, p.rotY, 0]}>
          <mesh material={mats.glass}>
            <boxGeometry args={[p.width, p.height, 0.018]} />
          </mesh>
          {/* bottom and top glazing channels */}
          <mesh position={[0, -p.height / 2 + 0.02, 0]} material={mats.steel}>
            <boxGeometry args={[p.width, 0.035, 0.04]} />
          </mesh>
          <mesh position={[0, p.height / 2 - 0.02, 0]} material={mats.steel}>
            <boxGeometry args={[p.width, 0.035, 0.04]} />
          </mesh>
          {/* vertical mullion at panel centre */}
          <mesh position={[0, 0, 0.012]} material={mats.frame}>
            <boxGeometry args={[0.024, p.height, 0.026]} />
          </mesh>
        </group>
      ))}

      {/* corner / vertex structural posts */}
      {shape === 'square' ? (
        <group>
          {[[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]].map(([x, z], i) => (
            <mesh key={`post-${i}`} position={[x, h / 2, z]} material={mats.frame}>
              <boxGeometry args={[0.05, h, 0.05]} />
            </mesh>
          ))}
        </group>
      ) : shape === 'hexagon' ? (
        <group>
          {[0, 60, 120, 180, 240, 300].map((deg, i) => {
            const a = (deg * Math.PI) / 180;
            const r = Math.min(w, d) * 0.5;
            return (
              <mesh key={`hpost-${i}`} position={[Math.cos(a) * r, h / 2, Math.sin(a) * r]} material={mats.frame}>
                <boxGeometry args={[0.045, h, 0.045]} />
              </mesh>
            );
          })}
        </group>
      ) : (
        <group>
          {[180, 210, 240, 270, 300, 330, 360].map((deg, i) => {
            const a = (deg * Math.PI) / 180;
            const r = Math.min(w, d) * 0.5;
            return (
              <mesh key={`spost-${i}`} position={[Math.cos(a) * r, h / 2, Math.sin(a) * r + 0.08]} material={mats.frame}>
                <boxGeometry args={[0.05, h, 0.05]} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* front solid returns / entry portal frame */}
      {[-1, 1].map((s) => (
        <group key={`front-${s}`}>
          <mesh position={[s * (doorW / 2 + (w - doorW) / 4), h / 2, d / 2 - 0.03]} material={mats.mirror}>
            <boxGeometry args={[(w - doorW) / 2, h, 0.09]} />
          </mesh>
          <mesh position={[s * (doorW / 2 + 0.025), h / 2, d / 2 - 0.06]} material={mats.steel}>
            <boxGeometry args={[0.04, h, 0.05]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, (h + 2.1) / 2, d / 2 - 0.04]} material={mats.mirror}>
        <boxGeometry args={[doorW + 0.08, Math.max(0.08, h - 2.1), 0.08]} />
      </mesh>
      {/* skirting */}
      <mesh position={[0, 0.11, -d / 2 + 0.075]} material={mats.steel}>
        <boxGeometry args={[w - 0.12, 0.12, 0.03]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`skirt-${s}`} position={[s * (w / 2 - 0.07), 0.11, 0]} material={mats.steel}>
          <boxGeometry args={[0.03, 0.12, d - 0.14]} />
        </mesh>
      ))}

      {/* handrail */}
      {shape === 'square' ? (
        <group>
          <mesh rotation={[0, 0, Math.PI / 2]} position={[0, 0.95, -d / 2 + 0.12]} material={mats.steel} castShadow>
            <cylinderGeometry args={[0.021, 0.021, w - 0.5, 16]} />
          </mesh>
          {[-w * 0.28, 0, w * 0.28].map((x) => (
            <mesh key={`or-${x}`} position={[x, 0.95, -d / 2 + 0.095]} rotation={[Math.PI / 2, 0, 0]} material={mats.steel}>
              <cylinderGeometry args={[0.011, 0.011, 0.055, 12]} />
            </mesh>
          ))}
        </group>
      ) : (
        <mesh position={[0, 0.95, 0.08]} rotation={[Math.PI / 2, 0, 0]} material={mats.steel} castShadow>
          <torusGeometry args={[Math.min(w, d) * 0.5 - 0.12, 0.021, 10, 40, Math.PI]} />
        </mesh>
      )}

      {/* ceiling: dedicated crown for semicircle / hex / square */}
      {shape === 'semicircle' ? (
        <group>
          <mesh position={[0, h - 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.ceil}>
            <cylinderGeometry args={[Math.min(w, d) * 0.5 - 0.02, Math.min(w, d) * 0.5 - 0.02, 0.06, 36, 1, false, 0, Math.PI]} />
          </mesh>
          {/* acrylic crown / quarter-circular mention HC-010 */}
          <mesh position={[0, h - 0.11, 0]} rotation={[Math.PI / 2, 0, Math.PI / 2]} material={mats.acrylic}>
            <cylinderGeometry args={[Math.min(w, d) * 0.44, Math.min(w, d) * 0.44, 0.02, 36, 1, false, 0, Math.PI]} />
          </mesh>
          <mesh position={[0, h - 0.14, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.led}>
            <torusGeometry args={[Math.min(w, d) * 0.28, 0.012, 8, 36, Math.PI]} />
          </mesh>
        </group>
      ) : shape === 'hexagon' ? (
        <group>
          <mesh position={[0, h - 0.035, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.ceil}>
            <cylinderGeometry args={[Math.min(w, d) * 0.5, Math.min(w, d) * 0.5, 0.06, 6]} />
          </mesh>
          <mesh position={[0, h - 0.09, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.led}>
            <torusGeometry args={[Math.min(w, d) * 0.26, 0.012, 8, 36]} />
          </mesh>
        </group>
      ) : (
        <CeilingAssembly code={config.ceiling} />
      )}

      {/* COP on a slim solid entry pylon, safely inside cabin */}
      <mesh position={[entryPylonX, 1.08, d / 2 - 0.105]} material={mats.frame}>
        <boxGeometry args={[0.34, 2.08, 0.07]} />
      </mesh>
      <group position={[entryPylonX, 1.12, d / 2 - 0.15]} rotation={[0, Math.PI, 0]}>
        <CopAssembly3D />
      </group>

      <pointLight position={[0, h - 0.45, 0]} intensity={0.5} distance={4.5} decay={2} color="#fff1da" />
    </group>
  );
}
