import { useMemo } from 'react';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';
import { computeEscalatorLengthMm, getEscalatorModel, outerWidthForStepWidth } from '../../data/catalog';

type ThemeKey = 'office' | 'mall' | 'hospital' | 'hotel' | 'transit' | 'cargo';

interface Theme {
  wall: string;
  wallAccent: string;
  floor: string;
  ceiling: string;
  trim: string;
  metal: string;
  accent: string;
  light: string;
  cove: string;
  roughness: number;
  metalness: number;
}

const THEMES: Record<ThemeKey, Theme> = {
  office: { wall: '#d7cfc1', wallAccent: '#b9ad9a', floor: '#c9c1b4', ceiling: '#efeae0', trim: '#6e5b46', metal: '#8b7b68', accent: '#c8102e', light: '#fff1d8', cove: '#ffe3b0', roughness: 0.72, metalness: 0.04 },
  mall: { wall: '#e6e1d8', wallAccent: '#bfc6c9', floor: '#d4cec4', ceiling: '#f1eee7', trim: '#5b5d61', metal: '#a9afb4', accent: '#c9a227', light: '#fff7e6', cove: '#ffe8bd', roughness: 0.62, metalness: 0.05 },
  hospital: { wall: '#e5eeec', wallAccent: '#c2d2d0', floor: '#ccd9d6', ceiling: '#f0f6f4', trim: '#7e9092', metal: '#b8c5c6', accent: '#2a8c86', light: '#f2fbf8', cove: '#dbf7f0', roughness: 0.58, metalness: 0.08 },
  hotel: { wall: '#2f2822', wallAccent: '#43362b', floor: '#756a5c', ceiling: '#241f1b', trim: '#b58c4a', metal: '#9c7c45', accent: '#c9a766', light: '#ffd7a1', cove: '#ffbf73', roughness: 0.52, metalness: 0.18 },
  transit: { wall: '#b3bbc1', wallAccent: '#7d8790', floor: '#b4b9bc', ceiling: '#d7dde1', trim: '#3e464d', metal: '#aab3b9', accent: '#d9a400', light: '#f2f7ff', cove: '#dcecff', roughness: 0.5, metalness: 0.22 },
  cargo: { wall: '#777a7c', wallAccent: '#5d6062', floor: '#888a89', ceiling: '#646769', trim: '#2f3234', metal: '#9ca0a2', accent: '#e0aa00', light: '#f7f0df', cove: '#fff1c6', roughness: 0.88, metalness: 0.04 },
};

const floorTextureCache = new Map<string, THREE.CanvasTexture>();
function getFloorTexture(theme: ThemeKey): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (floorTextureCache.has(theme)) return floorTextureCache.get(theme)!;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const cols: Record<ThemeKey, [string, string, string]> = {
    office: ['#c9c0b1', '#bfb5a5', '#d2cabd'],
    mall: ['#d6d0c5', '#cbc4b8', '#dcd6cc'],
    hospital: ['#ccd9d6', '#c2d1ce', '#d4e0dd'],
    hotel: ['#6d6254', '#5f5549', '#786d5e'],
    transit: ['#b4b9bc', '#a9afb2', '#bdc2c4'],
    cargo: ['#888a89', '#7e8080', '#929493'],
  };
  const [a, b, d] = cols[theme];
  ctx.fillStyle = a;
  ctx.fillRect(0, 0, 512, 512);
  const tile = 128;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? b : d;
      ctx.globalAlpha = 0.35 + ((x * 7 + y * 13) % 5) * 0.03;
      ctx.fillRect(x * tile + 2, y * tile + 2, tile - 4, tile - 4);
    }
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(30,30,30,0.18)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(i * tile, 0); ctx.lineTo(i * tile, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * tile); ctx.lineTo(512, i * tile); ctx.stroke();
  }
  for (let i = 0; i < 500; i++) {
    const v = 40 + ((i * 37) % 70);
    ctx.fillStyle = `rgba(${v},${v},${v},0.045)`;
    ctx.fillRect((i * 97) % 512, (i * 53) % 512, 2 + (i % 4), 2 + (i % 3));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.repeat.set(7, 7);
  floorTextureCache.set(theme, tex);
  return tex;
}

