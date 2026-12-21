import { useEffect, useLayoutEffect, useMemo, useRef, useState, type JSX } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getHotspotsByProduct } from '../../data/catalog';
import { useAppStore } from '../../store/useAppStore';
import type { HotspotId, ProductMode } from '../../types/sjec';
import { ESCALATOR_HOTSPOT_IDS, escalatorHotspotAnchors } from '../escalator/escalatorMath';

/* ─────────────────────────────────────────────────────────────────────────────
 * Minimal architectural hotspot pins (contract §5).
 * Ring + crimson core are merged into ONE vertex-colored instanced mesh (1 draw
 * call) + invisible hit spheres (1 call) + one emissive active ring (1 call when a
 * hotspot is selected). Pins billboard toward the camera; matrices refresh ONLY
 * when the camera moves (useFrame never invalidates) → zero per-frame work idle.
 * depthTest=false + small renderOrder so pins read over geometry. Zero textures.
 * ──────────────────────────────────────────────────────────────────────────── */

function paint(g: BufferGeometry, c: Color): BufferGeometry {
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new BufferAttribute(arr, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}

// dark halo + ring (white, tinted per-instance) + crimson core baked into one geometry
const pinGeom = (() => {
  const halo = paint(new RingGeometry(0.070, 0.086, 32).toNonIndexed(), new Color('#0c0f14')); // dark halo Ø 17 cm
  const ring = paint(new RingGeometry(0.056, 0.070, 32).toNonIndexed(), new Color('#ffffff')); // Ø 14 cm
  const dot = paint(new CircleGeometry(0.016, 20).toNonIndexed(), new Color('#c8102e')); // Ø 3.2 cm
  const merged = mergeGeometries([halo, ring, dot], false) ?? new BufferGeometry();
  halo.dispose();
  ring.dispose();
  dot.dispose();
  return merged;
})();
const hitGeom = new SphereGeometry(0.14, 12, 10); // invisible clickable radius
const activeGeom = new RingGeometry(0.082, 0.099, 40);

const pinMat = new MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, side: DoubleSide });
const hitMat = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false });
const activeMat = new MeshBasicMaterial({ color: 0xc8102e, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, side: DoubleSide });

const IDENTITY_Q = new Quaternion();

interface Pin {
  id: HotspotId;
  anchor: [number, number, number];
}

export function HotspotMarkers(props: {
  productMode: ProductMode;
  visible: boolean;
  activeHotspot: HotspotId | null;
  onSelect: (id: HotspotId) => void;
}): JSX.Element | null {
  const { productMode, visible, activeHotspot, onSelect } = props;
  const escalatorConfig = useAppStore((s) => s.escalatorConfig);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);

  const pins = useMemo<Pin[]>(() => {
    if (productMode === 'elevator') {
      return getHotspotsByProduct('elevator').map((h) => ({ id: h.id, anchor: h.anchor }));
    }
    const anchors = escalatorHotspotAnchors(escalatorConfig);
    return ESCALATOR_HOTSPOT_IDS.map((id) => ({ id, anchor: anchors[id] }));
  }, [productMode, escalatorConfig]);

  const pinRef = useRef<InstancedMesh>(null);
  const hitRef = useRef<InstancedMesh>(null);
  const activeRef = useRef<Mesh>(null);
  const hoveredRef = useRef<number | null>(null);
  const lastQ = useRef(new Quaternion());
  const [hovered, setHovered] = useState<number | null>(null);

  const tmpM = useMemo(() => new Matrix4(), []);
  const tmpV = useMemo(() => new Vector3(), []);
  const tmpS = useMemo(() => new Vector3(), []);
  const tmpC = useMemo(() => new Color(), []);

  const activeAnchor = useMemo(() => pins.find((p) => p.id === activeHotspot)?.anchor, [pins, activeHotspot]);

  const refresh = (q: Quaternion) => {
    const pin = pinRef.current;
    if (!pin) return;
    for (let i = 0; i < pins.length; i++) {
      const a = pins[i].anchor;
      const sc = i === hoveredRef.current ? 1.25 : 1;
      tmpV.set(a[0], a[1], a[2]);
      tmpS.set(sc, sc, sc);
      tmpM.compose(tmpV, q, tmpS);
      pin.setMatrixAt(i, tmpM);
      tmpC.set(i === hoveredRef.current ? '#ffffff' : '#c9d2dc');
      pin.setColorAt(i, tmpC);
    }
    pin.instanceMatrix.needsUpdate = true;
    if (pin.instanceColor) pin.instanceColor.needsUpdate = true;
    if (activeRef.current) activeRef.current.quaternion.copy(q);
  };

  // static hit spheres + initial billboard orientation
  useLayoutEffect(() => {
    const hit = hitRef.current;
    if (hit) {
      for (let i = 0; i < pins.length; i++) {
        const a = pins[i].anchor;
        tmpM.compose(tmpV.set(a[0], a[1], a[2]), IDENTITY_Q, tmpS.set(1, 1, 1));
        hit.setMatrixAt(i, tmpM);
      }
      hit.instanceMatrix.needsUpdate = true;
      hit.computeBoundingSphere();
    }
    refresh(camera.quaternion);
    lastQ.current.copy(camera.quaternion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pins, visible]);

  // billboard refresh only when the camera actually moves; never invalidates
  useFrame((state) => {
    const q = state.camera.quaternion;
    if (!q.equals(lastQ.current)) {
      lastQ.current.copy(q);
      refresh(q);
    }
  });

  // hover highlight + cursor (one-shot invalidate on interaction)
  useEffect(() => {
    hoveredRef.current = hovered;
    refresh(lastQ.current);
    document.body.style.cursor = hovered != null ? 'pointer' : 'auto';
    invalidate();
    return () => {
      document.body.style.cursor = 'auto';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hovered]);

  if (!visible) return null;

  const count = pins.length;
  const pick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const pin = pins[e.instanceId ?? 0];
    if (pin) onSelect(pin.id);
  };
  const move = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const idx = e.instanceId ?? null;
    setHovered((prev) => (prev === idx ? prev : idx));
  };

  return (
    <group>
      <instancedMesh ref={pinRef} args={[pinGeom, pinMat, count]} frustumCulled={false} renderOrder={20} />
      <instancedMesh
        ref={hitRef}
        args={[hitGeom, hitMat, count]}
        frustumCulled={false}
        renderOrder={19}
        onClick={pick}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerMove={move}
        onPointerOut={() => setHovered(null)}
      />
      {activeAnchor && <mesh ref={activeRef} position={activeAnchor} geometry={activeGeom} material={activeMat} frustumCulled={false} renderOrder={22} />}
    </group>
  );
}
