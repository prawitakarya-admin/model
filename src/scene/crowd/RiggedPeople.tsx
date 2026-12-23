import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { useAppStore } from '../../store/useAppStore';
import type {
  CameraPresetId,
  FocusTargetId,
  GuidedStepId,
  ProductMode,
  UseCaseId,
} from '../../types/sjec';

const peopleModules = import.meta.glob('../../../public/models/people/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const propModules = import.meta.glob('../../../public/models/props/*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const manifestModules = import.meta.glob('../../../public/models/people/crowdManifest.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

interface AttachedPropSpec {
  glbPath: string;
  offset?: [number, number, number];
  seatedCharacter?: {
    glbPath: string;
    offset?: [number, number, number];
  };
}

interface ActorManifestEntry {
  id: string;
  glbPath: string;
  role?: string;
  clips?: string[];
  heightM?: number;
  bboxTopM?: number;
  walkSpeedMps?: number;
  attachedProp?: AttachedPropSpec;
}

interface CrowdManifest {
  scenes?: Partial<Record<UseCaseId, ActorManifestEntry[]>>;
}

interface ActorSlot {
  x: number;
  zCenter: number;
  range: number;
  /** Fraction of the walk/idle cycle, used to de-sync actors. */
  offset: number;
}

interface ResolvedActorSpec {
  key: string;
  actor: ActorManifestEntry;
  url: string;
  propUrl: string | null;
  propOffset: [number, number, number];
  seatedUrl: string | null;
  seatedOffset: [number, number, number];
  x: number;
  zCenter: number;
  range: number;
  offset: number;
  moving: boolean;
  speed: number;
}

const crowdManifest = Object.values(manifestModules)[0] as CrowdManifest | undefined;

// Shared lobby lanes: clear of the cabin footprint, within x ±6 / z 1.3..9.
const ACTOR_SLOTS: ActorSlot[] = [
  { x: -3.8, zCenter: 5.6, range: 1.6, offset: 0.0 },
  { x: -2.1, zCenter: 6.4, range: 1.4, offset: 0.37 },
  { x: 1.7, zCenter: 5.4, range: 1.7, offset: 0.61 },
  { x: 3.5, zCenter: 4.4, range: 1.15, offset: 0.83 },
  { x: 4.7, zCenter: 4.4, range: 0.85, offset: 0.19 },
];

const TURN_PAUSE_S = 0.9;

function configureLoader(loader: GLTFLoader) {
  loader.setMeshoptDecoder(MeshoptDecoder);
}

function findAssetUrl(modules: Record<string, string>, assetPath: string | undefined): string | null {
  if (!assetPath) return null;
  const base = assetPath.split(/[\\/]/).pop();
  if (!base) return null;
  for (const [key, value] of Object.entries(modules)) {
    if (key.split(/[\\/]/).pop() === base) return value;
  }
  return null;
}

function toOffset(value: unknown): [number, number, number] {
  if (
    Array.isArray(value) &&
    value.length >= 3 &&
    typeof value[0] === 'number' &&
    typeof value[1] === 'number' &&
    typeof value[2] === 'number' &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1]) &&
    Number.isFinite(value[2])
  ) {
    return [value[0], value[1], value[2]];
  }
  return [0, 0, 0];
}

function normalizeClipName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function matchClipName(names: string[], wanted: string): string | null {
  const wantedLower = wanted.toLowerCase();
  const wantedNorm = normalizeClipName(wanted);
  for (const name of names) if (name === wanted) return name;
  for (const name of names) if (name.toLowerCase() === wantedLower) return name;
  for (const name of names) if (normalizeClipName(name) === wantedNorm) return name;
  for (const name of names) {
    if (name.toLowerCase().endsWith(wantedLower) || normalizeClipName(name).endsWith(wantedNorm)) {
      return name;
    }
  }
  return null;
}

