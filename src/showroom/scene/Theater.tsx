import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useShowroom } from '../store';
import { WORLDS, type WorldDef } from '../worlds';
import { PALETTES, worldMaterials } from './build/materials';
import { SHADOW_LAYER } from './build/Builder';
import { buildLobby } from './arch/lobby';
import { buildAtrium } from './arch/atrium';
import { clearColliders, setColliders, setRoom } from './camera/collision';
import { CameraSystem, cameraApi, cameraState } from './camera/CameraSystem';
import { CAR_FRONT, Elevator, copAnchor } from './elevator/Elevator';
import { elevatorSim } from './elevator/sim';
import { Escalators } from './escalator/Escalator';
import { Crowd, preloadCrowd } from './crowd/Crowd';
import { cancelDirector, runKiosk, runStory } from './director';

class CanvasBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <div className="canvas-fallback"><strong>3D stage unavailable</strong><span>This device could not start WebGL. Reload to retry.</span></div>;
    return this.props.children;
  }
}

/** Drives the elevator state machine; renders on demand only while something moves. */
function SimDriver() {
  const invalidate = useThree((s) => s.invalidate);
  useFrame((_, dt) => {
    elevatorSim.tick(dt);
    if (elevatorSim.active) invalidate();
  });
  useEffect(() => useShowroom.subscribe(() => invalidate()), [invalidate]);
  useEffect(() => { const off = elevatorSim.subscribe(() => invalidate()); return () => { off(); }; }, [invalidate]);
  return null;
}

function WorldScene({ world }: { world: WorldDef }) {
  const pal = PALETTES[world.id];
  const wm = useMemo(() => worldMaterials(world.id), [world.id]);
  const arch = useMemo(() => {
    const b = world.product === 'elevator' ? buildLobby(world, wm.mats, wm.uv) : buildAtrium(world, wm.mats, wm.uv);
    const group = b.build(`arch-${world.id}`);
    return { group, cols: b.colliders };
  }, [world, wm]);
  useEffect(() => {
    setRoom(world.room.min, world.room.max);
    setColliders('arch', arch.cols);
    preloadCrowd(world);
    return () => { clearColliders('arch'); arch.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); wm.dispose(); };
  }, [arch, world, wm]);

  const xray = useShowroom((s) => s.xray);
  const blackout = useShowroom((s) => s.blackout);
  const quake = useShowroom((s) => s.quake);
  // X-ray: portal wall, ceiling and hoistway turn to translucent drafting glass
  useEffect(() => {
    for (const k of ['core', 'ceiling', 'shaft']) {
      const m = wm.mats[k] as THREE.MeshStandardMaterial;
      m.transparent = xray;
      m.opacity = xray ? (k === 'shaft' ? 0.1 : 0.12) : 1;
      m.depthWrite = !xray;
      m.needsUpdate = true;
    }
  }, [xray, wm]);
  useEffect(() => {
    const cove = wm.mats.cove as THREE.MeshStandardMaterial;
    cove.emissiveIntensity = blackout ? 0.05 : pal.coveI;
  }, [blackout, wm, pal]);

  const root = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  useFrame(({ clock }) => {
    if (!root.current) return;
    if (quake > 0) {
      const t = clock.elapsedTime;
      root.current.position.set(Math.sin(t * 29) * 0.018 * quake, 0, Math.sin(t * 23 + 1) * 0.014 * quake);
      invalidate();
    } else if (root.current.position.lengthSq() > 0) root.current.position.set(0, 0, 0);
  });

  const esc = world.product === 'escalator';
  const center: [number, number, number] = esc ? [0, 0, 0] : [0, 0, 3.6];
  const s = pal.sun.dir;
  const k = blackout ? 0.12 : 1;
  const sun = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    if (!sun.current) return;
    sun.current.target.position.set(...center);
    sun.current.target.updateMatrixWorld();
    sun.current.shadow.camera.layers.enable(SHADOW_LAYER); // merged shadow proxies live on this layer
    sun.current.shadow.camera.layers.enable(0);
  });
  const span = esc ? 14 : 6.5;

  return (
    <group ref={root}>
      <color attach="background" args={[pal.bg]} />
      <hemisphereLight args={[pal.hemi[0], pal.hemi[1], pal.hemi[2] * k]} />
      <directionalLight
        ref={sun}
        position={[center[0] + s[0], s[1], center[2] + s[2]]}
        intensity={pal.sun.intensity * k}
        color={pal.sun.color}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.038}
        shadow-radius={2.5}
        shadow-camera-left={-span}
        shadow-camera-right={span}
        shadow-camera-top={span}
        shadow-camera-bottom={-span}
        shadow-camera-near={0.5}
        shadow-camera-far={esc ? 60 : 30}
      />
      <directionalLight position={[-s[0], s[1] * 0.6, -s[2] + 4]} intensity={0.32 * k} color="#dfe8f2" />
      <primitive object={arch.group} />
      {world.product === 'elevator' ? <Elevator world={world} mats={wm.mats} /> : <Escalators world={world} mats={wm.mats} />}
      <Suspense fallback={null}><Crowd world={world} /></Suspense>
      <BakedEnvironment worldId={world.id} intensity={blackout ? 0.18 : pal.env} />
    </group>
  );
}

