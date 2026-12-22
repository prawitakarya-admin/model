import { Component, Suspense, useMemo, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';

export const MECH_PATHS = {
  pmTractionMrl: '/models/mech/pm-traction-mrl.glb',
  pmTractionMra: '/models/mech/pm-traction-mra.glb',
  overspeedGovernor: '/models/mech/overspeed-governor.glb',
  carBalustrade: '/models/mech/car-balustrade.glb',
  copFrame: '/models/mech/cop-frame.glb',
  fob340: '/models/mech/fob340.glb',
  buttonBc001: '/models/mech/button-bc001.glb',
  buttonBs001: '/models/mech/button-bs001.glb',
  escNewel: '/models/mech/esc-newel.glb',
} as const;

export interface AssetProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  visible?: boolean;
}

let preloaded = false;
export function preloadMechAssets(): void {
  if (preloaded) return;
  preloaded = true;
  Object.values(MECH_PATHS).forEach((path) => useGLTF.preload(path));
}

function FallbackMesh({ kind, position, rotation, scale }: { kind: string } & AssetProps) {
  const color =
    kind === 'buttonBc001' || kind === 'buttonBs001'
      ? '#b8bcc0'
      : kind === 'copFrame' || kind === 'fob340'
        ? '#9aa0a5'
        : kind === 'escNewel'
          ? '#c4c8cb'
          : '#e2ad10';
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {kind === 'buttonBc001' ? (
        <mesh castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.012, 28]} />
          <meshStandardMaterial color={color} metalness={0.9} roughness={0.25} />
        </mesh>
      ) : (
        <mesh castShadow>
          <boxGeometry args={[0.42, 0.36, 0.22]} />
          <meshStandardMaterial color={color} metalness={0.55} roughness={0.38} />
        </mesh>
      )}
    </group>
  );
}

class AssetBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    /* silence missing-asset noise inside the stage; fallback stays visible */
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function LoadedAsset({
  path,
  kind,
  position,
  rotation,
  scale,
  visible = true,
}: AssetProps & { path: string; kind: string }) {
  const gltf = useGLTF(path);
  const object = useMemo(() => {
    const cloned = gltf.scene.clone(true);
    cloned.traverse((child: any) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m: any) => {
            if (m && 'envMapIntensity' in m) m.envMapIntensity = 1.15;
          });
        }
      }
    });
    return cloned;
  }, [gltf.scene]);

  return (
    <group position={position} rotation={rotation} scale={scale} visible={visible}>
      <primitive object={object} />
    </group>
  );
}

function makeAsset(path: string, kind: string) {
  return function Asset(props: AssetProps) {
    return (
      <AssetBoundary fallback={<FallbackMesh kind={kind} {...props} />}>
        <Suspense fallback={<FallbackMesh kind={kind} {...props} />}>
          <LoadedAsset path={path} kind={kind} {...props} />
        </Suspense>
      </AssetBoundary>
    );
  };
}

export const PmTractionMrlAsset = makeAsset(MECH_PATHS.pmTractionMrl, 'pmTractionMrl');
export const PmTractionMraAsset = makeAsset(MECH_PATHS.pmTractionMra, 'pmTractionMra');
export const OverspeedGovernorAsset = makeAsset(MECH_PATHS.overspeedGovernor, 'overspeedGovernor');
export const CarBalustradeAsset = makeAsset(MECH_PATHS.carBalustrade, 'carBalustrade');
export const CopFrameAsset = makeAsset(MECH_PATHS.copFrame, 'copFrame');
export const Fob340Asset = makeAsset(MECH_PATHS.fob340, 'fob340');
export const ButtonBc001Asset = makeAsset(MECH_PATHS.buttonBc001, 'buttonBc001');
export const ButtonBs001Asset = makeAsset(MECH_PATHS.buttonBs001, 'buttonBs001');
export const EscNewelAsset = makeAsset(MECH_PATHS.escNewel, 'escNewel');
