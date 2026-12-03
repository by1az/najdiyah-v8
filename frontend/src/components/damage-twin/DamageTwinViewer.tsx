'use client';

/**
 * DamageTwinViewer — WebGL view of a building's representative twin with the
 * inspection damages projected onto its façades (Damage Map section).
 *
 * Controls: drag = orbit · right-drag / Shift+drag / two fingers = pan · wheel / pinch = zoom ·
 * click a wall = select façade · click a damage = open its card.
 */
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createMudBrickTexture,
  createMudBumpTexture,
  createStoneFoundationTexture,
  createWoodTexture
} from '../twin/ProceduralNajdiTextures';
import { getSeverityColor } from '../../lib/damageColors';
import {
  CHANGE_LABELS,
  ChangeStatus,
  FacadeKey,
  MassingProfile,
  PlacedDamage
} from '../../lib/twin/damageTwin';

export interface ViewerDamage {
  placed: PlacedDamage;
  status?: ChangeStatus; // set in comparison mode
}

export type ViewerCommand =
  | { type: 'view'; view: FacadeKey | 'iso' | 'top'; n: number }
  | { type: 'zoom'; dir: 1 | -1; n: number }
  | { type: 'reset'; n: number };

export interface TwinLayers {
  damage: boolean;       // damage areas in the approved class colours
  severity: boolean;     // severity rings (and severity colours when the damage layer is off)
  measurements: boolean; // measurement labels (cm only with a scale reference)
  thermal: boolean;      // thermal images / suspicion areas linked to façades
  temporal: boolean;     // comparison with an earlier inspection (statuses come from the parent)
}

export interface PhotoDrape {
  facade: FacadeKey;
  url: string;
}

export interface ThermalDrape {
  facade: FacadeKey;
  url: string;
  anomalies: { bbox: [number, number, number, number]; kind: 'cold' | 'hot' }[];
  isDemo: boolean;
}

export interface CloudLayer {
  points: Float32Array;
  min: [number, number, number];
  max: [number, number, number];
}

export interface DamageTwinViewerProps {
  profile: MassingProfile;
  damages: ViewerDamage[];
  selectedKey: string | null;
  onSelectDamage: (key: string | null) => void;
  selectedFacade: FacadeKey | null;
  onSelectFacade: (f: FacadeKey | null) => void;
  layers: TwinLayers;
  /** measurement label per damage key (shown with the measurements layer) */
  labels?: Record<string, string>;
  /** the inspection's original photo, projected on the façade it was taken of */
  photoDrape?: PhotoDrape | null;
  thermalDrapes?: ThermalDrape[];
  pointCloud?: CloudLayer | null;
  showMassing?: boolean;
  showZones: boolean;
  autoRotate: boolean;
  command: ViewerCommand | null;
  className?: string;
}

interface Orbit {
  radius: number;
  theta: number;
  phi: number;
  target: THREE.Vector3;
}

// Façade geometry helpers — u: 0..1 left→right as seen from outside, v: 0..1 bottom→top
function facadeFrame(f: FacadeKey, W: number, D: number) {
  switch (f) {
    case 'N':
      return { normal: new THREE.Vector3(0, 0, 1), len: W, point: (u: number) => new THREE.Vector3(-W / 2 + u * W, 0, D / 2) };
    case 'S':
      return { normal: new THREE.Vector3(0, 0, -1), len: W, point: (u: number) => new THREE.Vector3(W / 2 - u * W, 0, -D / 2) };
    case 'E':
      return { normal: new THREE.Vector3(1, 0, 0), len: D, point: (u: number) => new THREE.Vector3(W / 2, 0, D / 2 - u * D) };
    default:
      return { normal: new THREE.Vector3(-1, 0, 0), len: D, point: (u: number) => new THREE.Vector3(-W / 2, 0, -D / 2 + u * D) };
  }
}

const FACADE_THETA: Record<FacadeKey, number> = { N: 0, E: Math.PI / 2, S: Math.PI, W: -Math.PI / 2 };

function makeLabel(text: string): THREE.Sprite {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  const font = 'bold 30px Tajawal, Arial, sans-serif';
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 28;
  c.width = w; c.height = 46;
  ctx.font = font;
  ctx.fillStyle = 'rgba(12,10,8,0.82)';
  ctx.beginPath();
  (ctx as any).roundRect ? (ctx as any).roundRect(0, 0, w, 46, 10) : ctx.rect(0, 0, w, 46);
  ctx.fill();
  ctx.strokeStyle = '#C69214';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FDE68A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.fillText(text, w / 2, 24);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set(w * 0.011, 46 * 0.011, 1);
  sprite.renderOrder = 10;
  return sprite;
}

