import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';

const peopleModules = import.meta.glob('../../../public/models/people/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

function findPersonUrl(suffix: string): string | null {
  for (const [key, val] of Object.entries(peopleModules)) {
    if (key.endsWith(suffix)) return val;
  }
  return null;
}

interface PersonSpec {
  key: string;
  url: string;
  x: number;
  zCenter: number;
  range: number;
  speed: number;
  offset: number;
}

function Person({ spec }: { spec: PersonSpec }) {
  const gltf = useGLTF(spec.url);
  const group = useRef<THREE.Group>(null);
  const { actions, names } = useAnimations(gltf.animations, group);
  const invalidate = useThree((s) => s.invalidate);
  const phase = useRef(spec.offset);

  const { scale, minY } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const h = Math.max(0.01, box.max.y - box.min.y);
    const s = 1.7 / h;
    gltf.scene.traverse((o: any) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.frustumCulled = false;
      }
    });
    return { scale: s, minY: box.min.y };
  }, [gltf.scene]);

  useEffect(() => {
    const walkName = names.find((n) => /walk/i.test(n)) ?? names.find((n) => /idle/i.test(n)) ?? names[0];
    if (walkName && actions[walkName]) {
      actions[walkName]!.reset().fadeIn(0.2).play();
    }
    return () => {
      Object.values(actions).forEach((a) => a?.stop());
    };
  }, [actions, names]);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    phase.current += dt * spec.speed;
    const s = Math.sin(phase.current);
    const z = spec.zCenter + s * spec.range;
    g.position.z = z;
    g.rotation.y = Math.cos(phase.current) >= 0 ? 0 : Math.PI;
    invalidate();
  });

  return (
    <group ref={group} position={[spec.x, 0, spec.zCenter]}>
      <group scale={scale} position={[0, -minY * scale, 0]}>
        <primitive object={gltf.scene} />
      </group>
    </group>
  );
}

export function RiggedPeople() {
  const crowdEnabled = useAppStore((s) => s.crowdEnabled);
  const xrayMode = useAppStore((s) => s.xrayMode);
  const focusTarget = useAppStore((s) => s.focusTarget);
  const guidedStep = useAppStore((s) => s.guidedStep);
  const productMode = useAppStore((s) => s.productMode);
  const setPeopleAvailable = useAppStore((s) => s.setPeopleAvailable);
  const [loaded, setLoaded] = useState(false);

  const specs = useMemo<PersonSpec[]>(() => {
    const office = findPersonUrl('person_office.glb');
    const casual = findPersonUrl('person_casual.glb');
    const medical = findPersonUrl('person_medical.glb');
    const list: PersonSpec[] = [];
    if (office) list.push({ key: 'office', url: office, x: -3.3, zCenter: 5.2, range: 1.8, speed: 0.55, offset: 0 });
    if (casual) list.push({ key: 'casual', url: casual, x: 3.1, zCenter: 5.6, range: 2.2, speed: 0.48, offset: 1.9 });
    if (medical) list.push({ key: 'medical', url: medical, x: 4.6, zCenter: 4.2, range: 1.1, speed: 0.36, offset: 3.3 });
    return list;
  }, []);

  useEffect(() => {
    const available = specs.length > 0;
    setPeopleAvailable(available);
    setLoaded(true);
    return () => setPeopleAvailable(false);
  }, [specs, setPeopleAvailable]);

  if (!loaded || specs.length === 0) return null;
  if (!crowdEnabled || xrayMode) return null;
  if (guidedStep === 'cabin' || guidedStep === 'touch' || guidedStep === 'tech') return null;
  if (
    focusTarget === 'cop' ||
    focusTarget === 'buttons' ||
    focusTarget === 'walls' ||
    focusTarget === 'ceiling' ||
    focusTarget === 'floor' ||
    focusTarget === 'machine-top' ||
    focusTarget === 'xray'
  ) {
    return null;
  }
  // People only in lobby / escalator overview shots
  const visible = productMode === 'elevator'
    ? focusTarget === 'lobby' || focusTarget === 'hero' || focusTarget === 'handrail'
    : focusTarget === 'esc-hero';
  if (!visible) return null;

  return (
    <group>
      {specs.map((spec) => (
        <Suspense key={spec.key} fallback={null}>
          <Person spec={spec} />
        </Suspense>
      ))}
    </group>
  );
}