function clonePreparedScene(source: THREE.Object3D, castShadow: boolean): THREE.Group {
  // Rigged characters must go through SkeletonUtils.clone so skinned skeletons stay independent.
  const scene = SkeletonUtils.clone(source) as THREE.Group;
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = castShadow;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
    }
  });
  return scene;
}

function buildActorSpecs(entries: ActorManifestEntry[] | undefined, useCase: UseCaseId): ResolvedActorSpec[] {
  if (!Array.isArray(entries) || entries.length === 0) return [];
  const specs: ResolvedActorSpec[] = [];
  entries.slice(0, 5).forEach((actor, index) => {
    if (!actor || typeof actor.glbPath !== 'string') return;
    const url = findAssetUrl(peopleModules, actor.glbPath);
    if (!url) return;
    const slot = ACTOR_SLOTS[index % ACTOR_SLOTS.length]!;
    const propUrl = actor.attachedProp ? findAssetUrl(propModules, actor.attachedProp.glbPath) : null;
    const seated = actor.attachedProp?.seatedCharacter;
    const seatedUrl = seated ? findAssetUrl(peopleModules, seated.glbPath) : null;
    const clipHints = actor.clips ?? [];
    const seatedActor = clipHints.some((clip) => normalizeClipName(clip) === 'sittingidle');
    const rawSpeed = typeof actor.walkSpeedMps === 'number' && Number.isFinite(actor.walkSpeedMps) ? actor.walkSpeedMps : 0;
    const speed = rawSpeed > 0 ? rawSpeed : 0;
    const moving = speed > 0 && !seatedActor;
    const hasProp = !!actor.attachedProp;
    // Keep prop carriers (stretchers, wheelchairs, carts) in a tighter central lane.
    const range = moving ? Math.max(0.35, hasProp ? Math.min(slot.range, 0.95) : slot.range) : 0;
    const zCenter = moving && hasProp ? 5.1 + (index % 2) * 0.35 : slot.zCenter;
    specs.push({
      key: `${useCase}:${actor.id}:${index}`,
      actor,
      url,
      propUrl,
      propOffset: toOffset(actor.attachedProp?.offset),
      seatedUrl,
      seatedOffset: toOffset(seated?.offset),
      x: slot.x,
      zCenter,
      range,
      offset: slot.offset,
      moving,
      speed,
    });
  });
  return specs;
}

interface MotionPose {
  z: number;
  dir: 1 | -1;
  moving: boolean;
}

function motionCycleSeconds(range: number, speed: number): number {
  const travel = Math.max(0.01, range) / Math.max(0.05, speed);
  return 2 * (travel + TURN_PAUSE_S);
}

function sampleMotion(elapsed: number, zCenter: number, range: number, speed: number): MotionPose {
  const safeRange = Math.max(0.01, range);
  const safeSpeed = Math.max(0.05, speed);
  const travel = safeRange / safeSpeed;
  const total = 2 * (travel + TURN_PAUSE_S);
  let t = elapsed % total;
  if (t < 0) t += total;
  if (t < travel) {
    return { z: zCenter - safeRange + t * safeSpeed, dir: 1, moving: true };
  }
  if (t < travel + TURN_PAUSE_S) {
    return { z: zCenter + safeRange, dir: -1, moving: false };
  }
  const t2 = t - travel - TURN_PAUSE_S;
  if (t2 < travel) {
    return { z: zCenter + safeRange - t2 * safeSpeed, dir: -1, moving: true };
  }
  return { z: zCenter - safeRange, dir: 1, moving: false };
}

interface VisibilityState {
  xrayMode: boolean;
  guidedStep: GuidedStepId;
  cameraPreset: CameraPresetId;
  focusTarget: FocusTargetId;
  productMode: ProductMode;
}

