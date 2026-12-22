import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type JSX } from 'react';
import { invalidate, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  StretcherAsset,
  FIGURE_PART_NAMES,
  FIGURE_REST_POSE,
  useCorporateFigureGeometries,
  type FigurePartName,
} from '../assets/PropAssetLoader';
import { USE_CASE_PRESETS, computeEscalatorLengthMm } from '../../data/catalog';
import { useAppStore } from '../../store/useAppStore';
import type { EscalatorConfig, ProductMode, UseCaseId } from '../../types/sjec';
import { computeEscalatorLayout } from '../escalator/escalatorMath';
import {
  createElevatorActorPlans,
  createEscalatorRiderPlan,
  createHospitalStretcherPlan,
  evaluateElevatorActor,
  evaluateEscalatorRider,
  evaluateHospitalMedic,
  evaluateHospitalStretcher,
  evaluateHospitalWaiter,
  type CrowdPose,
  type ElevatorActorPlan,
  type EscalatorRiderPlan,
  type HospitalStretcherPlan,
} from './crowdPaths';

interface ActorWardrobe {
  torso: string;
  legs: string;
  hair: string;
  skin: string;
  briefcase: boolean;
  briefcaseColor: string;
}

interface RestPartPose {
  px: number;
  py: number;
  pz: number;
  quat: THREE.Quaternion;
}

const HAIR_TONES = ['#241a14', '#3c2518', '#1b1511', '#5a3b24'];
const SKIN_TONES = ['#c68d68', '#9a6a4a', '#e2b28d', '#7f5238'];
const ACTOR_SCALES = [1.0, 0.955, 1.02, 0.975, 1.005];

function buildWardrobe(useCase: UseCaseId, productMode: ProductMode): ActorWardrobe[] {
  const key: Exclude<UseCaseId, 'studio'> =
    productMode === 'escalator' ? 'mall' : useCase === 'studio' ? 'office' : useCase;
  const p = USE_CASE_PRESETS[key].wardrobe;

  const make = (
    torso: string,
    legs: string,
    i: number,
    briefcase = false,
    briefcaseColor = p[4],
  ): ActorWardrobe => ({
    torso,
    legs,
    hair: HAIR_TONES[i % HAIR_TONES.length],
    skin: SKIN_TONES[i % SKIN_TONES.length],
    briefcase,
    briefcaseColor,
  });

  if (key === 'mall') {
    return [make(p[0], p[4], 0), make(p[1], p[3], 1), make(p[2], p[4], 2)];
  }
  if (key === 'hospital') {
    // Two teal-scrub medics on the stretcher + nurse + visitor waiting politely aside.
    return [make(p[0], p[0], 1), make(p[1], p[1], 3), make(p[2], p[0], 2), make(p[3], p[3], 0)];
  }
  if (key === 'hotel') {
    // Warm camel / slate guest attire.
    return [
      make(p[0], p[3], 2),
      make(p[1], p[4], 1),
      make(p[2], p[1], 3),
      make(p[3], p[4], 0),
    ];
  }
  // Office (and neutral studio fallback): tailored navy / charcoal / stone blazers.
  const office = useCase === 'office' && productMode === 'elevator';
  return [
    make(p[0], p[1], 0, office, p[4]),
    make(p[1], p[1], 2, false, p[4]),
    make(p[2], p[0], 3, office, p[4]),
    make(p[0], p[1], 1, false, p[4]),
  ];
}

/* ───────────────────────── Module scratch (zero per-frame allocations) ───────────────────────── */

const _rootMat = new THREE.Matrix4();
const _localMat = new THREE.Matrix4();
const _outMat = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _animQuat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _posVec = new THREE.Vector3();
const _scaleVec = new THREE.Vector3();
const _color = new THREE.Color();
const _pose: CrowdPose = { x: 0, y: 0, z: 0, yaw: 0, stride: 0 };
const _stretcherPose: CrowdPose = { x: 0, y: 0, z: 0, yaw: 0, stride: 0 };

