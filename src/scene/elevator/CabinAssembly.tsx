import { useMemo } from 'react';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { getCapacitySpec, getCopSpec, getFloorFinish, getHandrailFinish, getWallFinish } from '../../data/catalog';
import { getFinishMaterial, getPbrMaterial } from '../materials/pbrLibrary';
import { CeilingAssembly } from './CeilingAssembly';
import { CopAssembly3D } from './CopAssembly3D';
import { ObservationCabin } from './ObservationCabin';

export function CabinAssembly({ xrayOpacity = 1 }: { xrayOpacity?: number }) {
  const category = useAppStore((s) => s.productCategory);
  const activeModel = useAppStore((s) => s.activeModel);
  if (category === 'observation' || String(activeModel).startsWith('HC-')) {
    return <ObservationCabin xrayOpacity={xrayOpacity} />;
  }
  if (category === 'cargo') {
    return <CargoCabin xrayOpacity={xrayOpacity} />;
  }
  return <RegularCabin xrayOpacity={xrayOpacity} />;
}

function Handrail({
  placement,
  w,
  d,
  code,
  y = 0.95,
}: {
  placement: string;
  w: number;
  d: number;
  code: string;
  y?: number;
}) {
  const profile = getHandrailFinish(code).profile;
  const flat = profile === 'flat-wide' || profile === 'rect-flat';
  const metal = getPbrMaterial('hairline');
  const holder = getPbrMaterial('steel');
  const rear = placement === 'rear' || placement === 'three-sides';
  const sides = placement === 'sides' || placement === 'three-sides';
  const rearLen = Math.max(0.5, w - 0.52);
  const sideLen = Math.max(0.5, d - 0.62);
  return (
    <group>
      {rear ? (
        <group position={[0, y, -d / 2 + 0.075]}>
          {flat ? (
            <mesh material={metal} castShadow>
              <boxGeometry args={[rearLen, 0.042, 0.018]} />
            </mesh>
          ) : (
            <mesh rotation={[0, 0, Math.PI / 2]} material={metal} castShadow>
              <cylinderGeometry args={[0.021, 0.021, rearLen, 16]} />
            </mesh>
          )}
          {[-rearLen * 0.33, 0, rearLen * 0.33].map((x) => (
            <mesh key={`r-stand-${x}`} position={[x, 0, -0.032]} rotation={[Math.PI / 2, 0, 0]} material={holder}>
              <cylinderGeometry args={[0.011, 0.011, 0.06, 12]} />
            </mesh>
          ))}
          {[-rearLen / 2, rearLen / 2].map((x) => (
            <mesh key={`r-cap-${x}`} position={[x, 0, 0]} material={holder}>
              <sphereGeometry args={[flat ? 0.012 : 0.023, 12, 8]} />
            </mesh>
          ))}
        </group>
      ) : null}
      {sides
        ? [-1, 1].map((side) => (
            <group key={`side-rail-${side}`} position={[side * (w / 2 - 0.075), y, 0]}>
              {flat ? (
                <mesh material={metal} castShadow>
                  <boxGeometry args={[0.018, 0.042, sideLen]} />
                </mesh>
              ) : (
                <mesh rotation={[Math.PI / 2, 0, 0]} material={metal} castShadow>
                  <cylinderGeometry args={[0.021, 0.021, sideLen, 16]} />
                </mesh>
              )}
              {[-sideLen * 0.33, 0, sideLen * 0.33].map((z) => (
                <mesh key={`s-stand-${z}`} position={[-side * 0.032, 0, z]} rotation={[0, 0, Math.PI / 2]} material={holder}>
                  <cylinderGeometry args={[0.011, 0.011, 0.06, 12]} />
                </mesh>
              ))}
              {[-sideLen / 2, sideLen / 2].map((z) => (
                <mesh key={`s-cap-${z}`} position={[0, 0, z]} material={holder}>
                  <sphereGeometry args={[flat ? 0.012 : 0.023, 12, 8]} />
                </mesh>
              ))}
            </group>
          ))
        : null}
    </group>
  );
}

