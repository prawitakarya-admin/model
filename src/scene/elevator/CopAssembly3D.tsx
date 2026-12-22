import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { getCopSpec } from '../../data/catalog';
import { getPbrMaterial } from '../materials/pbrLibrary';

const PANEL_W = 0.30;
const PANEL_H = 1.32;
const BUTTON_COLS = [-0.065, 0.065];
const ROW_Y = [-0.34, -0.22, -0.1, 0.02, 0.14, 0.26];

export function CopAssembly3D({ interactive = true }: { interactive?: boolean }) {
  const cop = useAppStore((s) => s.config.cop);
  const display = useAppStore((s) => s.config.display);
  const button = useAppStore((s) => s.config.button);
  const auxiliary = useAppStore((s) => s.config.auxiliaryDisabilityCop);
  const pressedFloor = useAppStore((s) => s.pressedFloor);
  const setPressedFloor = useAppStore((s) => s.setPressedFloor);
  const spec = getCopSpec(cop);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textureRef = useRef<THREE.CanvasTexture | null>(null);
  if (!canvasRef.current && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    canvasRef.current = c;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    textureRef.current = t;
  }

  useEffect(() => {
    const c = canvasRef.current;
    const tex = textureRef.current;
    if (!c || !tex) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    const bg = display === 'lcd-10' || display === 'lcd-8' || display === 'lcd-7' ? '#07141d' : '#090c0e';
    const ink = display === 'dot-matrix' ? '#ffb347' : '#78e4ff';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(120,228,255,0.18)';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    if (display === 'dot-matrix') {
      ctx.fillStyle = 'rgba(255,179,71,0.07)';
      for (let y = 16; y < h; y += 12) for (let x = 16; x < w; x += 12) ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 150px "JetBrains Mono Variable", monospace';
    ctx.fillText(String(pressedFloor), w * 0.5, h * 0.55);
    ctx.font = 'bold 30px "Inter Variable", sans-serif';
    ctx.fillText('▲', w * 0.82, h * 0.36);
    ctx.font = '500 24px "Inter Variable", sans-serif';
    ctx.fillStyle = 'rgba(200,235,245,0.72)';
    ctx.fillText(spec.code.replace('COB', 'COB '), w * 0.76, h * 0.74);
    ctx.fillStyle = 'rgba(120,228,255,0.8)';
    ctx.fillRect(28, h - 36, 132, 10);
    ctx.fillStyle = 'rgba(120,228,255,0.22)';
    ctx.fillRect(28, h - 56, 88, 8);
    tex.needsUpdate = true;
  }, [pressedFloor, display, spec.code]);

  const mats = useMemo(
    () => ({
      body: getPbrMaterial('dark'),
      face: getPbrMaterial('hairline'),
      mirror: getPbrMaterial('mirror'),
      dark: getPbrMaterial('dark'),
      ledOn: new THREE.MeshStandardMaterial({ color: '#eafaff', emissive: '#5fd8ff', emissiveIntensity: 2.0, roughness: 0.3 }),
      ledOff: new THREE.MeshStandardMaterial({ color: '#2c3b43', emissive: '#19323d', emissiveIntensity: 0.25, roughness: 0.45 }),
      buttonFace: getPbrMaterial('steel'),
      red: new THREE.MeshStandardMaterial({ color: '#b31922', emissive: '#4d0509', emissiveIntensity: 0.55, roughness: 0.35 }),
      key: getPbrMaterial('mirror'),
      glass: new THREE.MeshStandardMaterial({ color: '#bfe8f7', transparent: true, opacity: 0.16, roughness: 0.06, metalness: 0.1, depthWrite: false }),
      amber: new THREE.MeshStandardMaterial({ color: '#ffca6a', emissive: '#ffa72c', emissiveIntensity: 1.5, roughness: 0.35 }),
    }),
    [],
  );

  const panelTop = PANEL_H / 2;
  const panelBottom = -PANEL_H / 2;
  const buttons = useMemo(
    () => Array.from({ length: 12 }, (_, i) => {
      const floor = i + 1;
      const row = Math.floor((floor - 1) / 2);
      const col = (floor - 1) % 2;
      return { floor, x: BUTTON_COLS[col], y: ROW_Y[row] };
    }),
    [],
  );

  return (
    <group>
      {/* outer bezel body strictly wrapping all buttons */}
      <mesh position={[0, 0, 0]} castShadow material={mats.body}>
        <boxGeometry args={[PANEL_W + 0.034, PANEL_H + 0.034, 0.03]} />
      </mesh>
      <mesh position={[0, 0, 0.017]} material={mats.face}>
        <boxGeometry args={[PANEL_W, PANEL_H, 0.012]} />
      </mesh>
      {/* outer bright trim */}
      {[-1, 1].map((s) => (
        <mesh key={`v-${s}`} position={[s * (PANEL_W / 2 + 0.005), 0, 0.027]} material={mats.mirror}>
          <boxGeometry args={[0.012, PANEL_H, 0.008]} />
        </mesh>
      ))}
      <mesh position={[0, panelTop + 0.004, 0.027]} material={mats.mirror}>
        <boxGeometry args={[PANEL_W + 0.022, 0.012, 0.008]} />
      </mesh>
      <mesh position={[0, panelBottom - 0.004, 0.027]} material={mats.mirror}>
        <boxGeometry args={[PANEL_W + 0.022, 0.012, 0.008]} />
      </mesh>

      {/* display window, inside bezel top */}
      <mesh position={[0, 0.51, 0.025]} material={mats.dark}>
        <boxGeometry args={[0.248, 0.16, 0.012]} />
      </mesh>
      {textureRef.current ? (
        <mesh position={[0, 0.51, 0.0315]}>
          <planeGeometry args={[0.226, 0.136]} />
          <meshBasicMaterial map={textureRef.current} toneMapped={false} />
        </mesh>
      ) : null}
      <mesh position={[0, 0.51, 0.034]} material={mats.glass}>
        <planeGeometry args={[0.228, 0.138]} />
      </mesh>

      {/* speaker louver grille */}
      {[-0.032, 0, 0.032].map((y) => (
        <mesh key={`louver-${y}`} position={[0, 0.405 + y * 0.45, 0.027]} material={mats.dark}>
          <boxGeometry args={[0.11, 0.008, 0.004]} />
        </mesh>
      ))}

      {/* floor buttons grid — 2 cols × 6 rows within strict normalized bounds */}
      {buttons.map(({ floor, x, y }) => {
        const selected = floor === pressedFloor;
        return (
          <group
            key={`btn-${floor}`}
            position={[x, y, 0.03]}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (interactive) setPressedFloor(floor);
            }}
          >
            {/* LED ring/backplate */}
            {button === 'BC001' ? (
              <mesh position={[0, 0, 0.001]} material={selected ? mats.ledOn : mats.ledOff}>
                <ringGeometry args={[0.030, 0.039, 28]} />
              </mesh>
            ) : (
              <mesh position={[0, 0, 0.001]} material={selected ? mats.ledOn : mats.ledOff}>
                <planeGeometry args={[0.078, 0.078]} />
              </mesh>
            )}
            {/* button body */}
            {button === 'BC001' ? (
              <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.012]} material={mats.buttonFace}>
                <cylinderGeometry args={[0.031, 0.033, 0.012, 24]} />
              </mesh>
            ) : (
              <mesh position={[0, 0, 0.012]} material={mats.buttonFace}>
                <boxGeometry args={[0.064, 0.064, 0.012]} />
              </mesh>
            )}
            {/* embossed grip dot */}
            <mesh position={[0, 0, 0.019]} material={selected ? mats.ledOn : mats.dark}>
              <circleGeometry args={[0.007, 12]} />
            </mesh>
            {selected ? (
              <mesh position={[0, 0, 0.021]} material={mats.ledOn}>
                <ringGeometry args={[0.011, 0.014, 16]} />
              </mesh>
            ) : null}
          </group>
        );
      })}

      {/* emergency stop mushroom + key switch + door controls, all inside bezel */}
      <group position={[-0.055, -0.455, 0.032]}>
        <mesh material={mats.dark}>
          <ringGeometry args={[0.023, 0.03, 24]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.012]} material={mats.red}>
          <cylinderGeometry args={[0.021, 0.018, 0.02, 24]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.024]} material={mats.red}>
          <cylinderGeometry args={[0.012, 0.012, 0.008, 20]} />
        </mesh>
      </group>
      <group position={[0.06, -0.455, 0.032]}>
        <mesh material={mats.dark}>
          <ringGeometry args={[0.018, 0.025, 20]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.01]} material={mats.key}>
          <cylinderGeometry args={[0.013, 0.013, 0.01, 18]} />
        </mesh>
        <mesh position={[0, 0, 0.018]} rotation={[0, 0, 0.5]} material={mats.dark}>
          <boxGeometry args={[0.006, 0.018, 0.004]} />
        </mesh>
      </group>
      {/* door open / close small buttons */}
      {[-1, 1].map((s) => (
        <mesh
          key={`door-btn-${s}`}
          position={[s * 0.045, -0.555, 0.032]}
          rotation={[Math.PI / 2, 0, 0]}
          material={mats.buttonFace}
        >
          <cylinderGeometry args={[0.014, 0.015, 0.012, 18]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`door-led-${s}`} position={[s * 0.045, -0.555, 0.039]} material={mats.amber}>
          <ringGeometry args={[0.007, 0.011, 14]} />
        </mesh>
      ))}

      {/* small model/instruction plate bottom */}
      <mesh position={[0, -0.615, 0.025]} material={mats.mirror}>
        <boxGeometry args={[0.17, 0.016, 0.004]} />
      </mesh>

      {/* optional CD-400 auxiliary disability COP below main panel */}
      {auxiliary ? (
        <group position={[0, -0.79, 0]}>
          <mesh material={mats.body}>
            <boxGeometry args={[0.21, 0.2, 0.026]} />
          </mesh>
          <mesh position={[0, 0, 0.015]} material={mats.face}>
            <boxGeometry args={[0.19, 0.18, 0.01]} />
          </mesh>
          {[-0.5, 0, 0.5].map((dy) => (
            <mesh key={`aux-${dy}`} position={[0, dy * 0.1, 0.022]} rotation={[Math.PI / 2, 0, 0]} material={mats.buttonFace}>
              <cylinderGeometry args={[0.022, 0.024, 0.01, 20]} />
            </mesh>
          ))}
          <mesh position={[-0.058, -0.058, 0.024]} material={mats.ledOn}>
            <ringGeometry args={[0.025, 0.029, 18]} />
          </mesh>
          <mesh position={[0, 0.005, 0.022]} material={mats.dark}>
            <boxGeometry args={[0.12, 0.012, 0.004]} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}