/**
 * Baked architectural IBL: curtain-wall panels + linear ceiling strips rendered ONCE through PMREM,
 * then every intermediate target is disposed (one live env texture, no per-frame cost).
 */
function BakedEnvironment({ worldId, intensity }: { worldId: string; intensity: number }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const env = new THREE.Scene();
    env.background = new THREE.Color(worldId === 'hotel' ? '#3a2f27' : '#bdb9b2');
    const panel = (color: string, k: number, w: number, h: number, pos: [number, number, number], rot: [number, number, number]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(...pos); m.rotation.set(...rot); env.add(m);
    };
    panel('#f4f8ff', 5, 14, 4, [9, 3, 3], [0, -Math.PI / 2, 0]); // daylight curtain wall
    panel('#fff1dc', 1.6, 12, 3, [-9, 3, 2], [0, Math.PI / 2, 0]);
    for (const z of [-3, 0, 3, 6]) panel('#ffe7c4', 3.2, 10, 0.25, [0, 5, z], [Math.PI / 2, 0, 0]); // linear coves
    panel('#d8cfc2', 0.8, 20, 20, [0, -2, 0], [-Math.PI / 2, 0, 0]); // floor bounce
    panel('#ffffff', 2.2, 8, 3, [0, 2.5, 10], [0, Math.PI, 0]);
    const pm = new THREE.PMREMGenerator(gl);
    const rt = pm.fromScene(env, 0.02, 0.1, 100);
    pm.dispose();
    env.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    scene.environment = rt.texture;
    invalidate();
    return () => { if (scene.environment === rt.texture) scene.environment = null; rt.dispose(); };
  }, [gl, scene, worldId, invalidate]);
  useEffect(() => { scene.environmentIntensity = intensity; invalidate(); }, [scene, intensity, invalidate]);
  return null;
}