function disposeObject(obj: THREE.Object3D) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = (m as any).material;
    const free = (x: any) => {
      if (x?.map) x.map.dispose();
      x?.dispose?.();
    };
    if (Array.isArray(mat)) mat.forEach(free);
    else if (mat) free(mat);
  });
}

export const DamageTwinViewer: React.FC<DamageTwinViewerProps> = ({
  profile,
  damages,
  selectedKey,
  onSelectDamage,
  selectedFacade,
  onSelectFacade,
  layers,
  labels = {},
  photoDrape = null,
  thermalDrapes = [],
  pointCloud = null,
  showMassing = true,
  showZones,
  autoRotate,
  command,
  className = ''
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webgl, setWebgl] = useState(true);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const buildingRef = useRef<THREE.Group | null>(null);
  const wallMeshRef = useRef<THREE.Mesh | null>(null);
  const damageGroupRef = useRef<THREE.Group | null>(null);
  const overlayGroupRef = useRef<THREE.Group | null>(null);
  const drapeGroupRef = useRef<THREE.Group | null>(null);
  const cloudGroupRef = useRef<THREE.Group | null>(null);
  const texturesRef = useRef<THREE.Texture[]>([]);

  const orbitRef = useRef<Orbit>({ radius: 30, theta: 0.6, phi: 1.1, target: new THREE.Vector3(0, 3, 0) });
  const goalRef = useRef<Orbit>({ radius: 30, theta: 0.6, phi: 1.1, target: new THREE.Vector3(0, 3, 0) });
  const autoRotateRef = useRef(autoRotate);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragRef = useRef<{ moved: number; pan: boolean; pinchDist: number; mid: { x: number; y: number } | null }>({
    moved: 0,
    pan: false,
    pinchDist: 0,
    mid: null
  });
  const callbacksRef = useRef({ onSelectDamage, onSelectFacade });
  callbacksRef.current = { onSelectDamage, onSelectFacade };
  const profileRef = useRef(profile);
  profileRef.current = profile;

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  // Portrait (mobile) viewports have a narrow horizontal field of view, so start further away
  const aspectBoost = () => {
    const a = cameraRef.current?.aspect ?? 1.4;
    return a < 1.2 ? Math.min(2.2, 1.25 / a) : 1;
  };
  const homeOrbit = (p: MassingProfile): Orbit => ({
    radius: Math.max(p.width, p.depth, p.height) * 2.1 * aspectBoost(),
    theta: 0.65,
    phi: 1.12,
    target: new THREE.Vector3(0, p.height * 0.45, 0)
  });
  const minR = () => Math.max(profileRef.current.height * 0.35, 3);
  const maxR = () => Math.max(profileRef.current.width, profileRef.current.depth) * 6;

  // ───────── Scene bootstrap ─────────
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebgl(false);
      return;
    }
    const w = mount.clientWidth || 800;
    const h = mount.clientHeight || 500;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    // Diriyah daylight: clear sky fading to a warm dusty horizon (as in the At-Turaif photos)
    const sky = document.createElement('canvas');
    sky.width = 4; sky.height = 256;
    const sg = sky.getContext('2d')!;
    const grad = sg.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#6fa3d6'); grad.addColorStop(0.55, '#b9d3e8'); grad.addColorStop(1, '#eadfcd');
    sg.fillStyle = grad; sg.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(sky);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    scene.background = skyTex;
    scene.fog = new THREE.Fog(0xe6dccb, 70, 190);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 400);
    cameraRef.current = camera;

    scene.add(new THREE.HemisphereLight(0xc9ddf0, 0x8a6a4a, 0.95));
    const sun = new THREE.DirectionalLight(0xfff0dc, 2.3);
    sun.position.set(18, 26, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 90;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x9db8d6, 0.35);
    fill.position.set(-20, 12, -18);
    scene.add(fill);

    // Desert ground
    // gravel ground: material sampled from a real At-Turaif photo (public/textures/SOURCE.md)
    const gravelTex = new THREE.TextureLoader().load('/textures/turaif_gravel.jpg');
    gravelTex.colorSpace = THREE.SRGBColorSpace;
    gravelTex.wrapS = gravelTex.wrapT = THREE.MirroredRepeatWrapping;
    gravelTex.repeat.set(55, 55);
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(120, 64),
      new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const damageGroup = new THREE.Group();
    damageGroupRef.current = damageGroup;
    scene.add(damageGroup);
    const overlayGroup = new THREE.Group();
    overlayGroupRef.current = overlayGroup;
    scene.add(overlayGroup);
    const drapeGroup = new THREE.Group();
    drapeGroupRef.current = drapeGroup;
    scene.add(drapeGroup);
    const cloudGroup = new THREE.Group();
    cloudGroupRef.current = cloudGroup;
    scene.add(cloudGroup);

    let raf = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const o = orbitRef.current;
      const g = goalRef.current;
      if (autoRotateRef.current && pointersRef.current.size === 0) g.theta += dt * 0.15;
      const k = 1 - Math.pow(0.0015, dt); // smooth damping
      o.radius += (g.radius - o.radius) * k;
      o.theta += (g.theta - o.theta) * k;
      o.phi += (g.phi - o.phi) * k;
      o.target.lerp(g.target, k);
      camera.position.set(
        o.target.x + o.radius * Math.sin(o.phi) * Math.sin(o.theta),
        o.target.y + o.radius * Math.cos(o.phi),
        o.target.z + o.radius * Math.sin(o.phi) * Math.cos(o.theta)
      );
      camera.lookAt(o.target);
      const t = clock.elapsedTime;
      damageGroup.children.forEach((c) => {
        if (c.userData.pulse) {
          const s = 1 + Math.sin(t * 4) * 0.12;
          c.scale.setScalar(s * (c.userData.baseScale || 1));
        }
      });
      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      const cw = mount.clientWidth;
      const ch = mount.clientHeight;
      if (!cw || !ch) return;
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
    });
    ro.observe(mount);

    // Native wheel listener (React's is passive, so preventDefault would be ignored)
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const g = goalRef.current;
      g.radius = Math.max(minR(), Math.min(maxR(), g.radius * (1 + Math.sign(e.deltaY) * 0.12)));
    };
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener('wheel', onWheel);
      [buildingRef.current, damageGroup, overlayGroup, drapeGroup, cloudGroup].forEach((g) => g && disposeObject(g));
      ground.geometry.dispose();
      (ground.material as THREE.Material).dispose();
      gravelTex.dispose();
      skyTex.dispose();
      texturesRef.current.forEach((t) => t.dispose());
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      rendererRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ───────── Building massing (rebuilt when the building changes) ─────────
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (buildingRef.current) {
      scene.remove(buildingRef.current);
      disposeObject(buildingRef.current);
    }
    texturesRef.current.forEach((t) => t.dispose());
    texturesRef.current = [];

    const { width: W, depth: D, height: H, stories } = profile;
    const group = new THREE.Group();

    // Earthen plaster sampled from a real At-Turaif wall photo (public/textures/SOURCE.md);
    // falls back to the procedural texture if the file cannot be loaded.
    const mudClones: THREE.Texture[] = [];
    const mudMats: THREE.MeshStandardMaterial[] = [];
    const mudBase = new THREE.TextureLoader().load(
      '/textures/turaif_mud_wall.jpg',
      () => mudClones.forEach((t) => (t.needsUpdate = true)),
      undefined,
      () => {
        const proc = createMudBrickTexture();
        texturesRef.current.push(proc);
        mudMats.forEach((m) => { m.map = proc; m.needsUpdate = true; });
      }
    );
    mudBase.colorSpace = THREE.SRGBColorSpace;
    const bump = createMudBumpTexture();
    const stoneTex = createStoneFoundationTexture();
    const woodTex = createWoodTexture();
    const mudFor = (len: number, hgt: number, tint = 0xffffff) => {
      const t = mudBase.clone();
      t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
      t.repeat.set(len / 2.6, hgt / 2.6);
      mudClones.push(t);
      texturesRef.current.push(t);
      const m = new THREE.MeshStandardMaterial({ map: t, color: tint, bumpMap: bump, bumpScale: 0.025, roughness: 0.97 });
      mudMats.push(m);
      return m;
    };
    texturesRef.current.push(mudBase, bump, stoneTex, woodTex);
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.9 });
    const gypsumMat = new THREE.MeshStandardMaterial({ color: 0xeee3cf, roughness: 0.85 });

    // Main earthen mass — material order: +x(E), -x(W), +y, -y, +z(N), -z(S)
    const matNS = mudFor(W, H);
    const matEW = mudFor(D, H);
    const roofMat = mudFor(W, D, 0xe9dccb);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [matEW, matEW, roofMat, roofMat, matNS, matNS]);
    wall.position.y = H / 2;
    wall.castShadow = true;
    wall.receiveShadow = true;
    wall.userData.isWall = true;
    group.add(wall);
    wallMeshRef.current = wall;

    // Limestone rubble base course
    stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping;
    stoneTex.repeat.set(W / 3, 0.4);
    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.24, 0.8, D + 0.24), stoneMat);
    plinth.position.y = 0.4;
    plinth.castShadow = plinth.receiveShadow = true;
    group.add(plinth);

    // Story bands (horizontal mud ribs)
    const bandMat = mudFor(W, 0.4, 0xd9c6ad);
    for (let s = 1; s < stories; s++) {
      const y = (H / stories) * s;
      const band = new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, 0.18, D + 0.16), bandMat);
      band.position.y = y;
      group.add(band);
    }

    // Parapet crenellations (shurfat): stepped pyramids along the roof edge
    // stepped triangular shurfat, the characteristic Najdi parapet profile
    const crenGeo = mergeGeometries([
      new THREE.BoxGeometry(0.72, 0.18, 0.32).translate(0, -0.16, 0),
      new THREE.BoxGeometry(0.48, 0.18, 0.32).translate(0, 0.02, 0),
      new THREE.BoxGeometry(0.24, 0.2, 0.32).translate(0, 0.21, 0)
    ])!;
    const crenMat = mudFor(1, 1, 0xf1e6d6);
    const crenPositions: THREE.Vector3[] = [];
    const step = 0.9;
    for (let x = -W / 2 + 0.45; x <= W / 2 - 0.3; x += step) {
      crenPositions.push(new THREE.Vector3(x, H + 0.25, D / 2 - 0.2), new THREE.Vector3(x, H + 0.25, -D / 2 + 0.2));
    }
    for (let z = -D / 2 + 0.45 + step; z <= D / 2 - 0.3 - step; z += step) {
      crenPositions.push(new THREE.Vector3(W / 2 - 0.2, H + 0.25, z), new THREE.Vector3(-W / 2 + 0.2, H + 0.25, z));
    }
    const cren = new THREE.InstancedMesh(crenGeo, crenMat, crenPositions.length);
    const m4 = new THREE.Matrix4();
    const qNS = new THREE.Quaternion();
    const qEW = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
    crenPositions.forEach((p, i) =>
      cren.setMatrixAt(i, m4.compose(p, Math.abs(Math.abs(p.z) - (D / 2 - 0.2)) < 1e-3 ? qNS : qEW, new THREE.Vector3(1, 1, 1))));
    cren.castShadow = true;
    group.add(cren);

    // Openings: small windows + triangular vents per story on every façade
    const openingMat = new THREE.MeshStandardMaterial({ color: 0x1d130b, roughness: 1 });
    const triGeo = new THREE.CircleGeometry(0.22, 3);
    (['N', 'E', 'S', 'W'] as FacadeKey[]).forEach((f) => {
      const fr = facadeFrame(f, W, D);
      const count = Math.max(1, Math.floor(fr.len / 3.2));
      for (let s = 0; s < stories; s++) {
        const y0 = (H / stories) * s;
        const yWin = y0 + (H / stories) * 0.55;
        for (let i = 0; i < count; i++) {
          const u = (i + 0.5) / count;
          if (f === 'N' && s === 0 && Math.abs(u - 0.5) < 0.12) continue; // door slot
          const p = fr.point(u).addScaledVector(fr.normal, 0.02);
          const win = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.7), openingMat);
          win.position.set(p.x, yWin, p.z);
          win.lookAt(win.position.clone().add(fr.normal));
          group.add(win);
          if (s === stories - 1) {
            const tri = new THREE.Mesh(triGeo, openingMat);
            tri.position.set(p.x, y0 + (H / stories) * 0.88, p.z);
            tri.lookAt(tri.position.clone().add(fr.normal));
            tri.rotateZ(Math.PI / 2);
            group.add(tri);
          }
        }
      }
    });

    // Protruding timber joist ends (athel / palm trunks) below each floor and the roof
    const joistGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.42, 7).rotateX(Math.PI / 2);
    const joistSpots: { p: THREE.Vector3; n: THREE.Vector3 }[] = [];
    (['N', 'E', 'S', 'W'] as FacadeKey[]).forEach((f) => {
      const fr = facadeFrame(f, W, D);
      const nJ = Math.floor(fr.len / 0.7);
      for (let st = 1; st <= stories; st++) {
        const y = (H / stories) * st - 0.32;
        for (let i = 1; i < nJ; i++) joistSpots.push({ p: fr.point(i / nJ).setY(y).addScaledVector(fr.normal, 0.17), n: fr.normal });
      }
    });
    const joists = new THREE.InstancedMesh(joistGeo, timberMat, joistSpots.length);
    joistSpots.forEach(({ p, n }, i) =>
      joists.setMatrixAt(i, m4.compose(p, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), new THREE.Vector3(1, 1, 1))));
    group.add(joists);

    // Water spouts (marazim) at roof level
    (['N', 'E', 'S', 'W'] as FacadeKey[]).forEach((f) => {
      const fr = facadeFrame(f, W, D);
      [0.22, 0.78].forEach((u) => {
        const spout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.7), timberMat);
        spout.position.copy(fr.point(u).setY(H - 0.12).addScaledVector(fr.normal, 0.3));
        spout.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), fr.normal);
        group.add(spout);
      });
    });

    // Tapered mud buttresses at the front corners
    [[W / 2, D / 2], [-W / 2, D / 2]].forEach(([x, z]) => {
      const bH = H * 0.82;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.7, bH, 4), mudFor(1.4, bH));
      b.rotation.y = Math.PI / 4;
      b.position.set(x + Math.sign(x) * 0.12, bH / 2, z + 0.12);
      group.add(b);
    });

    // Gypsum (juss) frame and triangular frieze around the main door
    const frameParts = [
      { g: new THREE.BoxGeometry(0.16, 2.7, 0.06), x: -0.86, y: 1.35 },
      { g: new THREE.BoxGeometry(0.16, 2.7, 0.06), x: 0.86, y: 1.35 },
      { g: new THREE.BoxGeometry(1.88, 0.16, 0.06), x: 0, y: 2.62 }
    ];
    frameParts.forEach(({ g, x, y }) => {
      const m = new THREE.Mesh(g, gypsumMat);
      m.position.set(x, y, D / 2 + 0.05);
      group.add(m);
    });
    for (let i = -3; i <= 3; i++) {
      const tri = new THREE.Mesh(new THREE.CircleGeometry(0.13, 3), gypsumMat);
      tri.position.set(i * 0.26, 2.92, D / 2 + 0.03);
      tri.rotation.z = Math.PI / 2;
      group.add(tri);
    }

    // Timber door on the front (north) façade
    const doorMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 });
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 0.12), doorMat);
    door.position.set(0, 1.2, D / 2 + 0.04);
    group.add(door);

    // Corner watchtower (palaces) — tapered drum at the SW (rear) corner
    if (profile.hasCornerTower) {
      const tH = H + 2.6;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, tH, 28), mudFor(8, tH));
      tower.position.set(-W / 2 - 0.55, tH / 2, -D / 2 - 0.55); // back corner: keeps the front façade unobstructed
      tower.castShadow = tower.receiveShadow = true;
      group.add(tower);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const c = new THREE.Mesh(crenGeo, crenMat);
        c.position.set(tower.position.x + Math.cos(a) * 1.0, tH + 0.25, tower.position.z + Math.sin(a) * 1.0);
        c.rotation.y = Math.PI / 4;
        group.add(c);
      }
    }

    // Minaret (mosques) — tapered square shaft at the NW corner
    if (profile.hasMinaret) {
      const mH = H + 7;
      const minaret = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.5, mH, 4), mudFor(6, mH));
      minaret.rotation.y = Math.PI / 4;
      minaret.position.set(-W / 2 - 0.7, mH / 2, D / 2 + 0.7);
      minaret.castShadow = true;
      group.add(minaret);
    }

    group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    group.visible = showMassing;
    scene.add(group);
    buildingRef.current = group;

    const home = homeOrbit(profile);
    goalRef.current = { ...home, target: home.target.clone() };
    orbitRef.current = { ...home, radius: home.radius * 1.6, phi: 0.75, target: home.target.clone() }; // intro glide
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.kind, profile.width, profile.depth, profile.height, profile.stories, profile.hasCornerTower, profile.hasMinaret]);

  // ───────── Façade highlight + 3×3 zone grid ─────────
  useEffect(() => {
    const g = overlayGroupRef.current;
    if (!g) return;
    while (g.children.length) {
      const c = g.children[0];
      g.remove(c);
      disposeObject(c);
    }
    const { width: W, depth: D, height: H } = profile;
    const facades: FacadeKey[] = selectedFacade ? [selectedFacade] : showZones ? ['N', 'E', 'S', 'W'] : [];
    facades.forEach((f) => {
      const fr = facadeFrame(f, W, D);
      const off = fr.normal.clone().multiplyScalar(0.015);
      const pts: THREE.Vector3[] = [];
      const P = (u: number, v: number) => fr.point(u).setY(v * H).add(off);
      for (let i = 0; i <= 3; i++) {
        pts.push(P(i / 3, 0), P(i / 3, 1));
        pts.push(P(0, i / 3), P(1, i / 3));
      }
      const lines = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0xc69214, transparent: true, opacity: selectedFacade ? 0.95 : 0.45 })
      );
      g.add(lines);
      if (selectedFacade === f) {
        const tint = new THREE.Mesh(
          new THREE.PlaneGeometry(fr.len, H),
          new THREE.MeshBasicMaterial({ color: 0xc69214, transparent: true, opacity: 0.08, depthWrite: false })
        );
        const c = fr.point(0.5).setY(H / 2).add(off);
        tint.position.copy(c);
        tint.lookAt(c.clone().add(fr.normal));
        g.add(tint);
      }
    });
  }, [selectedFacade, showZones, profile]);

  // ───────── Damage patches, severity rings, measurement labels ─────────
  useEffect(() => {
    const g = damageGroupRef.current;
    if (!g) return;
    while (g.children.length) {
      const c = g.children[0];
      g.remove(c);
      disposeObject(c);
    }
    const { width: W, depth: D, height: H } = profile;
    if (!layers.damage && !layers.severity && !layers.temporal) return;

    damages.forEach(({ placed, status }) => {
      const fr = facadeFrame(placed.facade, W, D);
      const isSel = placed.key === selectedKey;
      const ghost = status === 'not_observed';
      const sevColor = new THREE.Color(getSeverityColor(placed.detection.preliminary_severity).hex);
      const baseColor = layers.damage ? new THREE.Color(placed.color) : sevColor;
      const ringColor = status ? new THREE.Color(CHANGE_LABELS[status].color) : baseColor;

      const pw = Math.max(0.35, placed.w * fr.len);
      const ph = Math.max(0.35, placed.h * H);
      const center = fr.point(placed.u).setY(placed.v * H).addScaledVector(fr.normal, 0.04 + (isSel ? 0.01 : 0));

      if (!ghost && (layers.damage || layers.severity)) {
        const patch = new THREE.Mesh(
          new THREE.PlaneGeometry(pw, ph),
          new THREE.MeshBasicMaterial({ color: baseColor, transparent: true, opacity: isSel ? 0.7 : photoDrape ? 0.38 : 0.5, depthWrite: false, side: THREE.DoubleSide })
        );
        patch.position.copy(center);
        patch.lookAt(center.clone().add(fr.normal));
        patch.userData.damageKey = placed.key;
        g.add(patch);
      }

      const hw = pw / 2;
      const hh = ph / 2;
      const outlinePts = [
        new THREE.Vector3(-hw, -hh, 0), new THREE.Vector3(hw, -hh, 0), new THREE.Vector3(hw, hh, 0),
        new THREE.Vector3(-hw, hh, 0), new THREE.Vector3(-hw, -hh, 0)
      ];
      const outlineMat = ghost
        ? new THREE.LineDashedMaterial({ color: ringColor, dashSize: 0.18, gapSize: 0.1 })
        : new THREE.LineBasicMaterial({ color: isSel ? 0xffffff : layers.temporal && status ? ringColor : baseColor });
      const outline = new THREE.Line(new THREE.BufferGeometry().setFromPoints(outlinePts), outlineMat);
      if (ghost) outline.computeLineDistances();
      outline.position.copy(center).addScaledVector(fr.normal, 0.005);
      outline.lookAt(outline.position.clone().add(fr.normal));
      g.add(outline);

      const pinPos = center.clone().addScaledVector(fr.normal, 0.55);
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([center, pinPos]), new THREE.LineBasicMaterial({ color: ringColor })));
      const r = isSel ? 0.24 : 0.17;
      const pin = new THREE.Mesh(
        new THREE.SphereGeometry(r, 20, 16),
        new THREE.MeshStandardMaterial({
          color: ghost ? 0x15110d : baseColor,
          emissive: ringColor,
          emissiveIntensity: isSel ? 0.9 : 0.45,
          roughness: 0.35,
          transparent: ghost,
          opacity: ghost ? 0.7 : 1
        })
      );
      pin.position.copy(pinPos);
      pin.userData = { damageKey: placed.key, pulse: isSel || status === 'new', baseScale: 1 };
      g.add(pin);
      const addRing = (radius: number, color: THREE.Color | number, tube = 0.035) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 32), new THREE.MeshBasicMaterial({ color }));
        ring.position.copy(pinPos);
        ring.lookAt(pinPos.clone().add(fr.normal));
        g.add(ring);
      };
      if (layers.severity && !ghost) addRing(r * 1.35, sevColor, 0.05);
      if ((layers.temporal && status) || isSel) addRing(r * 1.85, isSel ? 0xffffff : ringColor);

      const text = labels[placed.key];
      if (layers.measurements && text && !ghost) {
        const sprite = makeLabel(text);
        sprite.position.copy(pinPos).add(new THREE.Vector3(0, 0.55, 0));
        g.add(sprite);
      }
    });
  }, [damages, selectedKey, layers, labels, profile, photoDrape]);

  // ───────── Original photo & thermal images projected on their façades ─────────
  useEffect(() => {
    const g = drapeGroupRef.current;
    if (!g) return;
    while (g.children.length) {
      const c = g.children[0];
      g.remove(c);
      disposeObject(c);
    }
    const { width: W, depth: D, height: H } = profile;
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    const drape = (f: FacadeKey, url: string, offset: number, opacity: number, after?: () => void) => {
      loader.load(url, (tex) => {
        if (cancelled) { tex.dispose(); return; }
        tex.colorSpace = THREE.SRGBColorSpace;
        const fr = facadeFrame(f, W, D);
        // same 5 % margin as placeInspectionDamages(), so detection boxes line up with the photo
        const plane = new THREE.Mesh(
          new THREE.PlaneGeometry(fr.len * 0.9, H * 0.9),
          new THREE.MeshBasicMaterial({ map: tex, transparent: opacity < 1, opacity, toneMapped: false, depthWrite: false })
        );
        const c = fr.point(0.5).setY(H / 2).addScaledVector(fr.normal, offset);
        plane.position.copy(c);
        plane.lookAt(c.clone().add(fr.normal));
        g.add(plane);
        after?.();
      });
    };
    if (photoDrape) drape(photoDrape.facade, photoDrape.url, 0.02, 1);
    if (layers.thermal) {
      thermalDrapes.forEach((t) => {
        drape(t.facade, t.url, 0.03, 0.62, () => {
          const fr = facadeFrame(t.facade, W, D);
          t.anomalies.forEach((a) => {
            const m = 0.05, span = 0.9;
            const u = m + (a.bbox[0] + a.bbox[2] / 2) * span;
            const v = 1 - (m + (a.bbox[1] + a.bbox[3] / 2) * span);
            const hw = (a.bbox[2] * span * fr.len) / 2, hh = (a.bbox[3] * span * H) / 2;
            const pts = [new THREE.Vector3(-hw, -hh, 0), new THREE.Vector3(hw, -hh, 0), new THREE.Vector3(hw, hh, 0), new THREE.Vector3(-hw, hh, 0), new THREE.Vector3(-hw, -hh, 0)];
            const line = new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(pts),
              new THREE.LineDashedMaterial({ color: a.kind === 'cold' ? 0x22d3ee : 0xf97316, dashSize: 0.2, gapSize: 0.08 })
            );
            line.computeLineDistances();
            const c = fr.point(u).setY(v * H).addScaledVector(fr.normal, 0.036);
            line.position.copy(c);
            line.lookAt(c.clone().add(fr.normal));
            g.add(line);
          });
        });
      });
    }
    return () => {
      cancelled = true;
    };
  }, [photoDrape?.url, photoDrape?.facade, thermalDrapes, layers.thermal, profile]);

  // ───────── LiDAR point cloud (real imported scan) ─────────
  useEffect(() => {
    const g = cloudGroupRef.current;
    if (buildingRef.current) buildingRef.current.visible = showMassing;
    if (!g) return;
    while (g.children.length) {
      const c = g.children[0];
      g.remove(c);
      disposeObject(c);
    }
    if (!pointCloud) return;
    const { points, min, max } = pointCloud;
    const cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2, hgt = max[1] - min[1] || 1;
    const pos = new Float32Array(points.length);
    const col = new Float32Array(points.length);
    const c = new THREE.Color();
    for (let i = 0; i < points.length; i += 3) {
      pos[i] = points[i] - cx; pos[i + 1] = points[i + 1] - min[1]; pos[i + 2] = points[i + 2] - cz;
      c.setHSL(0.08 + 0.5 * ((points[i + 1] - min[1]) / hgt), 0.7, 0.55);
      col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.04, vertexColors: true, sizeAttenuation: true })));
  }, [pointCloud, showMassing]);

  // ───────── Focus the selected damage ─────────
  useEffect(() => {
    if (!selectedKey) return;
    const d = damages.find((x) => x.placed.key === selectedKey);
    if (!d) return;
    const { width: W, depth: D, height: H } = profile;
    const fr = facadeFrame(d.placed.facade, W, D);
    const p = fr.point(d.placed.u).setY(d.placed.v * H);
    const g = goalRef.current;
    g.target.copy(p.addScaledVector(fr.normal, 0.3));
    g.theta = FACADE_THETA[d.placed.facade] + (d.placed.u - 0.5) * 0.35 * (d.placed.facade === 'S' || d.placed.facade === 'E' ? -1 : 1);
    g.phi = 1.35;
    g.radius = Math.max(minR(), Math.min(H * 1.4, 12));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey]);

  // ───────── External camera commands ─────────
  useEffect(() => {
    if (!command) return;
    const g = goalRef.current;
    const home = homeOrbit(profile);
    if (command.type === 'reset') {
      goalRef.current = { ...home, target: home.target.clone() };
    } else if (command.type === 'zoom') {
      g.radius = Math.max(minR(), Math.min(maxR(), g.radius * (command.dir > 0 ? 0.78 : 1.28)));
    } else if (command.view === 'iso') {
      goalRef.current = { ...home, target: home.target.clone() };
    } else if (command.view === 'top') {
      goalRef.current = { ...home, phi: 0.08, radius: home.radius * 1.05, target: new THREE.Vector3(0, 0, 0) };
    } else {
      const f = command.view;
      const len = f === 'N' || f === 'S' ? profile.width : profile.depth;
      goalRef.current = {
        radius: Math.max(len, profile.height) * 1.55 * aspectBoost(),
        theta: FACADE_THETA[f],
        phi: 1.4,
        target: new THREE.Vector3(0, profile.height * 0.5, 0)
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command?.n]);

  // ───────── Pointer interaction ─────────
  const pick = (clientX: number, clientY: number) => {
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    if (!renderer || !camera) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    const dmg = damageGroupRef.current;
    if (dmg) {
      const hits = ray.intersectObjects(dmg.children, false).filter((h) => h.object.userData.damageKey);
      if (hits.length) {
        callbacksRef.current.onSelectDamage(hits[0].object.userData.damageKey);
        return;
      }
    }
    const building = buildingRef.current;
    if (building) {
      const hits = ray.intersectObjects(building.children, true);
      const first = hits[0];
      if (first && first.object.userData.isWall && first.face) {
        const n = first.face.normal;
        const f: FacadeKey | null =
          Math.abs(n.z) > 0.5 ? (n.z > 0 ? 'N' : 'S') : Math.abs(n.x) > 0.5 ? (n.x > 0 ? 'E' : 'W') : null;
        callbacksRef.current.onSelectFacade(f);
        return;
      }
    }
    callbacksRef.current.onSelectDamage(null);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    try {
      (e.target as Element).setPointerCapture?.(e.pointerId);
    } catch {
      /* pointer already released — capture is optional */
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragRef.current.moved = 0;
    dragRef.current.pan = e.button === 2 || e.shiftKey;
    if (pointersRef.current.size === 2) {
      const [a, b] = Array.from(pointersRef.current.values());
      dragRef.current.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      dragRef.current.mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }
  };

  const panBy = (dx: number, dy: number) => {
    const camera = cameraRef.current;
    if (!camera) return;
    const g = goalRef.current;
    const speed = g.radius * 0.0016;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
    g.target.addScaledVector(right, -dx * speed).addScaledVector(up, dy * speed);
    g.target.y = Math.max(0, Math.min(profileRef.current.height * 1.5, g.target.y));
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragRef.current.moved += Math.abs(dx) + Math.abs(dy);
    const g = goalRef.current;

    if (pointersRef.current.size >= 2) {
      const [a, b] = Array.from(pointersRef.current.values());
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (dragRef.current.pinchDist > 0) {
        g.radius = Math.max(minR(), Math.min(maxR(), g.radius * (dragRef.current.pinchDist / dist)));
      }
      if (dragRef.current.mid) panBy(mid.x - dragRef.current.mid.x, mid.y - dragRef.current.mid.y);
      dragRef.current.pinchDist = dist;
      dragRef.current.mid = mid;
      return;
    }
    if (dragRef.current.pan) {
      panBy(dx, dy);
    } else {
      g.theta -= dx * 0.008;
      g.phi = Math.max(0.08, Math.min(1.52, g.phi - dy * 0.006));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const wasSingle = pointersRef.current.size === 1;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      dragRef.current.pinchDist = 0;
      dragRef.current.mid = null;
    }
    if (wasSingle && dragRef.current.moved < 6 && e.button !== 2) pick(e.clientX, e.clientY);
  };

  if (!webgl) {
    return (
      <div className={`flex items-center justify-center bg-stone-900 text-stone-300 text-xs p-6 text-center ${className}`}>
        المتصفح لا يدعم WebGL؛ يمكنك متابعة الأضرار من القائمة الجانبية. · WebGL is unavailable — use the damage list.
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative overflow-hidden cursor-grab active:cursor-grabbing select-none ${className}`}
      style={{ touchAction: 'none' }}
      role="application"
      aria-label="Digital twin 3D viewer"
    />
  );
};

export default DamageTwinViewer;
