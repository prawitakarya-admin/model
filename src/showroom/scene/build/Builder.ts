import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Collider } from '../camera/collision';

type Vec3 = [number, number, number];
export interface PartOpts {
  rot?: Vec3;
  cast?: boolean;
  /** 'cam' blocks the orbit camera, 'walk' blocks walking, 'both' = both */
  collide?: 'cam' | 'walk' | 'both';
}

const tmp = new THREE.Object3D();
/** Layer seen only by the key light's shadow camera (never by the view camera). */
export const SHADOW_LAYER = 1;
const SHADOW_PROXY_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

/**
 * Collects primitive parts and merges them into ONE mesh per (material, castShadow) bucket,
 * which keeps every world at a handful of draw calls. Also records axis-aligned colliders.
 */
export class Builder {
  private buckets = new Map<string, THREE.BufferGeometry[]>();
  private casters: THREE.BufferGeometry[] = [];
  readonly colliders: Collider[] = [];
  constructor(private mats: Record<string, THREE.Material>, private worldUV: Record<string, number> = {}) {}

  box(mat: string, size: Vec3, pos: Vec3, opts: PartOpts = {}) {
    const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
    this.add(mat, g, pos, opts);
    if (opts.collide) {
      // colliders are only recorded for un-rotated (or yaw-90) boxes; good enough for architecture
      const yaw = opts.rot?.[1] ?? 0;
      const swap = Math.abs(Math.sin(yaw)) > 0.7;
      const hx = (swap ? size[2] : size[0]) / 2;
      const hz = (swap ? size[0] : size[2]) / 2;
      this.colliders.push({
        min: [pos[0] - hx, pos[1] - size[1] / 2, pos[2] - hz],
        max: [pos[0] + hx, pos[1] + size[1] / 2, pos[2] + hz],
        cam: opts.collide !== 'walk',
        walk: opts.collide !== 'cam',
      });
    }
  }

  /** Rounded / bevelled box (extruded rounded rect, z = depth). */
  bevel(mat: string, size: Vec3, pos: Vec3, radius: number, opts: PartOpts = {}) {
    const [w, h, d] = size;
    const r = Math.min(radius, w / 2 - 0.001, h / 2 - 0.001);
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2);
    s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r);
    s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2);
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r);
    s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 });
    g.translate(0, 0, -d / 2);
    this.add(mat, g, pos, opts);
  }

  cyl(mat: string, r: number, h: number, pos: Vec3, opts: PartOpts & { seg?: number; rTop?: number } = {}) {
    const g = new THREE.CylinderGeometry(opts.rTop ?? r, r, h, opts.seg ?? 20);
    this.add(mat, g, pos, opts);
    if (opts.collide) {
      this.colliders.push({ min: [pos[0] - r, pos[1] - h / 2, pos[2] - r], max: [pos[0] + r, pos[1] + h / 2, pos[2] + r], cam: opts.collide !== 'walk', walk: opts.collide !== 'cam' });
    }
  }

  add(mat: string, g: THREE.BufferGeometry, pos: Vec3 = [0, 0, 0], opts: PartOpts = {}) {
    tmp.position.set(pos[0], pos[1], pos[2]);
    tmp.rotation.set(opts.rot?.[0] ?? 0, opts.rot?.[1] ?? 0, opts.rot?.[2] ?? 0);
    tmp.scale.set(1, 1, 1);
    tmp.updateMatrix();
    g.applyMatrix4(tmp.matrix);
    const list = this.buckets.get(mat) ?? [];
    list.push(g);
    this.buckets.set(mat, list);
    // casters also feed ONE shadow-only proxy mesh (layer 1) → a single shadow draw per built group
    if (opts.cast) this.casters.push(g.clone());
  }

  collider(min: Vec3, max: Vec3, cam = true, walk = true) {
    this.colliders.push({ min, max, cam, walk });
  }

  build(name = 'built'): THREE.Group {
    const group = new THREE.Group();
    group.name = name;
    for (const [mat, geos] of this.buckets) {
      const material = this.mats[mat];
      if (!material) throw new Error(`Builder: unknown material ${mat}`);
      const prepared = geos.map((g) => {
        const ng = g.index ? g.toNonIndexed() : g;
        if (ng !== g) g.dispose();
        if (!ng.getAttribute('normal')) ng.computeVertexNormals();
        if (!ng.getAttribute('uv')) ng.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ng.getAttribute('position').count * 2), 2));
        for (const k of Object.keys(ng.attributes)) if (!['position', 'normal', 'uv', ...(mat === 'ao' ? ['color'] : [])].includes(k)) ng.deleteAttribute(k);
        return ng;
      });
      const merged = mergeGeometries(prepared, false);
      prepared.forEach((g) => g.dispose());
      if (!merged) continue;
      const scale = this.worldUV[mat];
      if (scale) applyWorldUV(merged, scale);
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, material);
      mesh.name = `${name}:${mat}`;
      mesh.castShadow = false;
      const sm = material as THREE.MeshStandardMaterial;
      const glowing = !!sm.emissive && sm.emissive.getHex() !== 0 && sm.emissiveIntensity > 0.3;
      mesh.receiveShadow = !glowing && !(material as THREE.MeshBasicMaterial).isMeshBasicMaterial && !material.transparent;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
    }
    if (this.casters.length) {
      const pos = this.casters.map((g) => { const n = g.index ? g.toNonIndexed() : g; const out = new THREE.BufferGeometry(); out.setAttribute('position', n.getAttribute('position')); return out; });
      const merged = mergeGeometries(pos, false);
      if (merged) {
        const proxy = new THREE.Mesh(merged, SHADOW_PROXY_MAT);
        proxy.name = `${name}:shadowProxy`;
        proxy.castShadow = true;
        proxy.receiveShadow = false;
        proxy.layers.set(SHADOW_LAYER);
        proxy.matrixAutoUpdate = false;
        merged.computeBoundingSphere();
        group.add(proxy);
      }
      this.casters.forEach((g) => g.dispose());
      this.casters = [];
    }
    this.buckets.clear();
    return group;
  }
}

/** Planar world-space UVs picked by dominant normal axis (metres / scale). */
export function applyWorldUV(g: THREE.BufferGeometry, metresPerRepeat: number) {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u: number, v: number;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u / metresPerRepeat, v / metresPerRepeat);
  }
  uv.needsUpdate = true;
}

export function disposeGroup(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.geometry.dispose();
  });
}