function Bridge() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const st = () => useShowroom.getState();
    (window as unknown as { __SJEC_DEBUG__: unknown }).__SJEC_DEBUG__ = {
      getCameraState: () => cameraState(),
      setWorld: (id: keyof typeof WORLDS) => { cancelDirector(); st().setWorld(id); },
      runStory: (id: 'ride' | 'ard' | 'seismic') => runStory(id),
      setCameraMode: (m: 'orbit' | 'walk' | 'tour') => st().setCameraMode(m),
      setOrbitAzimuth: (rad: number) => { const c = cameraApi.controls; if (!c) return; c.stop(); void c.rotateAzimuthTo(rad, false); c.update(0); c.update(0); invalidate(); },
      setFocus: (f: 'home' | 'cop' | 'xray' | 'comb' | 'walkway' | 'interior') => st().setFocus(f),
      set: (p: Record<string, unknown>) => st().set(p),
      actorCount: () => { let n = 0; scene.traverse((o) => { if (o.userData?.mixer) n++; }); return n; },
      getMetrics: () => {
        gl.render(scene, camera);
        return { drawCalls: gl.info.render.calls, triangles: gl.info.render.triangles, textures: gl.info.memory.textures, geometries: gl.info.memory.geometries, programs: gl.info.programs?.length ?? 0, world: st().world, phase: elevatorSim.phase, floor: elevatorSim.floor };
      },
      sim: elevatorSim,
      /** QA: place the walk camera (software GL walks ~0.1 m/s, so rigs start next to the target) */
      setWalk: (x: number, z: number, yaw: number) => { const w = cameraApi.walk; w.pos.set(x, 1.68, z); w.yaw = yaw; w.pitch = -0.05; w.vel.set(0, 0, 0); w.glide = null; invalidate(); },
      /** QA: stand inside the car and face the COP */
      faceCop: () => {
        const wd = WORLDS[st().world]; if (!wd.elevator) return;
        const w = cameraApi.walk, cop = copAnchor(wd), c = wd.elevator.car;
        w.pos.set(-c.w * 0.15, 1.68, CAR_FRONT - c.d * 0.7);
        const dx = cop.pos.x - w.pos.x, dz = cop.pos.z - w.pos.z;
        w.yaw = Math.atan2(-dx, -dz); w.pitch = Math.atan2(cop.pos.y - 1.68, Math.hypot(dx, dz)); w.vel.set(0, 0, 0); w.glide = null; invalidate();
      },
      /** fast-forward animation mixers (software-GL capture rigs render ~2 fps) */
      advance: (sec: number) => { scene.traverse((o) => { const m = o.userData?.mixer as THREE.AnimationMixer | undefined; if (m) for (let t = 0; t < sec; t += 0.05) m.update(0.05); }); invalidate(); },
      scene,
    };
    gl.info.autoReset = true;
    return () => { delete (window as unknown as { __SJEC_DEBUG__?: unknown }).__SJEC_DEBUG__; };
  }, [gl, scene, camera, invalidate]);

  // branded snapshot: render one frame, stamp it, download PNG
  useEffect(() => {
    const onSnap = () => {
      gl.render(scene, camera);
      const src = gl.domElement;
      const c = document.createElement('canvas');
      c.width = src.width; c.height = src.height;
      const x = c.getContext('2d')!;
      x.drawImage(src, 0, 0);
      const pad = Math.round(c.width * 0.018), fs = Math.max(14, Math.round(c.width * 0.013));
      x.fillStyle = 'rgba(248,247,244,0.92)';
      x.fillRect(0, c.height - fs * 3, c.width, fs * 3);
      x.fillStyle = '#C8102E'; x.fillRect(0, c.height - fs * 3, Math.round(fs * 0.35), fs * 3);
      x.fillStyle = '#141518';
      x.font = `600 ${fs}px "Archivo Variable", system-ui, sans-serif`;
      x.textBaseline = 'middle';
      x.fillText('PT Prawita Karya × SJEC · Reference Concept', pad, c.height - fs * 1.5);
      x.font = `500 ${Math.round(fs * 0.8)}px "JetBrains Mono Variable", monospace`;
      x.textAlign = 'right';
      x.fillText(WORLDS[useShowroom.getState().world].title.en, c.width - pad, c.height - fs * 1.5);
      const a = document.createElement('a');
      a.download = `prawita-sjec-${useShowroom.getState().world}-reference.png`;
      a.href = c.toDataURL('image/png');
      a.click();
    };
    window.addEventListener('sjec:snapshot', onSnap);
    return () => window.removeEventListener('sjec:snapshot', onSnap);
  }, [gl, scene, camera]);
  return null;
}

function Exposure() {
  const gl = useThree((s) => s.gl);
  const world = useShowroom((s) => s.world);
  useEffect(() => { gl.toneMappingExposure = WORLDS[world].exposure; }, [gl, world]);
  // portrait phones: widen the vertical FOV so the lobby still reads (40° at desktop, up to 72° at 390×844)
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    cam.fov = aspect >= 1.2 ? 40 : Math.min(72, 40 + (1.2 - aspect) * 45);
    cam.updateProjectionMatrix();
    invalidate();
  }, [camera, size, invalidate]);
  return null;
}

export function Theater() {
  const world = useShowroom((s) => s.world);
  const kiosk = useShowroom((s) => s.kiosk);
  useEffect(() => {
    if (kiosk) { void runKiosk(); return; }
    // deep links from the landing page: ?focus=xray|comb|cop|walkway, ?story=ride|ard|seismic
    const q = new URLSearchParams(window.location.search);
    const focus = q.get('focus');
    const story = q.get('story');
    const timers: number[] = [];
    if (focus && ['xray', 'comb', 'cop', 'walkway', 'interior'].includes(focus)) timers.push(window.setTimeout(() => (focus === 'xray' ? useShowroom.getState().setXray(true) : useShowroom.getState().setFocus(focus as 'comb')), 600));
    if (story === 'ride' || story === 'ard' || story === 'seismic') timers.push(window.setTimeout(() => void runStory(story), 1800));
    return () => timers.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const mobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const capture = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('capture') === '1';
  return (
    <div className="stage">
      <CanvasBoundary>
        <Canvas
          frameloop="demand"
          shadows
          dpr={capture ? 2 : mobile ? 1 : [1, 1.75]}
          gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
          camera={{ position: WORLDS[world].home.pos, fov: 40, near: 0.06, far: 140 }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.outputColorSpace = THREE.SRGBColorSpace;
            gl.shadowMap.type = THREE.PCFShadowMap; // r187 removed PCFSoftShadowMap; PCF + shadow.radius is the soft path
          }}
        >
          <Exposure />
          <SimDriver />
          <CameraSystem />
          <Bridge />
          <WorldScene key={world} world={WORLDS[world]} />
        </Canvas>
      </CanvasBoundary>
    </div>
  );
}
