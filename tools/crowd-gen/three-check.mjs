// Loads each pack GLB the way drei's useGLTF does (GLTFLoader + MeshoptDecoder), plays every clip and measures skinned bounds.
import * as THREE from '../../node_modules/three/build/three.module.js';
import { GLTFLoader } from '../../node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../node_modules/three/examples/jsm/libs/meshopt_decoder.module.js';
import { readFileSync } from 'node:fs';
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const out = {};
for (const f of process.argv.slice(2)) {
  const buf = readFileSync(f); const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const g = await new Promise((res, rej) => loader.parse(ab, '', res, rej));
  const r = { clips: {}, draws: 0, tris: 0 };
  g.scene.traverse(o => { if (o.isMesh) { r.draws++; r.tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  const mixer = new THREE.AnimationMixer(g.scene);
  if (!g.animations.length) { g.scene.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g.scene, true); r.static = [b.min.y, b.max.y]; }
  for (const clip of g.animations) {
    const a = mixer.clipAction(clip); a.play(); let mn = 1e9, mx = -1e9, hmax = 0;
    for (let i = 0; i <= 12; i++) {
      mixer.setTime(clip.duration * i / 12); g.scene.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(g.scene, true); mn = Math.min(mn, b.min.y); mx = Math.max(mx, b.min.y); hmax = Math.max(hmax, b.max.y);
    }
    a.stop(); r.clips[clip.name] = { dur: +clip.duration.toFixed(2), minY: [+mn.toFixed(4), +mx.toFixed(4)], top: +hmax.toFixed(3) };
  }
  out[f.split('/').pop()] = r;
}
console.log(JSON.stringify(out, null, 0).replace(/},"/g, '},\n"'));