const _actorX = new Float32Array(5);
const _actorY = new Float32Array(5);
const _actorZ = new Float32Array(5);
const _actorYaw = new Float32Array(5);
const _actorStride = new Float32Array(5);
const _actorPhase = new Float32Array(5);

interface CrowdSceneProps {
  productMode: ProductMode;
  useCase: UseCaseId;
  doorOpen: boolean;
  escalatorConfig: EscalatorConfig;
}

function CrowdScene({ productMode, useCase, doorOpen, escalatorConfig }: CrowdSceneProps) {
  const geometries = useCorporateFigureGeometries();
  const actorCount = productMode === 'escalator' ? 3 : 4;

  const wardrobe = useMemo(() => buildWardrobe(useCase, productMode), [useCase, productMode]);

  const briefcaseActors = useMemo(() => {
    const indices: number[] = [];
    for (let i = 0; i < wardrobe.length; i++) {
      if (wardrobe[i].briefcase) indices.push(i);
    }
    return indices;
  }, [wardrobe]);

  const activeParts = useMemo(
    () => FIGURE_PART_NAMES.filter((part: FigurePartName) => part !== 'briefcase' || briefcaseActors.length > 0),
    [briefcaseActors],
  );

  const restPose = useMemo(() => {
    const out = {} as Record<FigurePartName, RestPartPose>;
    for (const name of FIGURE_PART_NAMES) {
      const rest = FIGURE_REST_POSE[name];
      const rot = rest.rotation;
      const rx = rot ? rot[0] : 0;
      const ry = rot ? rot[1] : 0;
      const rz = rot ? rot[2] : 0;
      const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
      out[name] = {
        px: rest.position[0],
        py: rest.position[1],
        pz: rest.position[2],
        quat,
      };
    }
    return out;
  }, []);

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.58,
        metalness: 0.02,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  const escalatorLayout = useMemo(() => {
    if (productMode !== 'escalator') return null;
    const layout = computeEscalatorLayout(escalatorConfig);
    return {
      L: computeEscalatorLengthMm(escalatorConfig.modelId, escalatorConfig.riseMm) / 1000,
      H: escalatorConfig.riseMm / 1000,
      W: escalatorConfig.stepWidthMm / 1000,
      inclineBottomZ: layout.inclineBottomZ,
      inclineTopZ: layout.inclineTopZ,
    };
  }, [
    productMode,
    escalatorConfig.modelId,
    escalatorConfig.riseMm,
    escalatorConfig.stepWidthMm,
    escalatorConfig.balustrade,
  ]);

  const elevatorPlans = useMemo<ElevatorActorPlan[] | null>(
    () => (productMode === 'elevator' && useCase !== 'hospital' ? createElevatorActorPlans(actorCount) : null),
    [productMode, useCase, actorCount],
  );
  const stretcherPlan = useMemo<HospitalStretcherPlan | null>(
    () => (productMode === 'elevator' && useCase === 'hospital' ? createHospitalStretcherPlan() : null),
    [productMode, useCase],
  );
  const escalatorPlan = useMemo<EscalatorRiderPlan | null>(
    () => (escalatorLayout ? createEscalatorRiderPlan(escalatorLayout, actorCount) : null),
    [escalatorLayout, actorCount],
  );

  const meshRefs = useRef<Record<FigurePartName, THREE.InstancedMesh | null>>(
    {} as Record<FigurePartName, THREE.InstancedMesh | null>,
  );
  const refSetters = useMemo(() => {
    const setters = {} as Record<FigurePartName, (mesh: THREE.InstancedMesh | null) => void>;
    for (const name of FIGURE_PART_NAMES) {
      setters[name] = (mesh) => {
        meshRefs.current[name] = mesh;
      };
    }
    return setters;
  }, []);

  const stretcherRef = useRef<THREE.Group | null>(null);
  const elapsedRef = useRef(0);

  useLayoutEffect(() => {
    elapsedRef.current = 0;
  }, [productMode, useCase]);

  // Per-instance wardrobe / skin / hair colors (instanceColor, drawn once per instance).
  useLayoutEffect(() => {
    for (let pi = 0; pi < activeParts.length; pi++) {
      const part = activeParts[pi];
      const mesh = meshRefs.current[part];
      if (!mesh) continue;
      const isBriefcase = part === 'briefcase';
      const count = isBriefcase ? briefcaseActors.length : actorCount;
      for (let j = 0; j < count; j++) {
        const actorIndex = isBriefcase ? briefcaseActors[j] : j;
        const a = wardrobe[actorIndex < wardrobe.length ? actorIndex : wardrobe.length - 1];
        let hex: string;
        switch (part) {
          case 'head':
          case 'arm_l':
          case 'arm_r':
            hex = a.skin;
            break;
          case 'hair':
            hex = a.hair;
            break;
          case 'torso':
            hex = a.torso;
            break;
          case 'leg_l':
          case 'leg_r':
            hex = a.legs;
            break;
          case 'briefcase':
            hex = a.briefcaseColor;
            break;
          default:
            hex = a.torso;
        }
        mesh.setColorAt(j, _color.set(hex));
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.count = count;
    }
  }, [activeParts, wardrobe, briefcaseActors, actorCount]);

  const updateCrowd = useCallback(
    (elapsed: number) => {
      const count = actorCount;

      if (productMode === 'escalator') {
        if (!escalatorPlan) return;
        for (let i = 0; i < count; i++) {
          evaluateEscalatorRider(escalatorPlan, elapsed, i, _pose);
          _actorX[i] = _pose.x;
          _actorY[i] = _pose.y;
          _actorZ[i] = _pose.z;
          _actorYaw[i] = _pose.yaw;
          _actorStride[i] = _pose.stride;
          _actorPhase[i] = elapsed * 7.2 + i * 1.7;
        }
      } else if (stretcherPlan) {
        evaluateHospitalStretcher(stretcherPlan, elapsed, _stretcherPose);
        const group = stretcherRef.current;
        if (group) {
          group.position.set(_stretcherPose.x, _stretcherPose.y, _stretcherPose.z);
          group.rotation.y = _stretcherPose.yaw;
        }
        for (let i = 0; i < count; i++) {
          if (i < 2) evaluateHospitalMedic(_stretcherPose, i, _pose);
          else evaluateHospitalWaiter(i - 2, _pose);
          _actorX[i] = _pose.x;
          _actorY[i] = _pose.y;
          _actorZ[i] = _pose.z;
          _actorYaw[i] = _pose.yaw;
          _actorStride[i] = _pose.stride;
          _actorPhase[i] = elapsed * 6.4 + i * 2.3;
        }
      } else if (elevatorPlans) {
        for (let i = 0; i < count; i++) {
          const plan = elevatorPlans[i < elevatorPlans.length ? i : elevatorPlans.length - 1];
          evaluateElevatorActor(plan, elapsed, _pose);
          _actorX[i] = _pose.x;
          _actorY[i] = _pose.y;
          _actorZ[i] = _pose.z;
          _actorYaw[i] = _pose.yaw;
          _actorStride[i] = _pose.stride;
          _actorPhase[i] = elapsed * 7.2 + i * 1.7;
        }
      } else {
        return;
      }

      // Rigid-part bone animation: InstancedMesh matrices for head/hair/torso/arms/legs/briefcase.
      for (let pi = 0; pi < activeParts.length; pi++) {
        const part = activeParts[pi];
        const mesh = meshRefs.current[part];
        if (!mesh) continue;
        const rest = restPose[part];
        const isBriefcase = part === 'briefcase';
        const partCount = isBriefcase ? briefcaseActors.length : count;

        for (let j = 0; j < partCount; j++) {
          const i = isBriefcase ? briefcaseActors[j] : j;
          const x = _actorX[i];
          const y = _actorY[i];
          const z = _actorZ[i];
          const yaw = _actorYaw[i];
          const stride = _actorStride[i];
          const phase = _actorPhase[i];
          const scale = ACTOR_SCALES[i < ACTOR_SCALES.length ? i : ACTOR_SCALES.length - 1];

          const bob = stride * 0.022 * Math.abs(Math.sin(phase));

          _posVec.set(x, y + bob, z);
          _euler.set(0, yaw, 0, 'XYZ');
          _quat.setFromEuler(_euler);
          _scaleVec.set(scale, scale, scale);
          _rootMat.compose(_posVec, _quat, _scaleVec);

          const swing = Math.sin(phase) * stride;
          let ax = 0;
          let ay = 0;
          let az = 0;
          switch (part) {
            case 'arm_l':
              ax = -swing * 0.55;
              break;
            case 'arm_r':
              ax = swing * 0.55;
              break;
            case 'leg_l':
              ax = swing * 0.58;
              break;
            case 'leg_r':
              ax = -swing * 0.58;
              break;
            case 'torso':
              ax = 0.03 * stride;
              ay = swing * 0.04;
              break;
            case 'head':
            case 'hair':
              ax = -0.02 * stride;
              ay = -swing * 0.035;
              break;
            case 'briefcase':
              ax = swing * 0.24;
              break;
            default:
              break;
          }

          _euler.set(ax, ay, az, 'XYZ');
          _animQuat.setFromEuler(_euler);
          _quat.copy(rest.quat).multiply(_animQuat);

          _posVec.set(rest.px, rest.py, rest.pz);
          _scaleVec.set(1, 1, 1);
          _localMat.compose(_posVec, _quat, _scaleVec);
          _outMat.multiplyMatrices(_rootMat, _localMat);
          mesh.setMatrixAt(j, _outMat);
        }

        mesh.count = partCount;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    [
      productMode,
      actorCount,
      escalatorPlan,
      stretcherPlan,
      elevatorPlans,
      activeParts,
      briefcaseActors,
      restPose,
    ],
  );

  useLayoutEffect(() => {
    updateCrowd(elapsedRef.current);
  }, [updateCrowd]);

  const paused = productMode === 'escalator' ? !escalatorConfig.running : !doorOpen;

  useEffect(() => {
    if (!paused) invalidate();
  }, [paused]);

  useFrame((_, delta) => {
    if (paused) return;
    const dt = delta > 0.05 ? 0.05 : delta < 0 ? 0 : delta;
    elapsedRef.current += dt;
    updateCrowd(elapsedRef.current);
    invalidate();
  });

  return (
    <>
      {activeParts.map((part: FigurePartName) => {
        const count = part === 'briefcase' ? briefcaseActors.length : actorCount;
        return (
          <instancedMesh
            key={part}
            ref={refSetters[part]}
            args={[geometries[part], material, count]}
            frustumCulled={false}
            castShadow={false}
            receiveShadow={false}
          />
        );
      })}
      {stretcherPlan && (
        <group ref={stretcherRef} position={[0, 0, 2.85]} rotation={[0, Math.PI, 0]}>
          <StretcherAsset />
        </group>
      )}
    </>
  );
}

/**
 * Stylized editorial corporate crowd for both product modes.
 * Wrapper reads store gating and mounts the scene only while the crowd is visible/active;
 * the scene itself advances + invalidates only on moving frames.
 */
export function ArchitecturalCrowd(): JSX.Element | null {
  const crowdEnabled = useAppStore((s) => s.crowdEnabled);
  const focusTarget = useAppStore((s) => s.focusTarget);
  const productMode = useAppStore((s) => s.productMode);
  const useCase = useAppStore((s) => s.useCase);
  const doorOpen = useAppStore((s) => s.doorOpen);
  const escalatorConfig = useAppStore((s) => s.escalatorConfig);

  if (!crowdEnabled) return null;
  if (focusTarget === 'buttons' || focusTarget === 'cop') return null;

  return (
    <CrowdScene
      productMode={productMode}
      useCase={useCase}
      doorOpen={doorOpen}
      escalatorConfig={escalatorConfig}
    />
  );
}