function CopMount({
  w,
  d,
  h,
  doorW,
}: {
  w: number;
  d: number;
  h: number;
  doorW: number;
}) {
  const copCode = useAppStore((s) => s.config.cop);
  const spec = getCopSpec(copCode);
  const sideReturn = (w - doorW) / 2;
  const useSide = spec.placement === 'side-wall' || sideReturn < 0.36;
  if (useSide) {
    return (
      <group position={[w / 2 - 0.055, Math.min(1.12, h * 0.5 - 0.05), d / 2 - 0.52]} rotation={[0, -Math.PI / 2, 0]}>
        <CopAssembly3D />
      </group>
    );
  }
  return (
    <group position={[doorW / 2 + sideReturn / 2, Math.min(1.18, h * 0.5), d / 2 - 0.055]} rotation={[0, Math.PI, 0]}>
      <CopAssembly3D />
    </group>
  );
}

function RegularCabin({ xrayOpacity = 1 }: { xrayOpacity?: number }) {
  const config = useAppStore((s) => s.config);
  const cap = getCapacitySpec(config.modelId, config.capacityId);
  const w = Math.max(1.0, (cap?.car_w_mm ?? 1600) / 1000);
  const d = Math.max(1.0, (cap?.car_d_mm ?? 1400) / 1000);
  const h = Math.max(2.15, (cap?.car_h_mm ?? 2300) / 1000);
  const doorW = Math.min(w - 0.35, Math.max(0.72, (cap?.door_w_mm ?? 900) / 1000));
  const doorH = Math.min(h - 0.15, Math.max(1.95, (cap?.door_h_mm ?? 2100) / 1000));
  const wallOpacity = xrayOpacity < 0.99 ? Math.max(0.24, xrayOpacity) : 1;

  const sideMat = useMemo(() => getFinishMaterial(config.sideWall, wallOpacity), [config.sideWall, wallOpacity]);
  const rearMat = useMemo(() => getFinishMaterial(config.rearWall, wallOpacity), [config.rearWall, wallOpacity]);
  const frontMat = useMemo(() => getFinishMaterial(config.frontReturn, wallOpacity), [config.frontReturn, wallOpacity]);
  const floorInfo = getFloorFinish(config.floor);
  const floorMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: floorInfo.swatch,
        roughness: Math.max(0.18, floorInfo.roughness),
        metalness: Math.max(0.02, floorInfo.metalness),
        envMapIntensity: 0.9,
      }),
    [floorInfo],
  );
  const darkMat = getPbrMaterial('dark');
  const steelMat = getPbrMaterial('steel');
  const mirrorMat = getPbrMaterial('mirror');
  const wallHeight = h - 0.06;
  const wallCenterY = 0.06 + wallHeight / 2;
  const sidePanelWidth = Math.max(0.45, (w - doorW) / 2);
  const sideFinishInfo = getWallFinish(config.sideWall);

  return (
    <group>
      {/* floor with border trim */}
      <mesh position={[0, 0.03, 0]} receiveShadow material={floorMat}>
        <boxGeometry args={[w - 0.04, 0.06, d - 0.04]} />
      </mesh>
      <mesh position={[0, 0.004, 0]} material={darkMat}>
        <boxGeometry args={[w + 0.02, 0.008, d + 0.02]} />
      </mesh>
      {/* floor inlay border */}
      <mesh position={[0, 0.062, 0]} material={steelMat}>
        <boxGeometry args={[w - 0.2, 0.004, 0.014]} />
      </mesh>

      {/* side walls with baked reveals */}
      {[-1, 1].map((s) => (
        <group key={`side-${s}`}>
          <mesh position={[s * (w / 2 - 0.022), wallCenterY, 0]} material={sideMat} castShadow receiveShadow={false}>
            <boxGeometry args={[0.04, wallHeight, d - 0.05]} />
          </mesh>
          {[-d * 0.18, d * 0.18].map((z, i) => (
            <mesh key={`reveal-${i}`} position={[s * (w / 2 - 0.046), wallCenterY, z]} material={darkMat}>
              <boxGeometry args={[0.008, wallHeight - 0.02, 0.012]} />
            </mesh>
          ))}
          <mesh position={[s * (w / 2 - 0.046), 0.105, 0]} material={steelMat}>
            <boxGeometry args={[0.012, 0.1, d - 0.08]} />
          </mesh>
          {/* upper edge trim */}
          <mesh position={[s * (w / 2 - 0.045), h - 0.09, 0]} material={steelMat}>
            <boxGeometry args={[0.01, 0.035, d - 0.1]} />
          </mesh>
        </group>
      ))}

      {/* rear wall */}
      <mesh position={[0, wallCenterY, -d / 2 + 0.022]} material={rearMat} castShadow receiveShadow={false}>
        <boxGeometry args={[w - 0.05, wallHeight, 0.04]} />
      </mesh>
      {[-w * 0.16, w * 0.16].map((x, i) => (
        <mesh key={`rear-reveal-${i}`} position={[x, wallCenterY, -d / 2 + 0.046]} material={darkMat}>
          <boxGeometry args={[0.012, wallHeight - 0.02, 0.008]} />
        </mesh>
      ))}
      {/* centre feature frame for rear wall */}
      {(config.rearWall === 'TI-DARK' || config.rearWall === 'ES-003' || config.rearWall === 'HQ-21' || config.rearWall === 'MARBLE-WALL' || config.rearWall === 'WOOD-WALNUT') ? (
        <group position={[0, wallCenterY + 0.09, -d / 2 + 0.052]}>
          <mesh material={mirrorMat}>
            <boxGeometry args={[Math.min(w * 0.56, 1.05), Math.min(wallHeight * 0.62, 1.42), 0.008]} />
          </mesh>
          <mesh position={[0, 0, 0.007]} material={rearMat}>
            <boxGeometry args={[Math.min(w * 0.52, 0.98), Math.min(wallHeight * 0.57, 1.33), 0.008]} />
          </mesh>
        </group>
      ) : null}
      <mesh position={[0, 0.105, -d / 2 + 0.048]} material={steelMat}>
        <boxGeometry args={[w - 0.1, 0.1, 0.012]} />
      </mesh>
      <mesh position={[0, h - 0.09, -d / 2 + 0.048]} material={steelMat}>
        <boxGeometry args={[w - 0.1, 0.035, 0.01]} />
      </mesh>

      {/* front return panels around door opening */}
      {[-1, 1].map((s) => (
        <mesh
          key={`front-${s}`}
          position={[s * (doorW / 2 + sidePanelWidth / 2), wallCenterY, d / 2 - 0.022]}
          material={frontMat}
          castShadow
          receiveShadow={false}
        >
          <boxGeometry args={[sidePanelWidth, wallHeight, 0.04]} />
        </mesh>
      ))}
      <mesh position={[0, (doorH + h) / 2, d / 2 - 0.022]} material={frontMat} castShadow receiveShadow={false}>
        <boxGeometry args={[Math.min(w, doorW + 0.12), Math.max(0.08, h - doorH), 0.04]} />
      </mesh>
      {/* front return vertical edge trims */}
      {[-1, 1].map((s) => (
        <mesh key={`front-trim-${s}`} position={[s * (doorW / 2 + 0.012), wallCenterY, d / 2 - 0.045]} material={steelMat}>
          <boxGeometry args={[0.028, wallHeight, 0.025]} />
        </mesh>
      ))}
      {/* door header transom shadow gap */}
      <mesh position={[0, doorH + 0.025, d / 2 - 0.048]} material={darkMat}>
        <boxGeometry args={[doorW + 0.04, 0.018, 0.01]} />
      </mesh>

      {/* subtle interior wall wash indicator strips */}
      {[-1, 1].map((s) => (
        <mesh key={`wash-${s}`} position={[s * (w / 2 - 0.06), h - 0.16, 0]} material={getPbrMaterial('led')}>
          <boxGeometry args={[0.018, 0.012, d - 0.22]} />
        </mesh>
      ))}

      {/* ceiling */}
      <CeilingAssembly code={config.ceiling} />

      {/* handrail */}
      <Handrail placement={config.handrailPlacement} w={w} d={d} code={config.handrail} />

      {/* COP mounted locally on front/side wall, buttons live in local bezel */}
      <CopMount w={w} d={d} h={h} doorW={doorW} />

      {/* subtle cabin fill light */}
      <pointLight position={[0, h - 0.35, 0]} intensity={0.55} distance={4.4} decay={2} color="#ffe9c8" />

      {/* side wall finish hint strip (keeps etch/wood readable) */}
      {sideFinishInfo.code.startsWith('WOOD') || sideFinishInfo.code.startsWith('FM') ? (
        <mesh position={[-w / 2 + 0.047, wallCenterY, 0]} material={getPbrMaterial('dark')}>
          <boxGeometry args={[0.006, 0.025, d * 0.76]} />
        </mesh>
      ) : null}
    </group>
  );
}

