import * as THREE from 'three';

/**
 * One 512×512 canvas atlas for every lift display (1 texture):
 *  - cell 0 (0,0,256,128): COP floor readout     - cell 1 (256,0,256,128): FOB340 hall readout
 *  - cell 2 (0,128,256,128): DZD-1 hall lantern   - (256,128,256,384): portrait COP faceplate legends
 */
export const ATLAS = {
  cop: [0, 0, 256, 128],
  fob: [256, 0, 256, 128],
  lantern: [0, 128, 256, 128],
  face: [256, 128, 256, 384],
} as const;

export const COP_BUTTONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
/** faceplate layout in normalised (u from left, v from top) coords */
export const FACE_COLS = [0.4, 0.82];
export const faceRowY = (row: number) => 0.12 + row * 0.13;

export class DisplayAtlas {
  canvas = document.createElement('canvas');
  texture: THREE.CanvasTexture;
  constructor() {
    this.canvas.width = this.canvas.height = 512;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.drawFace();
  }

  /** UV rect for a cell (three's flipY: v measured from bottom). */
  uv(cell: keyof typeof ATLAS): [number, number, number, number] {
    const [x, y, w, h] = ATLAS[cell];
    return [x / 512, 1 - (y + h) / 512, w / 512, h / 512];
  }

  private drawFace() {
    const c = this.canvas.getContext('2d')!;
    const [x0, y0, w, h] = ATLAS.face;
    const g = c.createLinearGradient(x0, y0, x0 + w, y0);
    g.addColorStop(0, '#b9bec3'); g.addColorStop(0.5, '#dfe2e5'); g.addColorStop(1, '#b6bbc0');
    c.fillStyle = g; c.fillRect(x0, y0, w, h);
    for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.06})`; c.fillRect(x0, y0 + Math.random() * h, w, 1); }
    c.fillStyle = '#2a2d31';
    c.font = '600 26px ui-monospace, "JetBrains Mono", monospace';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    // two columns × six rows of legends left of the BC001 buttons (buttons sit at FACE_COLS)
    COP_BUTTONS.forEach((f, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      c.fillText(String(f), x0 + FACE_COLS[col] * w - 46, y0 + faceRowY(row) * h);
    });
    c.font = '700 26px ui-sans-serif, system-ui';
    c.fillStyle = '#7d1220';
    c.fillText('SJEC', x0 + w / 2, y0 + 0.93 * h);
  }

  draw(floor: number, dir: -1 | 0 | 1, opts: { emergency?: boolean; selected?: number | null; standby?: number }) {
    const c = this.canvas.getContext('2d')!;
    const cells: Array<keyof typeof ATLAS> = ['cop', 'fob', 'lantern'];
    for (const cell of cells) {
      const [x, y, w, h] = ATLAS[cell];
      c.fillStyle = '#07090b'; c.fillRect(x, y, w, h);
      const led = opts.emergency ? '#ff5b3a' : cell === 'lantern' ? '#ffd28a' : '#ff9d3a';
      const dim = 1 - (opts.standby ?? 0) * 0.7;
      c.globalAlpha = dim;
      c.fillStyle = led;
      c.shadowColor = led; c.shadowBlur = 14;
      c.font = '700 84px ui-monospace, "JetBrains Mono", monospace';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      if (cell === 'lantern') {
        // lantern: big direction chevrons, small floor
        drawArrow(c, x + w * 0.3, y + h / 2, dir >= 0 ? 1 : -1, dir !== 0 ? 1 : 0.18, led);
        c.font = '700 64px ui-monospace, monospace';
        c.fillText(String(floor), x + w * 0.68, y + h / 2 + 4);
      } else {
        if (dir !== 0) drawArrow(c, x + 46, y + h / 2, dir, 1, led);
        c.fillText(opts.emergency && cell === 'cop' ? 'ARD' : String(floor).padStart(2, ' '), x + w * 0.62, y + h / 2 + 6);
      }
      c.shadowBlur = 0; c.globalAlpha = 1;
    }
    this.texture.needsUpdate = true;
  }

  dispose() { this.texture.dispose(); }
}

function drawArrow(c: CanvasRenderingContext2D, x: number, y: number, dir: number, alpha: number, col: string) {
  c.save();
  c.globalAlpha *= alpha;
  c.fillStyle = col;
  c.beginPath();
  const s = dir >= 0 ? -1 : 1;
  c.moveTo(x, y + s * 30); c.lineTo(x + 26, y - s * 8); c.lineTo(x + 9, y - s * 8);
  c.lineTo(x + 9, y - s * 30); c.lineTo(x - 9, y - s * 30); c.lineTo(x - 9, y - s * 8); c.lineTo(x - 26, y - s * 8);
  c.closePath(); c.fill();
  c.restore();
}

/** Plane geometry whose UVs map to an atlas cell. */
export function atlasPlane(w: number, h: number, rect: [number, number, number, number]) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, rect[0] + uv.getX(i) * rect[2], rect[1] + uv.getY(i) * rect[3]);
  return g;
}