function isCrowdVisibleInView(s: VisibilityState): boolean {
  if (s.xrayMode) return false;
  if (s.guidedStep === 'cabin' || s.guidedStep === 'touch' || s.guidedStep === 'tech') return false;
  if (
    s.cameraPreset === 'interior-wide' ||
    s.cameraPreset === 'cop-closeup' ||
    s.cameraPreset === 'ceiling-detail' ||
    s.cameraPreset === 'xray-full'
  ) {
    return false;
  }
  if (
    s.focusTarget === 'cop' ||
    s.focusTarget === 'buttons' ||
    s.focusTarget === 'walls' ||
    s.focusTarget === 'ceiling' ||
    s.focusTarget === 'floor' ||
    s.focusTarget === 'machine-top' ||
    s.focusTarget === 'xray'
  ) {
    return false;
  }
  // Lobby / escalator hero overviews only; interior and handrail zooms hide the crowd.
  return s.productMode === 'elevator'
    ? s.focusTarget === 'lobby' || s.focusTarget === 'hero'
    : s.focusTarget === 'esc-hero';
}

class AssetBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function useClipPlayer(actions: Record<string, THREE.AnimationAction | null>, initialClip: string | null) {
  const currentRef = useRef<THREE.AnimationAction | null>(null);

  const play = useCallback(
    (clipName: string | null) => {
      if (!clipName) return;
      const next = actions[clipName];
      if (!next || next === currentRef.current) return;
      const previous = currentRef.current;
      if (previous) previous.fadeOut(0.25);
      next.reset().fadeIn(0.25).play();
      currentRef.current = next;
    },
    [actions],
  );

  useEffect(() => {
    if (initialClip) play(initialClip);
    return () => {
      if (currentRef.current) {
        currentRef.current.stop();
        currentRef.current = null;
      }
      for (const action of Object.values(actions)) action?.stop();
    };
  }, [actions, initialClip, play]);

  return play;
}

function SeatedCharacter({
  url,
  offset,
}: {
  url: string;
  offset: [number, number, number];
}) {
  const gltf = useLoader(GLTFLoader, url, configureLoader);
  const rootRef = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const character = useMemo(() => clonePreparedScene(gltf.scene, true), [gltf.scene]);
  const { actions, names } = useAnimations(gltf.animations, rootRef);
  const idleClip = useMemo(
    () => matchClipName(names, 'Sitting_Idle') ?? matchClipName(names, 'Idle') ?? names[0] ?? null,
    [names],
  );
  useClipPlayer(actions, idleClip);

  useFrame(() => {
    const st = useAppStore.getState();
    if (st.peopleAvailable && st.crowdEnabled && isCrowdVisibleInView(st)) invalidate();
  });

  return (
    <group position={offset}>
      <group ref={rootRef}>
        <primitive object={character} />
      </group>
    </group>
  );
}

function RiggedProp({
  url,
  offset,
  seatedUrl,
  seatedOffset,
}: {
  url: string;
  offset: [number, number, number];
  seatedUrl: string | null;
  seatedOffset: [number, number, number];
}) {
  const gltf = useLoader(GLTFLoader, url, configureLoader);
  const propScene = useMemo(() => clonePreparedScene(gltf.scene, true), [gltf.scene]);
  return (
    <group position={offset}>
      <primitive object={propScene} />
      {seatedUrl ? (
        <Suspense fallback={null}>
          <AssetBoundary>
            <SeatedCharacter url={seatedUrl} offset={seatedOffset} />
          </AssetBoundary>
        </Suspense>
      ) : null}
    </group>
  );
}