function CargoCabin({ xrayOpacity = 1 }: { xrayOpacity?: number }) {
  const config = useAppStore((s) => s.config);
  const cap = getCapacitySpec(config.modelId, config.capacityId);
  const w = Math.max(1.6, (cap?.car_w_mm ?? 2200) / 1000);
  const d = Math.max(2.2, (cap?.car_d_mm ?? 2800) / 1000);
  const h = Math.max(2.25, (cap?.car_h_mm ?? 2500) / 1000);
  const doorW = Math.min(w - 0.45, Math.max(1.1, (cap?.door_w_mm ?? 1400) / 1000));
  const doorH = Math.min(h - 0.15, Math.max(2.1, (cap?.door_h_mm ?? 2200) / 1000));
  const sideReturn = (w - doorW) / 2;
  const wallOpacity = xrayOpacity < 0.99 ? Math.max(0.3, xrayOpacity) : 1;

  const mats = useMemo(
    () => ({
      wall: new THREE.MeshStandardMaterial({ color: '#73787c', metalness: 0.55, roughness: 0.55, transparent: wallOpacity < 1, opacity: wallOpacity, depthWrite: wallOpacity > 0.6 }),
      rib: new THREE.MeshStandardMaterial({ color: '#4b5054', metalness: 0.62, roughness: 0.48 }),
      floor: new THREE.MeshStandardMaterial({ color: '#a4a8aa', metalness: 0.72, roughness: 0.42 }),
      yellow: getPbrMaterial('yellow'),
      dark: getPbrMaterial('dark'),
      steel: getPbrMaterial('steel'),
      light: new THREE.MeshStandardMaterial({ color: '#fff4df', emissive: '#ffdf9f', emissiveIntensity: 1.6, roughness: 0.4 }),
    }),
    [wallOpacity],
  );
  const wallHeight = h - 0.06;
  const centerY = 0.06 + wallHeight / 2;

  return (
    <group>
      <mesh position={[0, 0.04, 0]} receiveShadow material={mats.floor}>
        <boxGeometry args={[w - 0.04, 0.08, d - 0.04]} />
      </mesh>
      {/* anti-slip diamond plate pattern hint */}
      {Array.from({ length: 10 }).map((_, i) => (
        <mesh key={`plate-${i}`} position={[-w / 2 + 0.35 + (i % 5) * ((w - 0.7) / 4), 0.083, -d / 2 + 0.45 + Math.floor(i / 5) * (d - 0.9)]} rotation={[0, i % 2 ? 0.6 : -0.6, 0]} material={mats.rib}>
          <boxGeometry args={[0.16, 0.008, 0.035]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`cside-${s}`} position={[s * (w / 2 - 0.025), centerY, 0]} material={mats.wall} castShadow receiveShadow={false}>
          <boxGeometry args={[0.05, wallHeight, d - 0.05]} />
        </mesh>
      ))}
      <mesh position={[0, centerY, -d / 2 + 0.025]} material={mats.wall} castShadow receiveShadow={false}>
        <boxGeometry args={[w - 0.05, wallHeight, 0.05]} />
      </mesh>
      {/* horizontal ribs / stiffeners */}
      {[0.5, 0.95, 1.4, 1.85, 2.25].filter((y) => y < h - 0.12).map((y) => (
        <group key={`rib-${y}`}>
          {[-1, 1].map((s) => (
            <mesh key={`s-${s}`} position={[s * (w / 2 - 0.06), y, 0]} material={mats.rib}>
              <boxGeometry args={[0.035, 0.075, d - 0.12]} />
            </mesh>
          ))}
          <mesh position={[0, y, -d / 2 + 0.062]} material={mats.rib}>
            <boxGeometry args={[w - 0.12, 0.075, 0.035]} />
          </mesh>
        </group>
      ))}
      {/* yellow impact bumper rails */}
      {[-1, 1].map((s) => (
        <group key={`bumper-${s}`}>
          <mesh position={[s * (w / 2 - 0.085), 0.86, 0]} material={mats.yellow}>
            <boxGeometry args={[0.075, 0.14, d - 0.35]} />
          </mesh>
          <mesh position={[s * (w / 2 - 0.085), 1.6, 0]} material={mats.yellow}>
            <boxGeometry args={[0.06, 0.09, d - 0.35]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.86, -d / 2 + 0.09]} material={mats.yellow}>
        <boxGeometry args={[w - 0.35, 0.14, 0.075]} />
      </mesh>
      {/* front returns */}
      {[-1, 1].map((s) => (
        <mesh key={`cargo-front-${s}`} position={[s * (doorW / 2 + sideReturn / 2), centerY, d / 2 - 0.025]} material={mats.wall} castShadow receiveShadow={false}>
          <boxGeometry args={[sideReturn, wallHeight, 0.05]} />
        </mesh>
      ))}
      <mesh position={[0, (doorH + h) / 2, d / 2 - 0.025]} material={mats.wall}>
        <boxGeometry args={[doorW + 0.1, Math.max(0.08, h - doorH), 0.05]} />
      </mesh>
      {/* heavy steel header & door guards */}
      <mesh position={[0, doorH + 0.06, d / 2 - 0.06]} material={mats.steel}>
        <boxGeometry args={[doorW + 0.22, 0.12, 0.05]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`guard-${s}`} position={[s * (doorW / 2 + 0.05), 1.0, d / 2 - 0.065]} material={mats.yellow}>
          <boxGeometry args={[0.12, 1.8, 0.055]} />
        </mesh>
      ))}
      {/* ceiling */}
      <CeilingAssembly code={config.ceiling} />
      {/* cargo fill light */}
      <pointLight position={[0, h - 0.4, 0]} intensity={0.7} distance={6} decay={2} color="#fff0d0" />
      {/* COP */}
      {sideReturn >= 0.4 ? (
        <group position={[doorW / 2 + sideReturn / 2, Math.min(1.25, h * 0.5), d / 2 - 0.06]} rotation={[0, Math.PI, 0]}>
          <CopAssembly3D />
        </group>
      ) : (
        <group position={[w / 2 - 0.06, Math.min(1.2, h * 0.5), d / 2 - 0.6]} rotation={[0, -Math.PI / 2, 0]}>
          <CopAssembly3D />
        </group>
      )}
    </group>
  );
}