function Box({
  size,
  position,
  material,
  rotation,
  receiveShadow,
}: {
  size: [number, number, number];
  position: [number, number, number];
  material: THREE.Material;
  rotation?: [number, number, number];
  receiveShadow?: boolean;
}) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow={receiveShadow ?? true} material={material}>
      <boxGeometry args={size} />
    </mesh>
  );
}

export function EnclosedEnvironment() {
  const productMode = useAppStore((s) => s.productMode);
  const productCategory = useAppStore((s) => s.productCategory);
  const useCase = useAppStore((s) => s.useCase);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const escalatorConfig = useAppStore((s) => s.escalatorConfig);
  const conveyorConfig = useAppStore((s) => s.conveyorConfig);
  const config = productCategory === 'conveyor' ? conveyorConfig : escalatorConfig;
  const themeKey: ThemeKey = (useCase as ThemeKey) ?? (productMode === 'escalator' ? 'mall' : 'office');
  const theme = THEMES[themeKey] ?? THEMES.office;

  const mats = useMemo(() => {
    const floorTex = getFloorTexture(themeKey);
    return {
      wall: new THREE.MeshStandardMaterial({ color: theme.wall, roughness: theme.roughness, metalness: theme.metalness }),
      accent: new THREE.MeshStandardMaterial({ color: theme.wallAccent, roughness: theme.roughness + 0.05, metalness: theme.metalness }),
      floor: new THREE.MeshStandardMaterial({ color: floorTex ? '#ffffff' : theme.floor, map: floorTex ?? null, roughness: 0.46, metalness: 0.05 }),
      ceiling: new THREE.MeshStandardMaterial({ color: theme.ceiling, roughness: 0.82, metalness: 0.02 }),
      trim: new THREE.MeshStandardMaterial({ color: theme.trim, roughness: 0.38, metalness: 0.55 }),
      metal: new THREE.MeshStandardMaterial({ color: theme.metal, roughness: 0.28, metalness: 0.82 }),
      accentPaint: new THREE.MeshStandardMaterial({ color: theme.accent, roughness: 0.42, metalness: 0.25 }),
      light: new THREE.MeshStandardMaterial({ color: theme.light, emissive: theme.light, emissiveIntensity: 1.25, roughness: 0.4 }),
      cove: new THREE.MeshStandardMaterial({ color: theme.cove, emissive: theme.cove, emissiveIntensity: 1.45, roughness: 0.4 }),
      glass: new THREE.MeshStandardMaterial({ color: '#b9d6e2', transparent: true, opacity: 0.22, roughness: 0.06, metalness: 0.15, depthWrite: false }),
      dark: new THREE.MeshStandardMaterial({ color: '#1d2024', roughness: 0.6, metalness: 0.35 }),
    };
  }, [theme, themeKey]);

  const coreMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: theme.wallAccent,
        roughness: theme.roughness,
        metalness: theme.metalness,
        transparent: xrayMode,
        opacity: xrayMode ? 0.14 : 1,
        depthWrite: !xrayMode,
      }),
    [theme, xrayMode],
  );
  const coreTrim = useMemo(
    () => new THREE.MeshStandardMaterial({ color: theme.trim, roughness: 0.35, metalness: 0.62 }),
    [theme],
  );

  if (productMode === 'escalator') {
    const spec = getEscalatorModel(config.modelId);
    const isWalk = spec.id === 'FEW';
    const riseM = isWalk ? 0 : Math.max(0, config.riseMm / 1000);
    const lengthM = isWalk ? Math.max(6, Math.min(24, config.riseMm / 1000)) : Math.max(6, computeEscalatorLengthMm(config.modelId, config.riseMm) / 1000);
    const halfL = lengthM / 2;
    const slabY = isWalk ? 0 : Math.max(2.2, Math.min(9.5, riseM));
    const slabEdgeZ = -halfL;
    const roomX = 12;
    const roomZ = 16;
    const ceilY = 11.6;
    const holeHalfW = outerWidthForStepWidth(config.modelId, config.stepWidthMm) / 2000 + 0.28;
    const holeHalfL = halfL + 1.15;
    const pitFloorY = -1.28;
    return (
      <group>
        {/* floor built around escalator pit opening */}
        <mesh position={[-(roomX + holeHalfW) / 2, -0.02, 0]} receiveShadow material={mats.floor}>
          <boxGeometry args={[roomX - holeHalfW, 0.04, roomZ * 2]} />
        </mesh>
        <mesh position={[(roomX + holeHalfW) / 2, -0.02, 0]} receiveShadow material={mats.floor}>
          <boxGeometry args={[roomX - holeHalfW, 0.04, roomZ * 2]} />
        </mesh>
        <mesh position={[0, -0.02, (roomZ + holeHalfL) / 2]} receiveShadow material={mats.floor}>
          <boxGeometry args={[holeHalfW * 2, 0.04, roomZ - holeHalfL]} />
        </mesh>
        <mesh position={[0, -0.02, -(roomZ + holeHalfL) / 2]} receiveShadow material={mats.floor}>
          <boxGeometry args={[holeHalfW * 2, 0.04, roomZ - holeHalfL]} />
        </mesh>
        {/* pit walls + pit base */}
        <mesh position={[-holeHalfW, (pitFloorY - 0.04) / 2, 0]} material={mats.dark}>
          <boxGeometry args={[0.12, Math.abs(pitFloorY) - 0.04, holeHalfL * 2]} />
        </mesh>
        <mesh position={[holeHalfW, (pitFloorY - 0.04) / 2, 0]} material={mats.dark}>
          <boxGeometry args={[0.12, Math.abs(pitFloorY) - 0.04, holeHalfL * 2]} />
        </mesh>
        <mesh position={[0, (pitFloorY - 0.04) / 2, -holeHalfL]} material={mats.dark}>
          <boxGeometry args={[holeHalfW * 2, Math.abs(pitFloorY) - 0.04, 0.12]} />
        </mesh>
        <mesh position={[0, (pitFloorY - 0.04) / 2, holeHalfL]} material={mats.dark}>
          <boxGeometry args={[holeHalfW * 2, Math.abs(pitFloorY) - 0.04, 0.12]} />
        </mesh>
        <mesh position={[0, pitFloorY, 0]} material={mats.accent}>
          <boxGeometry args={[holeHalfW * 2, 0.06, holeHalfL * 2]} />
        </mesh>
        {/* ceiling */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, ceilY, 0]} material={mats.ceiling}>
          <planeGeometry args={[roomX * 2, roomZ * 2]} />
        </mesh>
        {/* side walls */}
        <Box size={[0.3, ceilY, roomZ * 2]} position={[-roomX, ceilY / 2, 0]} material={mats.wall} />
        <Box size={[0.3, ceilY, roomZ * 2]} position={[roomX, ceilY / 2, 0]} material={mats.wall} />
        {/* end walls */}
        <Box size={[roomX * 2, ceilY, 0.3]} position={[0, ceilY / 2, -roomZ]} material={mats.wall} />
        <Box size={[roomX * 2, ceilY, 0.3]} position={[0, ceilY / 2, roomZ]} material={mats.wall} />

        {/* skirting and shadow reveals */}
        <Box size={[roomX * 2, 0.16, 0.1]} position={[0, 0.08, roomZ - 0.16]} material={mats.trim} />
        <Box size={[roomX * 2, 0.16, 0.1]} position={[0, 0.08, -roomZ + 0.16]} material={mats.trim} />
        <Box size={[0.1, 0.16, roomZ * 2]} position={[-roomX + 0.16, 0.08, 0]} material={mats.trim} />
        <Box size={[0.1, 0.16, roomZ * 2]} position={[roomX - 0.16, 0.08, 0]} material={mats.trim} />

        {/* ceiling coffers + luminous strips */}
        {[-8, -3, 2, 7].map((z) => (
          <group key={`coffer-${z}`}>
            <Box size={[roomX * 1.8, 0.18, 0.28]} position={[0, ceilY - 0.12, z]} material={mats.ceiling} />
            <Box size={[roomX * 1.45, 0.04, 0.16]} position={[0, ceilY - 0.23, z]} material={mats.light} />
          </group>
        ))}
        {[-7, -3.5, 0, 3.5, 7].map((x) => (
          <Box key={`ribx-${x}`} size={[0.14, 0.5, roomZ * 1.92]} position={[x, ceilY - 0.32, 0]} material={mats.accent} />
        ))}

        {/* upper mezzanine slab for inclined escalators */}
        {!isWalk && slabEdgeZ > -roomZ + 0.5 ? (
          <group>
            <Box size={[roomX * 2, 0.26, Math.max(0.4, slabEdgeZ + roomZ)]} position={[0, slabY - 0.13, (slabEdgeZ - roomZ) / 2]} material={mats.floor} />
            <Box size={[roomX * 2, 0.42, 0.18]} position={[0, slabY - 0.2, slabEdgeZ]} material={mats.accent} />
            {/* mezzanine fascia light */}
            <Box size={[roomX * 2, 0.05, 0.04]} position={[0, slabY - 0.07, slabEdgeZ + 0.1]} material={mats.cove} />
            {/* glass guardrails either side of escalator opening */}
            {[-1, 1].map((side) => {
              const inner = 1.45;
              const outer = roomX - 0.1;
              const w = outer - inner;
              const cx = side * (inner + w / 2);
              return (
                <group key={`guard-${side}`}>
                  <mesh position={[cx, slabY + 0.55, slabEdgeZ + 0.04]} material={mats.glass}>
                    <boxGeometry args={[w, 1.1, 0.03]} />
                  </mesh>
                  <Box size={[w, 0.045, 0.05]} position={[cx, slabY + 1.13, slabEdgeZ + 0.04]} material={mats.metal} />
                  <Box size={[0.05, 1.1, 0.06]} position={[side * inner, slabY + 0.55, slabEdgeZ + 0.04]} material={mats.metal} />
                </group>
              );
            })}
          </group>
        ) : null}

        {/* wall storefront bays / facade rhythm */}
        {[-10, -5, 0, 5, 10].map((z) => (
          <group key={`bay-${z}`}>
            <Box size={[0.1, 3.6, 3.2]} position={[-roomX + 0.26, 4.2 + (slabY > 3 ? 0.6 : 0), z]} material={mats.accent} />
            <Box size={[0.1, 3.6, 3.2]} position={[roomX - 0.26, 4.2 + (slabY > 3 ? 0.6 : 0), z]} material={mats.accent} />
            <mesh position={[-roomX + 0.34, 4.7 + (slabY > 3 ? 0.6 : 0), z]} rotation={[0, Math.PI / 2, 0]} material={mats.glass}>
              <planeGeometry args={[2.6, 2.4]} />
            </mesh>
            <mesh position={[roomX - 0.34, 4.7 + (slabY > 3 ? 0.6 : 0), z]} rotation={[0, -Math.PI / 2, 0]} material={mats.glass}>
              <planeGeometry args={[2.6, 2.4]} />
            </mesh>
          </group>
        ))}

        {/* end wall feature panels */}
        <Box size={[10, 3.2, 0.12]} position={[0, 2.5, -roomZ + 0.25]} material={mats.accent} />
        <Box size={[9.2, 0.08, 0.08]} position={[0, 2.5, -roomZ + 0.34]} material={mats.cove} />
        <Box size={[12, 2.6, 0.12]} position={[0, 1.6, roomZ - 0.25]} material={mats.accent} />
        <Box size={[0.08, 2.2, 0.08]} position={[-6, 1.6, roomZ - 0.33]} material={mats.accentPaint} />
        <Box size={[0.08, 2.2, 0.08]} position={[6, 1.6, roomZ - 0.33]} material={mats.accentPaint} />

        {/* corner columns */}
        {[-roomX + 0.35, roomX - 0.35].map((x) => [-roomZ + 0.35, roomZ - 0.35].map((z) => (
          <Box key={`col-${x}-${z}`} size={[0.55, ceilY, 0.55]} position={[x, ceilY / 2, z]} material={mats.trim} />
        )))}
      </group>
    );
  }

  // ── Elevator lobby / architectural room ──
  const roomX = 6;
  const roomZmin = -5;
  const roomZmax = 9;
  const roomY = 4.4;
  const coreHalf = 1.62;
  const coreDepthBack = -1.55;
  const coreDepthFront = 1.58;

  return (
    <group>
      {/* floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 2]} receiveShadow material={mats.floor}>
        <planeGeometry args={[roomX * 2, roomZmax - roomZmin]} />
      </mesh>
      {/* ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, roomY, 2]} material={mats.ceiling}>
        <planeGeometry args={[roomX * 2, roomZmax - roomZmin]} />
      </mesh>
      {/* side walls */}
      <Box size={[0.25, roomY, 14]} position={[-roomX, roomY / 2, 2]} material={mats.wall} />
      <Box size={[0.25, roomY, 14]} position={[roomX, roomY / 2, 2]} material={mats.wall} />
      {/* front wall behind camera */}
      <Box size={[roomX * 2, roomY, 0.25]} position={[0, roomY / 2, roomZmax]} material={mats.wall} />
      {/* back wall */}
      <Box size={[roomX * 2, roomY, 0.25]} position={[0, roomY / 2, roomZmin]} material={mats.wall} />
      {/* feature back wall panel behind lift core */}
      <Box size={[8.8, 3.4, 0.12]} position={[0, 2.1, roomZmin + 0.2]} material={mats.accent} />
      <Box size={[8.0, 0.07, 0.08]} position={[0, 3.45, roomZmin + 0.28]} material={mats.cove} />

      {/* skirting */}
      <Box size={[roomX * 2, 0.14, 0.08]} position={[0, 0.07, roomZmin + 0.16]} material={mats.trim} />
      <Box size={[roomX * 2, 0.14, 0.08]} position={[0, 0.07, roomZmax - 0.16]} material={mats.trim} />
      <Box size={[0.08, 0.14, 14]} position={[-roomX + 0.16, 0.07, 2]} material={mats.trim} />
      <Box size={[0.08, 0.14, 14]} position={[roomX - 0.16, 0.07, 2]} material={mats.trim} />

      {/* elevator core cladding wrap */}
      <Box size={[0.14, roomY, coreDepthFront - coreDepthBack]} position={[-coreHalf, roomY / 2, (coreDepthBack + coreDepthFront) / 2]} material={coreMat} />
      <Box size={[0.14, roomY, coreDepthFront - coreDepthBack]} position={[coreHalf, roomY / 2, (coreDepthBack + coreDepthFront) / 2]} material={coreMat} />
      <Box size={[coreHalf * 2 + 0.28, roomY, 0.16]} position={[0, roomY / 2, coreDepthBack]} material={coreMat} />
      {/* core header above portal */}
      <Box size={[coreHalf * 2 + 0.28, roomY - 2.48, 0.18]} position={[0, (roomY + 2.48) / 2, coreDepthFront]} material={coreMat} />
      {/* vertical corner reveal trims */}
      {[-coreHalf, coreHalf].map((x) => (
        <Box key={`coretrim-${x}`} size={[0.035, roomY, 0.035]} position={[x, roomY / 2, coreDepthFront + 0.09]} material={coreTrim} />
      ))}

      {/* scenario-specific architecture */}
      {themeKey === 'office' ? (
        <group>
          {/* linear cove ceiling */}
          {[-1.2, 0.2, 1.6, 3.0, 4.4, 5.8, 7.2].map((z) => (
            <group key={`cove-${z}`}>
              <Box size={[11.2, 0.12, 0.16]} position={[0, roomY - 0.14, z]} material={mats.accent} />
              <Box size={[10.6, 0.035, 0.09]} position={[0, roomY - 0.22, z]} material={mats.cove} />
            </group>
          ))}
          {/* bronze mullions */}
          {[-4.8, -3.4, -2.1, 2.1, 3.4, 4.8].map((x) => (
            <Box key={`mull-${x}`} size={[0.07, roomY, 0.08]} position={[x, roomY / 2, roomZmin + 0.34]} material={mats.trim} />
          ))}
          {/* travertine wall dados */}
          <Box size={[0.08, 1.1, 13.4]} position={[-roomX + 0.2, 0.55, 2]} material={mats.accent} />
          <Box size={[0.08, 1.1, 13.4]} position={[roomX - 0.2, 0.55, 2]} material={mats.accent} />
          {/* reception console silhouette */}
          <Box size={[2.2, 0.95, 0.65]} position={[-3.9, 0.48, 4.6]} material={mats.trim} />
          <Box size={[2.28, 0.08, 0.72]} position={[-3.9, 0.99, 4.6]} material={mats.metal} />
        </group>
      ) : null}

      {themeKey === 'hospital' ? (
        <group>
          {/* corridor ceiling troffers */}
          {[-3.5, -1.5, 0.5, 2.5, 4.5, 6.5].map((z) => (
            <group key={`troff-${z}`}>
              <Box size={[2.6, 0.06, 0.8]} position={[0, roomY - 0.06, z]} material={mats.light} />
              <Box size={[2.9, 0.03, 1.06]} position={[0, roomY - 0.02, z]} material={mats.metal} />
            </group>
          ))}
          {/* stainless crash rails both sides */}
          {[-roomX + 0.26, roomX - 0.26].map((x) => (
            <group key={`rail-${x}`}>
              <Box size={[0.06, 0.12, 12.8]} position={[x, 1.0, 2]} material={mats.metal} />
              <Box size={[0.06, 0.06, 12.8]} position={[x, 0.25, 2]} material={mats.trim} />
            </group>
          ))}
          {/* sanitization alcove accent */}
          <Box size={[1.5, 2.2, 0.1]} position={[4.3, 1.4, 3.6]} material={mats.accent} />
          <Box size={[1.2, 0.08, 0.12]} position={[4.3, 2.55, 3.52]} material={mats.metal} />
        </group>
      ) : null}

      {themeKey === 'hotel' ? (
        <group>
          {/* fluted walnut panels */}
          {Array.from({ length: 11 }).map((_, i) => {
            const x = -5 + i;
            return <Box key={`flute-l-${i}`} size={[0.16, 3.4, 0.08]} position={[-roomX + 0.23, 2.05, x]} material={mats.accent} />;
          })}
          {[-4.2, -2.8, 2.8, 4.2].map((x) => (
            <group key={`sconce-${x}`}>
              <Box size={[0.42, 0.72, 0.05]} position={[x, 2.35, roomZmin + 0.35]} material={mats.metal} />
              <Box size={[0.24, 0.46, 0.02]} position={[x, 2.35, roomZmin + 0.4]} material={mats.cove} />
            </group>
          ))}
          {/* brass ceiling ribbons */}
          {[-1.0, 1.2, 3.4, 5.6, 7.8].map((z) => (
            <Box key={`ribbon-${z}`} size={[11.6, 0.07, 0.12]} position={[0, roomY - 0.1, z]} material={mats.trim} />
          ))}
          {/* stone floor inlay border */}
          <Box size={[11.0, 0.012, 0.08]} position={[0, 0.01, 3.2]} material={mats.metal} />
          <Box size={[11.0, 0.012, 0.08]} position={[0, 0.01, 6.2]} material={mats.metal} />
        </group>
      ) : null}

      {themeKey === 'mall' ? (
        <group>
          {/* retail facade bands & light coves */}
          {[-3.8, -1.9, 0.0, 1.9, 3.8, 5.7, 7.6].map((z) => (
            <group key={`mall-cove-${z}`}>
              <Box size={[11.4, 0.14, 0.18]} position={[0, roomY - 0.16, z]} material={mats.accent} />
              <Box size={[10.8, 0.04, 0.1]} position={[0, roomY - 0.25, z]} material={mats.light} />
            </group>
          ))}
          {[-4.6, -3.5, 3.5, 4.6].map((x) => (
            <group key={`store-${x}`}>
              <Box size={[0.92, 2.4, 0.08]} position={[x, 1.5, roomZmin + 0.3]} material={mats.accent} />
              <mesh position={[x, 1.65, roomZmin + 0.36]} material={mats.glass}>
                <planeGeometry args={[0.72, 1.9]} />
              </mesh>
            </group>
          ))}
          {/* planter / bench */}
          <Box size={[1.9, 0.45, 0.75]} position={[4.2, 0.23, 4.4]} material={mats.trim} />
          <Box size={[2.0, 0.07, 0.85]} position={[4.2, 0.48, 4.4]} material={mats.metal} />
        </group>
      ) : null}

      {themeKey === 'transit' ? (
        <group>
          {Array.from({ length: 15 }).map((_, i) => (
            <Box key={`baffle-${i}`} size={[0.13, 0.42, 13.4]} position={[-5.1 + i * 0.73, roomY - 0.24, 2]} material={mats.accent} />
          ))}
          <Box size={[10.2, 0.05, 13.0]} position={[0, roomY - 0.05, 2]} material={mats.light} />
          {/* wayfinding yellow band */}
          <Box size={[0.06, 0.2, 13.0]} position={[-roomX + 0.2, 2.35, 2]} material={mats.accentPaint} />
          <Box size={[0.06, 0.2, 13.0]} position={[roomX - 0.2, 2.35, 2]} material={mats.accentPaint} />
          <Box size={[8.2, 0.03, 0.1]} position={[0, roomY - 0.32, 4.4]} material={mats.cove} />
        </group>
      ) : null}

      {themeKey === 'cargo' ? (
        <group>
          {[-3.4, -1.7, 0, 1.7, 3.4, 5.1, 6.8].map((z) => (
            <Box key={`cargo-beam-${z}`} size={[11.8, 0.2, 0.24]} position={[0, roomY - 0.18, z]} material={mats.trim} />
          ))}
          {[-4.6, -2.2, 2.2, 4.6].map((x) => (
            <group key={`bay-${x}`}>
              <Box size={[0.22, 0.9, 0.22]} position={[x, 0.45, 4.8]} material={mats.accentPaint} />
              <Box size={[0.26, 0.1, 0.26]} position={[x, 0.92, 4.8]} material={mats.dark} />
            </group>
          ))}
          {/* high-bay lanterns */}
          {[-2.2, 2.2].map((x) => (
            <group key={`baylight-${x}`}>
              <Box size={[0.5, 0.14, 0.5]} position={[x, roomY - 0.45, 2.2]} material={mats.dark} />
              <Box size={[0.36, 0.03, 0.36]} position={[x, roomY - 0.54, 2.2]} material={mats.light} />
            </group>
          ))}
          {/* yellow floor safety stripes */}
          <Box size={[10.4, 0.012, 0.12]} position={[0, 0.01, 2.6]} material={mats.accentPaint} />
          <Box size={[10.4, 0.012, 0.12]} position={[0, 0.01, 2.85]} material={mats.dark} />
        </group>
      ) : null}
    </group>
  );
}