function RiggedActor({ spec, active }: { spec: ResolvedActorSpec; active: boolean }) {
  const gltf = useLoader(GLTFLoader, spec.url, configureLoader);
  const actorRef = useRef<THREE.Group>(null);
  const charRef = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const character = useMemo(() => clonePreparedScene(gltf.scene, true), [gltf.scene]);
  const { actions, names } = useAnimations(gltf.animations, charRef);

  const cycle = useMemo(
    () => (spec.moving ? motionCycleSeconds(spec.range, spec.speed) : 1),
    [spec.moving, spec.range, spec.speed],
  );
  const initialPose = useMemo<MotionPose>(
    () =>
      spec.moving
        ? sampleMotion(spec.offset * cycle, spec.zCenter, spec.range, spec.speed)
        : { z: spec.zCenter, dir: 1, moving: false },
    [cycle, spec.moving, spec.offset, spec.range, spec.speed, spec.zCenter],
  );
  const elapsedRef = useRef(spec.offset * cycle);

  const clips = useMemo(() => {
    let idle: string | null;
    if (spec.moving) {
      idle = matchClipName(names, 'Idle') ?? names[0] ?? null;
    } else {
      idle =
        matchClipName(names, 'Sitting_Idle') ??
        matchClipName(names, 'Idle') ??
        names[0] ??
        null;
    }
    let move: string | null = null;
    if (spec.moving) {
      const pushing = matchClipName(names, 'Pushing');
      const walking = matchClipName(names, 'Walking');
      move = spec.actor.attachedProp && pushing ? pushing : walking ?? pushing ?? idle;
    }
    return { idle, move };
  }, [names, spec]);

  const initialClip = initialPose.moving ? clips.move : clips.idle;
  const play = useClipPlayer(actions, initialClip);

  useLayoutEffect(() => {
    const group = actorRef.current;
    if (!group) return;
    group.position.set(spec.x, 0, initialPose.z);
    group.rotation.y = initialPose.dir > 0 ? 0 : Math.PI;
  }, [initialPose, spec.x]);

  useFrame((_, delta) => {
    const group = actorRef.current;
    if (!group) return;
    const st = useAppStore.getState();
    if (!(active && st.peopleAvailable && st.crowdEnabled && isCrowdVisibleInView(st))) return;
    const dt = Math.min(delta, 0.05);
    if (spec.moving) {
      elapsedRef.current += dt;
      const pose = sampleMotion(elapsedRef.current, spec.zCenter, spec.range, spec.speed);
      group.position.z = pose.z;
      group.position.x = spec.x;
      const targetRotation = pose.dir > 0 ? 0 : Math.PI;
      group.rotation.y = THREE.MathUtils.damp(group.rotation.y, targetRotation, 7, dt);
      play(pose.moving ? clips.move : clips.idle);
    } else {
      play(clips.idle);
    }
    invalidate();
  });

  return (
    <group ref={actorRef} name={spec.actor.id}>
      <group ref={charRef}>
        <primitive object={character} />
      </group>
      {spec.propUrl ? (
        <Suspense fallback={null}>
          <AssetBoundary>
            <RiggedProp
              url={spec.propUrl}
              offset={spec.propOffset}
              seatedUrl={spec.seatedUrl}
              seatedOffset={spec.seatedOffset}
            />
          </AssetBoundary>
        </Suspense>
      ) : null}
    </group>
  );
}

export function RiggedPeople() {
  const useCase = useAppStore((s) => s.useCase);
  const crowdEnabled = useAppStore((s) => s.crowdEnabled);
  const peopleAvailable = useAppStore((s) => s.peopleAvailable);
  const visibleInCurrentView = useAppStore((s) => isCrowdVisibleInView(s));
  const setPeopleAvailable = useAppStore((s) => s.setPeopleAvailable);

  const specs = useMemo(
    () => buildActorSpecs(crowdManifest?.scenes?.[useCase], useCase),
    [useCase],
  );
  const hasActors = specs.length > 0;

  useEffect(() => {
    setPeopleAvailable(hasActors);
  }, [hasActors, setPeopleAvailable]);

  useEffect(
    () => () => {
      setPeopleAvailable(false);
    },
    [setPeopleAvailable],
  );

  if (!hasActors || !crowdEnabled || !visibleInCurrentView) return null;
  const active = peopleAvailable && crowdEnabled && visibleInCurrentView;

  return (
    <group name="crowd">
      {specs.map((spec) => (
        <Suspense key={spec.key} fallback={null}>
          <AssetBoundary>
            <RiggedActor spec={spec} active={active} />
          </AssetBoundary>
        </Suspense>
      ))}
    </group>
  );
}
