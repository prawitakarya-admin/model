import { useEffect, useMemo } from 'react';
import type { JSX } from 'react';
import * as THREE from 'three';
import { getCeilingFinish } from '../../data/catalog';
import { useAppStore } from '../../store/useAppStore';
import { boxGeo, mergeParts, translate } from '../geometry';
import { useCabinDims } from '../hooks';
import { getMirrorTrimMaterial, makeGlowMaterial, sharedMaterials } from '../materials/pbrLibrary';

interface CeilingParts {
  frame: THREE.BufferGeometry[];
  emissive: THREE.BufferGeometry[];
  led: THREE.BufferGeometry[];
  mirror: THREE.BufferGeometry[];
  trim: THREE.BufferGeometry[];
}

/** Perimeter frame ring. */
function ring(parts: THREE.BufferGeometry[], W: number, D: number, border: number, y: number, h: number): void {
  parts.push(translate(boxGeo(W, h, border, 0.8), 0, y, -D / 2 + border / 2));
  parts.push(translate(boxGeo(W, h, border, 0.8), 0, y, D / 2 - border / 2));
  parts.push(translate(boxGeo(border, h, D - 2 * border, 0.8), -W / 2 + border / 2, y, 0));
  parts.push(translate(boxGeo(border, h, D - 2 * border, 0.8), W / 2 - border / 2, y, 0));
}

function downlight(parts: THREE.BufferGeometry[], trims: THREE.BufferGeometry[], x: number, z: number, y: number, r: number): void {
  const disc = new THREE.CylinderGeometry(r, r, 0.016, 18);
  parts.push(translate(disc, x, y, z));
  const trim = new THREE.TorusGeometry(r + 0.008, 0.007, 8, 22);
  trim.rotateX(Math.PI / 2);
  trims.push(translate(trim, x, y - 0.004, z));
}

/** Square recessed LED unit (SC-503 "4 Square LEDs"). Dark anodized trim plate
 *  with the emissive square set below it so a shadow reveal reads as recessed.
 *  Four units sit at the ceiling corners (±W/2-0.2, ±D/2-0.2). */
function squareLed(p: CeilingParts, x: number, z: number, y: number): void {
  p.trim.push(translate(boxGeo(0.1, 0.022, 0.1, 0.5), x, y, z));
  p.led.push(translate(boxGeo(0.062, 0.016, 0.062, 0.5), x, y - 0.009, z));
}

function buildCeiling(code: string, W: number, D: number, H: number, recess: number): CeilingParts {
  const p: CeilingParts = { frame: [], emissive: [], led: [], mirror: [], trim: [] };
  const dy = H - recess; // diffuser plane
  // backing slab so looking up never sees through the cabin
  p.trim.push(translate(boxGeo(W + 0.06, 0.03, D + 0.06, 1), 0, H + 0.015, 0));
  switch (code) {
    case 'SC-104': {
      ring(p.frame, W, D, 0.1, H - 0.03, 0.08);
      p.mirror.push(translate(boxGeo(W - 0.2, 0.012, D - 0.2, 0.6), 0, dy, 0));
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          downlight(p.led, p.trim, sx * (W / 2 - 0.26), sz * (D / 2 - 0.26), dy - 0.006, 0.05);
        }
      }
      break;
    }
    case 'SC-112': {
      ring(p.frame, W, D, 0.08, H - 0.03, 0.08);
      const innerW = W - 0.16;
      const stripW = (innerW - 2 * 0.04) / 3;
      for (let i = 0; i < 3; i++) {
        const cx = -innerW / 2 + stripW / 2 + i * (stripW + 0.04);
        p.emissive.push(translate(boxGeo(stripW, 0.012, D - 0.16, 0.8), cx, dy, 0));
        if (i < 2) {
          p.frame.push(translate(boxGeo(0.04, 0.05, D - 0.16, 0.8), cx + stripW / 2 + 0.02, H - 0.035, 0));
        }
      }
      break;
    }
    case 'SC-202': {
      ring(p.frame, W, D, 0.1, H - 0.025, 0.07);
      const iw = W * 0.55;
      const id = D * 0.55;
      p.emissive.push(translate(boxGeo(iw, 0.014, id, 0.8), 0, dy - 0.045, 0));
      // perimeter LED cove around the floating island
      const cy = H - 0.05;
      p.led.push(translate(boxGeo(iw + 0.07, 0.01, 0.03, 0.8), 0, cy, -id / 2 - 0.035));
      p.led.push(translate(boxGeo(iw + 0.07, 0.01, 0.03, 0.8), 0, cy, id / 2 + 0.035));
      p.led.push(translate(boxGeo(0.03, 0.01, id + 0.07, 0.8), -iw / 2 - 0.035, cy, 0));
      p.led.push(translate(boxGeo(0.03, 0.01, id + 0.07, 0.8), iw / 2 + 0.035, cy, 0));
      break;
    }
    case 'SC-203': {
      ring(p.frame, W, D, 0.08, H - 0.03, 0.08);
      const innerW = W - 0.16;
      const innerD = D - 0.16;
      p.frame.push(translate(boxGeo(0.05, 0.05, innerD, 0.8), 0, H - 0.035, 0));
      p.frame.push(translate(boxGeo(innerW, 0.05, 0.05, 0.8), 0, H - 0.035, 0));
      const tw = (innerW - 0.05) / 2;
      const td = (innerD - 0.05) / 2;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          p.emissive.push(translate(boxGeo(tw, 0.012, td, 0.8), sx * (tw / 2 + 0.025), dy, sz * (td / 2 + 0.025)));
        }
      }
      break;
    }
    case 'SC-503': {
      ring(p.frame, W, D, 0.12, H - 0.03, 0.08);
      p.emissive.push(translate(boxGeo(W - 0.24, 0.012, D - 0.24, 0.8), 0, dy, 0));
      // perimeter LED cove gradient between diffuser and frame
      const cw = W - 0.24;
      const cd = D - 0.24;
      const cy = dy - 0.015;
      p.led.push(translate(boxGeo(cw - 0.07, 0.008, 0.022, 0.8), 0, cy, -cd / 2 + 0.035));
      p.led.push(translate(boxGeo(cw - 0.07, 0.008, 0.022, 0.8), 0, cy, cd / 2 - 0.035));
      p.led.push(translate(boxGeo(0.022, 0.008, cd - 0.07, 0.8), -cw / 2 + 0.035, cy, 0));
      p.led.push(translate(boxGeo(0.022, 0.008, cd - 0.07, 0.8), cw / 2 - 0.035, cy, 0));
      // dark anodized inner trim + corner LED accents
      const iw = W - 0.24;
      const id = D - 0.24;
      p.trim.push(translate(boxGeo(iw + 0.03, 0.018, 0.02, 0.8), 0, dy - 0.004, -id / 2 - 0.01));
      p.trim.push(translate(boxGeo(iw + 0.03, 0.018, 0.02, 0.8), 0, dy - 0.004, id / 2 + 0.01));
      p.trim.push(translate(boxGeo(0.02, 0.018, id + 0.03, 0.8), -iw / 2 - 0.01, dy - 0.004, 0));
      p.trim.push(translate(boxGeo(0.02, 0.018, id + 0.03, 0.8), iw / 2 + 0.01, dy - 0.004, 0));
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          squareLed(p, sx * (W / 2 - 0.2), sz * (D / 2 - 0.2), dy - 0.004);
        }
      }
      break;
    }
    default: {
      // SC-101 classic recessed acrylic panel
      ring(p.frame, W, D, 0.1, H - 0.03, 0.08);
      p.emissive.push(translate(boxGeo(W - 0.2, 0.012, D - 0.2, 0.8), 0, dy, 0));
      break;
    }
  }
  return p;
}

