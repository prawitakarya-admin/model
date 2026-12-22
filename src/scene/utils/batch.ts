import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface BoxSpec {
  size: [number, number, number];
  pos: [number, number, number];
  rot?: [number, number, number];
}

const tempObj = new THREE.Object3D();

export function mergeBoxes(boxes: BoxSpec[]): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  for (const b of boxes) {
    const g = new THREE.BoxGeometry(b.size[0], b.size[1], b.size[2]);
    tempObj.position.set(b.pos[0], b.pos[1], b.pos[2]);
    tempObj.rotation.set(b.rot?.[0] ?? 0, b.rot?.[1] ?? 0, b.rot?.[2] ?? 0);
    tempObj.scale.set(1, 1, 1);
    tempObj.updateMatrix();
    g.applyMatrix4(tempObj.matrix);
    const ng = g.toNonIndexed();
    g.dispose();
    geos.push(ng);
  }
  if (geos.length === 0) return new THREE.BufferGeometry();
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  return merged ?? new THREE.BufferGeometry();
}

export function mergeGeometriesList(geosIn: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (geosIn.length === 0) return new THREE.BufferGeometry();
  const hasUv = geosIn.every((g) => !!g.getAttribute('uv'));
  const prepared = geosIn.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g.clone();
    if (!hasUv && ng.getAttribute('uv')) ng.deleteAttribute('uv');
    if (!ng.getAttribute('normal')) ng.computeVertexNormals();
    return ng;
  });
  const merged = mergeGeometries(prepared, false);
  prepared.forEach((g) => g.dispose());
  return merged ?? new THREE.BufferGeometry();
}

export function boxGeo(size: [number, number, number], pos: [number, number, number], rot?: [number, number, number]): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
  tempObj.position.set(pos[0], pos[1], pos[2]);
  tempObj.rotation.set(rot?.[0] ?? 0, rot?.[1] ?? 0, rot?.[2] ?? 0);
  tempObj.scale.set(1, 1, 1);
  tempObj.updateMatrix();
  g.applyMatrix4(tempObj.matrix);
  return g;
}
