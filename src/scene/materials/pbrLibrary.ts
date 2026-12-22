import * as THREE from 'three';

export type PbrKey =
  | 'steel'
  | 'hairline'
  | 'mirror'
  | 'darkTi'
  | 'goldTi'
  | 'bronzeTi'
  | 'champagneTi'
  | 'yellow'
  | 'red'
  | 'rubber'
  | 'glass'
  | 'walnut'
  | 'terrazzo'
  | 'travertine'
  | 'concrete'
  | 'truss'
  | 'led'
  | 'dark';

const cache = new Map<string, THREE.MeshStandardMaterial>();
let woodTex: THREE.CanvasTexture | null = null;
let stoneTex: THREE.CanvasTexture | null = null;

function makeWoodTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (woodTex) return woodTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#6e4e34';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 72; i++) {
    const x = (i * 19) % 256;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(48,29,16,0.55)' : 'rgba(150,112,76,0.32)';
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 8, 70, x - 9, 160, x + 5, 256);
    ctx.stroke();
  }
  woodTex = new THREE.CanvasTexture(c);
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  woodTex.repeat.set(2, 2);
  woodTex.colorSpace = THREE.SRGBColorSpace;
  return woodTex;
}

function makeStoneTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (stoneTex) return stoneTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#d3ccbf';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 80; i++) {
    const y = (i * 29) % 256;
    ctx.strokeStyle = i % 4 === 0 ? 'rgba(120,108,92,0.22)' : 'rgba(250,246,238,0.18)';
    ctx.lineWidth = 1 + (i % 2);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(80, y + 12, 170, y - 16, 256, y + 6);
    ctx.stroke();
  }
  stoneTex = new THREE.CanvasTexture(c);
  stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping;
  stoneTex.repeat.set(3, 3);
  stoneTex.colorSpace = THREE.SRGBColorSpace;
  return stoneTex;
}

export function getPbrMaterial(key: PbrKey): THREE.MeshStandardMaterial {
  const existing = cache.get(key);
  if (existing) return existing;
  let mat: THREE.MeshStandardMaterial;
  switch (key) {
    case 'steel':
      mat = new THREE.MeshStandardMaterial({ color: '#aeb3b7', metalness: 0.86, roughness: 0.36 });
      break;
    case 'hairline':
      mat = new THREE.MeshStandardMaterial({ color: '#c0c4c7', metalness: 0.9, roughness: 0.3 });
      break;
    case 'mirror':
      mat = new THREE.MeshStandardMaterial({ color: '#e2e6e9', metalness: 0.98, roughness: 0.06 });
      break;
    case 'darkTi':
      mat = new THREE.MeshStandardMaterial({ color: '#474a4f', metalness: 0.86, roughness: 0.28 });
      break;
    case 'goldTi':
      mat = new THREE.MeshStandardMaterial({ color: '#c8a55f', metalness: 0.93, roughness: 0.22 });
      break;
    case 'bronzeTi':
      mat = new THREE.MeshStandardMaterial({ color: '#a07d5a', metalness: 0.92, roughness: 0.2 });
      break;
    case 'champagneTi':
      mat = new THREE.MeshStandardMaterial({ color: '#cbb99c', metalness: 0.74, roughness: 0.4 });
      break;
    case 'yellow':
      mat = new THREE.MeshStandardMaterial({ color: '#e2ac08', metalness: 0.22, roughness: 0.42 });
      break;
    case 'red':
      mat = new THREE.MeshStandardMaterial({ color: '#b41722', metalness: 0.2, roughness: 0.42 });
      break;
    case 'rubber':
      mat = new THREE.MeshStandardMaterial({ color: '#151618', metalness: 0.04, roughness: 0.82 });
      break;
    case 'glass':
      mat = new THREE.MeshStandardMaterial({ color: '#bfd8e4', metalness: 0.12, roughness: 0.06, transparent: true, opacity: 0.2, depthWrite: false });
      break;
    case 'walnut':
      mat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: makeWoodTexture(), metalness: 0.08, roughness: 0.5 });
      break;
    case 'terrazzo':
      mat = new THREE.MeshStandardMaterial({ color: '#d5cfc5', map: makeStoneTexture(), metalness: 0.06, roughness: 0.42 });
      break;
    case 'travertine':
      mat = new THREE.MeshStandardMaterial({ color: '#d9d1c3', metalness: 0.04, roughness: 0.66 });
      break;
    case 'concrete':
      mat = new THREE.MeshStandardMaterial({ color: '#808385', metalness: 0.04, roughness: 0.9 });
      break;
    case 'truss':
      mat = new THREE.MeshStandardMaterial({ color: '#565c62', metalness: 0.72, roughness: 0.45 });
      break;
    case 'led':
      mat = new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffdf9e', emissiveIntensity: 1.5, metalness: 0, roughness: 0.4 });
      break;
    case 'dark':
    default:
      mat = new THREE.MeshStandardMaterial({ color: '#1c1e22', metalness: 0.35, roughness: 0.52 });
      break;
  }
  cache.set(key, mat);
  return mat;
}

export function finishCodeToPbr(code: string): PbrKey {
  if (!code) return 'steel';
  if (code === 'HS-001') return 'hairline';
  if (code === 'HS-002' || code === 'GLASS-MIRROR') return 'mirror';
  if (code.startsWith('TI-DARK')) return 'darkTi';
  if (code.startsWith('TI-GOLD') || code.startsWith('ES-002') || code === 'HQ-21') return 'goldTi';
  if (code.startsWith('TI-BRONZE')) return 'bronzeTi';
  if (code.startsWith('TI-CHAMP')) return 'champagneTi';
  if (code.startsWith('WOOD') || code.startsWith('FM')) return 'walnut';
  if (code === 'MARBLE-WALL' || code.startsWith('D-') || code.startsWith('DS-')) return 'travertine';
  if (code.startsWith('RAL')) return 'steel';
  return 'hairline';
}

export function getFinishMaterial(code: string, opacity = 1): THREE.MeshStandardMaterial {
  const key = finishCodeToPbr(code);
  const base = getPbrMaterial(key);
  if (opacity >= 0.999) {
    // For painted steel RAL codes use a local cached color material rather than steel.
    if (code.startsWith('RAL')) {
      const ck = `ral:${code}`;
      const hit = cache.get(ck);
      if (hit) return hit;
      const colorMap: Record<string, string> = {
        RAL7035: '#c6c8c6', RAL7036: '#b3b5b1', RAL9006: '#c4c5c2', RAL9004: '#2b2d30',
        RAL9010: '#efefea', RAL1015: '#e6d9c1', RAL6019: '#b7ccb5', RAL6027: '#c2d6c7',
      };
      const m = new THREE.MeshStandardMaterial({ color: colorMap[code] ?? '#c6c8c6', metalness: 0.16, roughness: 0.52 });
      cache.set(ck, m);
      return m;
    }
    return base;
  }
  const ck = `${key}:${opacity}`;
  const hit = cache.get(ck);
  if (hit) return hit;
  const clone = base.clone();
  clone.transparent = true;
  clone.opacity = opacity;
  clone.depthWrite = opacity > 0.55;
  cache.set(ck, clone);
  return clone;
}