export function CeilingAssembly(): JSX.Element {
  const ceilingCode = useAppStore((s) => s.config.ceiling);
  const theme = useAppStore((s) => s.studioTheme);
  const { W, D, H } = useCabinDims();
  const finish = getCeilingFinish(ceilingCode);
  const recess = Math.min(0.1, Math.max(0.02, finish.height_mm / 1000));

  const frameMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: finish.frameColor,
        metalness: 0.85,
        roughness: 0.38,
        envMapIntensity: 1.0,
      }),
    [finish.frameColor],
  );
  useEffect(() => () => frameMat.dispose(), [frameMat]);

  const geos = useMemo(() => {
    const parts = buildCeiling(ceilingCode, W, D, H, recess);
    return {
      frame: mergeParts(parts.frame),
      emissive: mergeParts(parts.emissive),
      led: parts.led.length ? mergeParts(parts.led) : null,
      mirror: parts.mirror.length ? mergeParts(parts.mirror) : null,
      trim: mergeParts(parts.trim),
    };
  }, [ceilingCode, W, D, H, recess]);
  const mirrorMat = geos.mirror ? getMirrorTrimMaterial() : null;
  useEffect(
    () => () => {
      geos.frame.dispose();
      geos.emissive.dispose();
      geos.led?.dispose();
      geos.mirror?.dispose();
      geos.trim.dispose();
    },
    [geos],
  );

  const glowMat = useMemo(() => makeGlowMaterial(theme === 'boardroom-dark' ? 0.28 : 0.14), [theme]);
  useEffect(() => () => glowMat.dispose(), [glowMat]);
  const glowGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(W * 0.92, D * 0.92);
    g.rotateX(Math.PI / 2); // face down
    return g;
  }, [W, D]);
  useEffect(() => () => glowGeo.dispose(), [glowGeo]);

  return (
    <group>
      <mesh geometry={geos.frame} material={frameMat} dispose={null} />
      <mesh
        geometry={geos.emissive}
        material={sharedMaterials.diffuser}
        onUpdate={(m) => m.layers.set(2)}
        dispose={null}
      />
      {geos.led && (
        <mesh
          geometry={geos.led}
          material={sharedMaterials.led}
          onUpdate={(m) => m.layers.set(2)}
          dispose={null}
        />
      )}
      {geos.mirror && <mesh geometry={geos.mirror} material={mirrorMat ?? undefined} dispose={null} />}
      <mesh geometry={geos.trim} material={sharedMaterials.trimDark} dispose={null} />
      <mesh geometry={glowGeo} material={glowMat} position={[0, H - recess - 0.05, 0]} dispose={null} />
      {/* soft interior illumination — never blown out */}
      <pointLight position={[0, H - 0.24, 0]} color="#fff0dd" intensity={3.9} distance={7} decay={2} />
    </group>
  );
}
