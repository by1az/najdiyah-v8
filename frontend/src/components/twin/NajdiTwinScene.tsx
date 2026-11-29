'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import {
  buildNajdiBuilding3D,
  NAJDI_COMPONENTS_META,
  BuildingComponentMeta
} from './NajdiBuildingGeometry';
import {
  createMudBrickTexture,
  createMudBumpTexture,
  createStoneFoundationTexture,
  createWoodTexture,
  createRestoredPlasterTexture,
  createHeatmapTexture
} from './ProceduralNajdiTextures';
import { DamageDetection } from '../../types';
import { getSeverityColor } from '../Unified2DDamageMap';

export type TwinVisualizationMode = 'heritage' | 'damage' | 'heatmap' | 'restoration';

export interface CameraPresetView {
  labelAr: string;
  labelEn: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: Record<string, CameraPresetView> = {
  isometric: {
    labelAr: 'منظور عام',
    labelEn: 'Isometric Hero',
    position: [4.8, 3.6, 6.2],
    target: [0, 2.4, 0]
  },
  north: {
    labelAr: 'الواجهة الشمالية (البوابة)',
    labelEn: 'North Facade',
    position: [0, 2.5, 6.5],
    target: [0, 2.5, 0]
  },
  tower: {
    labelAr: 'برج المراقبة الزاوي',
    labelEn: 'Corner Watchtower',
    position: [4.8, 3.8, 4.4],
    target: [2.4, 3.2, 1.9]
  },
  west: {
    labelAr: 'الجدار الغربي والدعامة',
    labelEn: 'West Buttress Wall',
    position: [-6.2, 2.6, 0.5],
    target: [-2.0, 2.4, 0]
  },
  south: {
    labelAr: 'الواجهة الجنوبية الخلفية',
    labelEn: 'South Facade',
    position: [0, 2.6, -6.5],
    target: [0, 2.5, 0]
  },
  top: {
    labelAr: 'المسقط الأفقي العلوي',
    labelEn: 'Top Plan View',
    position: [0, 9.5, 0.1],
    target: [0, 0, 0]
  }
};

export interface NajdiTwinSceneProps {
  mode: TwinVisualizationMode;
  detections: DamageDetection[];
  selectedDetectionId?: string | number | null;
  onSelectDetection?: (det: DamageDetection | null) => void;
  selectedComponentId?: string | null;
  onSelectComponent?: (meta: BuildingComponentMeta | null) => void;
  explodedFactor: number; // 0.0 to 1.0
  isIsolated: boolean;
  sectionCutaway: boolean;
  restorationProgress: number; // 0.0 (weathered) to 1.0 (restored)
  timeOfDay: 'morning' | 'noon' | 'sunset' | 'night';
  autoRotate: boolean;
  activeCameraPreset?: string;
  onCameraReady?: () => void;
  className?: string;
}

export const NajdiTwinScene: React.FC<NajdiTwinSceneProps> = ({
  mode,
  detections = [],
  selectedDetectionId,
  onSelectDetection,
  selectedComponentId,
  onSelectComponent,
  explodedFactor = 0,
  isIsolated = false,
  sectionCutaway = false,
  restorationProgress = 1.0,
  timeOfDay = 'sunset',
  autoRotate = false,
  activeCameraPreset,
  className = ''
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webGLSupported, setWebGLSupported] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Three.js References
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rootGroupRef = useRef<THREE.Group | null>(null);
  const componentMeshesRef = useRef<Map<string, THREE.Mesh | THREE.Group>>(new Map());
  const damageMarkersGroupRef = useRef<THREE.Group | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const clipPlaneRef = useRef<THREE.Plane | null>(null);

  // Material Collections
  const materialsRef = useRef<{
    heritageMud: THREE.MeshStandardMaterial;
    stone: THREE.MeshStandardMaterial;
    wood: THREE.MeshStandardMaterial;
    crenel: THREE.MeshStandardMaterial;
    door: THREE.MeshStandardMaterial;
    interior: THREE.MeshStandardMaterial;
    restoredMud: THREE.MeshStandardMaterial;
    heatmapMud: THREE.MeshStandardMaterial;
    ghostMaterial: THREE.MeshStandardMaterial;
  } | null>(null);

  // Interactive Orbit State
  const isDraggingRef = useRef<boolean>(false);
  const isPanningRef = useRef<boolean>(false);
  const mousePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const cameraSphericalRef = useRef<{ radius: number; theta: number; phi: number }>({
    radius: 8.5,
    theta: Math.PI / 4,
    phi: Math.PI / 3
  });
  const cameraTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 2.4, 0));
  const introAnimationRef = useRef<{ active: boolean; progress: number }>({ active: true, progress: 0 });
  const animationFrameId = useRef<number | null>(null);

  // Check WebGL support
  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) setWebGLSupported(false);
    } catch {
      setWebGLSupported(false);
    }
  }, []);

  // Update Camera from spherical coordinates
  const updateCameraPosition = useCallback(() => {
    if (!cameraRef.current) return;
    const { radius, theta, phi } = cameraSphericalRef.current;
    const target = cameraTargetRef.current;

    cameraRef.current.position.x = target.x + radius * Math.sin(phi) * Math.sin(theta);
    cameraRef.current.position.y = target.y + radius * Math.cos(phi);
    cameraRef.current.position.z = target.z + radius * Math.sin(phi) * Math.cos(theta);
    cameraRef.current.lookAt(target);
  }, []);

  // Initialize Scene
  useEffect(() => {
    if (!webGLSupported || !mountRef.current) return;

    const width = mountRef.current.clientWidth || 800;
    const height = mountRef.current.clientHeight || 560;

    // 1. Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x0a0c0e); // Deep museum charcoal
    scene.fog = new THREE.FogExp2(0x0a0c0e, 0.025);

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    cameraRef.current = camera;
    updateCameraPosition();

    // 3. Renderer with Soft Shadows & Clipping Planes
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    rendererRef.current = renderer;

    mountRef.current.innerHTML = '';
    mountRef.current.appendChild(renderer.domElement);

    // 4. Lighting Setup (Cinematic Diriyah Sun & Warm Ambient)
    const ambient = new THREE.AmbientLight(0xffecd6, 0.55);
    ambientLightRef.current = ambient;
    scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xffeedd, 1.4);
    sun.position.set(8, 12, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 30;
    sun.shadow.camera.left = -6;
    sun.shadow.camera.right = 6;
    sun.shadow.camera.top = 8;
    sun.shadow.camera.bottom = -2;
    sun.shadow.bias = -0.0004;
    sunLightRef.current = sun;
    scene.add(sun);

    // Subtle desert floor bounce light
    const bounceLight = new THREE.DirectionalLight(0xc28f58, 0.35);
    bounceLight.position.set(-5, -2, -4);
    scene.add(bounceLight);

    // Soft rim spotlight for museum contouring
    const rimLight = new THREE.DirectionalLight(0x7fb3d5, 0.4);
    rimLight.position.set(-6, 6, -8);
    scene.add(rimLight);

    // 5. Section Cutaway Plane
    const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.2);
    clipPlaneRef.current = clipPlane;

    // 6. Materials
    const mudTexture = createMudBrickTexture();
    const mudBump = createMudBumpTexture();
    const stoneTexture = createStoneFoundationTexture();
    const woodTexture = createWoodTexture();
    const restoredTexture = createRestoredPlasterTexture();
    const heatmapTexture = createHeatmapTexture();

    const heritageMud = new THREE.MeshStandardMaterial({
      map: mudTexture,
      bumpMap: mudBump,
      bumpScale: 0.035,
      roughness: 0.94,
      metalness: 0.02
    });

    const stone = new THREE.MeshStandardMaterial({
      map: stoneTexture,
      roughness: 0.92,
      metalness: 0.05
    });

    const wood = new THREE.MeshStandardMaterial({
      map: woodTexture,
      roughness: 0.85,
      metalness: 0.05
    });

    const crenel = new THREE.MeshStandardMaterial({
      map: mudTexture,
      bumpMap: mudBump,
      bumpScale: 0.03,
      roughness: 0.92
    });

    const door = new THREE.MeshStandardMaterial({
      map: woodTexture,
      roughness: 0.75,
      metalness: 0.15
    });

    const interior = new THREE.MeshStandardMaterial({
      color: 0x6e462a,
      roughness: 0.96
    });

    const restoredMud = new THREE.MeshStandardMaterial({
      map: restoredTexture,
      roughness: 0.82,
      metalness: 0.02
    });

    const heatmapMud = new THREE.MeshStandardMaterial({
      map: heatmapTexture,
      roughness: 0.5,
      metalness: 0.1,
      emissive: new THREE.Color(0x221105),
      emissiveIntensity: 0.25
    });

    const ghostMaterial = new THREE.MeshStandardMaterial({
      color: 0x3d352c,
      roughness: 0.9,
      transparent: true,
      opacity: 0.12,
      wireframe: true
    });

    materialsRef.current = {
      heritageMud,
      stone,
      wood,
      crenel,
      door,
      interior,
      restoredMud,
      heatmapMud,
      ghostMaterial
    };

    // 7. Build Najdi 3D Heritage Building
    const { rootGroup, componentMeshes } = buildNajdiBuilding3D({
      mud: heritageMud,
      stone,
      wood,
      crenel,
      door,
      interior
    });

    rootGroupRef.current = rootGroup;
    componentMeshesRef.current = componentMeshes;
    scene.add(rootGroup);

    // Museum Base Pedestal / Desert Plinth
    const pedestalGeo = new THREE.CylinderGeometry(6.5, 7.2, 0.4, 48);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x14181c,
      roughness: 0.9,
      metalness: 0.15
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.set(0, -0.2, 0);
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    // Subtle ground grid ring
    const gridHelper = new THREE.PolarGridHelper(7.0, 16, 8, 48, 0x47392b, 0x241d16);
    gridHelper.position.set(0, 0.01, 0);
    scene.add(gridHelper);

    // 8. Damage Markers Group
    const damageGroup = new THREE.Group();
    damageMarkersGroupRef.current = damageGroup;
    scene.add(damageGroup);

    setIsLoading(false);

    // 9. Animation Loop with Cinematic Opening
    let lastTime = performance.now();
    const animate = (time: number) => {
      animationFrameId.current = requestAnimationFrame(animate);
      const delta = (time - lastTime) / 1000;
      lastTime = time;

      // Cinematic Opening Camera Glide
      if (introAnimationRef.current.active) {
        introAnimationRef.current.progress += delta * 0.45;
        const p = Math.min(1.0, introAnimationRef.current.progress);
        const easeP = 1 - Math.pow(1 - p, 3); // Cubic ease out

        // Interpolate from elevated cinematic perspective down to hero view
        cameraSphericalRef.current.radius = 12.0 - 3.5 * easeP;
        cameraSphericalRef.current.theta = 0.1 + 0.7 * easeP;
        cameraSphericalRef.current.phi = 0.7 + 0.35 * easeP;
        updateCameraPosition();

        if (p >= 1.0) {
          introAnimationRef.current.active = false;
        }
      } else if (autoRotate && !isDraggingRef.current) {
        cameraSphericalRef.current.theta += delta * 0.18;
        updateCameraPosition();
      }

      // Animate pulsing 3D damage pins
      if (damageMarkersGroupRef.current) {
        const pulse = 1.0 + Math.sin(time * 0.004) * 0.12;
        damageMarkersGroupRef.current.children.forEach((child) => {
          if (child.userData?.isPulsePin) {
            child.scale.set(pulse, pulse, pulse);
          }
        });
      }

      renderer.render(scene, camera);
    };

    animationFrameId.current = requestAnimationFrame(animate);

    // Resize Handler
    const handleResize = () => {
      if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
      renderer.dispose();
      mudTexture.dispose();
      mudBump.dispose();
      stoneTexture.dispose();
      woodTexture.dispose();
      restoredTexture.dispose();
      heatmapTexture.dispose();
    };
  }, [webGLSupported, updateCameraPosition]);

  // Update Materials when Visualization Mode changes
  useEffect(() => {
    if (!materialsRef.current || !componentMeshesRef.current) return;
    const mats = materialsRef.current;

    // Determine target mud material based on mode
    let targetMudMat = mats.heritageMud;
    if (mode === 'heatmap') {
      targetMudMat = mats.heatmapMud;
    } else if (mode === 'restoration') {
      targetMudMat = mats.restoredMud;
    }

    componentMeshesRef.current.forEach((comp, compId) => {
      const isCompSelected = selectedComponentId === compId;
      const shouldGhost = isIsolated && selectedComponentId && !isCompSelected;

      comp.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (shouldGhost) {
            mesh.material = mats.ghostMaterial;
          } else {
            // Restore proper material
            if (compId === 'foundation_base') {
              mesh.material = mats.stone;
            } else if (compId === 'roof_structure') {
              mesh.material = mats.wood;
            } else if (compId === 'interior_core') {
              mesh.material = mats.interior;
            } else {
              mesh.material = targetMudMat;
            }
          }
        }
      });
    });
  }, [mode, isIsolated, selectedComponentId]);

  // Handle Section Cutaway (Clipping Planes)
  useEffect(() => {
    if (!rendererRef.current || !clipPlaneRef.current) return;
    if (sectionCutaway) {
      rendererRef.current.clippingPlanes = [clipPlaneRef.current];
    } else {
      rendererRef.current.clippingPlanes = [];
    }
  }, [sectionCutaway]);

  // Handle Exploded View factor
  useEffect(() => {
    if (!componentMeshesRef.current) return;

    componentMeshesRef.current.forEach((comp, compId) => {
      const meta = NAJDI_COMPONENTS_META[compId];
      if (meta && meta.explodedOffset) {
        const [ox, oy, oz] = meta.explodedOffset;
        comp.position.set(ox * explodedFactor, oy * explodedFactor, oz * explodedFactor);
      }
    });
  }, [explodedFactor]);

  // Handle Lighting / Time of Day
  useEffect(() => {
    if (!sunLightRef.current || !ambientLightRef.current || !sceneRef.current) return;
    const sun = sunLightRef.current;
    const ambient = ambientLightRef.current;
    const scene = sceneRef.current;

    if (timeOfDay === 'morning') {
      sun.color.setHex(0xfff1db);
      sun.intensity = 1.35;
      sun.position.set(-8, 9, 6);
      ambient.color.setHex(0xffecd0);
      ambient.intensity = 0.5;
      scene.background = new THREE.Color(0x0e1115);
    } else if (timeOfDay === 'noon') {
      sun.color.setHex(0xffffff);
      sun.intensity = 1.6;
      sun.position.set(2, 14, 3);
      ambient.color.setHex(0xffffff);
      ambient.intensity = 0.65;
      scene.background = new THREE.Color(0x11161d);
    } else if (timeOfDay === 'sunset') {
      // Golden Hour over Diriyah
      sun.color.setHex(0xffa756);
      sun.intensity = 1.7;
      sun.position.set(8, 6, 7);
      ambient.color.setHex(0xffd1a4);
      ambient.intensity = 0.55;
      scene.background = new THREE.Color(0x0d0b0a);
    } else {
      // Night Museum Spotlight
      sun.color.setHex(0xaecbfa);
      sun.intensity = 0.6;
      sun.position.set(0, 10, 6);
      ambient.color.setHex(0x1a233a);
      ambient.intensity = 0.35;
      scene.background = new THREE.Color(0x06080b);
    }
  }, [timeOfDay]);

  // Generate 3D Damage Overlays and Pins
  useEffect(() => {
    if (!damageMarkersGroupRef.current) return;
    const group = damageMarkersGroupRef.current;

    // Clear previous damage markers
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      if ((child as THREE.Mesh).geometry) (child as THREE.Mesh).geometry.dispose();
      if ((child as THREE.Mesh).material) {
        const mat = (child as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat.dispose();
      }
    }

    if (mode !== 'damage' || detections.length === 0) return;

    // Distribute actual AI damage detections across building facade surfaces
    detections.forEach((det, idx) => {
      const isSelected = selectedDetectionId === det.id || selectedDetectionId === det.region_id;
      const colorDef = getSeverityColor(det.preliminary_severity);
      const colorHex = parseInt(colorDef.hex.replace('#', '0x'), 16);

      // Facade assignment based on analytical zone or sequential distribution
      let surfaceX = 0;
      let surfaceY = 2.2;
      let surfaceZ = 2.24; // North face
      let normalVec = new THREE.Vector3(0, 0, 1);

      const zone = (det.analytical_zone || '').toLowerCase();
      if (zone.includes('شرق') || idx % 4 === 1) {
        // East Tower
        surfaceX = 2.4 + Math.cos(idx) * 1.18;
        surfaceY = 2.5 + (idx % 3) * 0.8;
        surfaceZ = 1.9 + Math.sin(idx) * 1.18;
        normalVec = new THREE.Vector3(surfaceX - 2.4, 0, surfaceZ - 1.9).normalize();
      } else if (zone.includes('غرب') || idx % 4 === 2) {
        // West Wall
        surfaceX = -2.6;
        surfaceY = 1.8 + (idx % 3) * 0.9;
        surfaceZ = -0.5 + (idx % 2) * 1.2;
        normalVec = new THREE.Vector3(-1, 0, 0);
      } else if (zone.includes('جنوب') || idx % 4 === 3) {
        // South Wall
        surfaceX = -0.8 + (idx % 3) * 0.9;
        surfaceY = 2.4;
        surfaceZ = -2.24;
        normalVec = new THREE.Vector3(0, 0, -1);
      } else {
        // North Wall
        surfaceX = -1.2 + (idx % 3) * 1.1;
        surfaceY = 2.3 + (idx % 2) * 0.9;
        surfaceZ = 2.24;
        normalVec = new THREE.Vector3(0, 0, 1);
      }

      // 1. Surface Damage Decal Patch
      const patchGeo = new THREE.PlaneGeometry(0.55, 0.45);
      const patchMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: isSelected ? 0.95 : 0.65,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const patchMesh = new THREE.Mesh(patchGeo, patchMat);
      patchMesh.position.copy(new THREE.Vector3(surfaceX, surfaceY, surfaceZ).addScaledVector(normalVec, 0.02));
      patchMesh.lookAt(patchMesh.position.clone().add(normalVec));
      patchMesh.userData = { detection: det };
      group.add(patchMesh);

      // 2. Interactive Pulsing 3D Defect Pin
      const pinAnchor = new THREE.Group();
      pinAnchor.position.copy(patchMesh.position.clone().addScaledVector(normalVec, 0.18));
      pinAnchor.userData = { detection: det, isPulsePin: true };

      // Pin Head Sphere
      const sphereGeo = new THREE.SphereGeometry(isSelected ? 0.09 : 0.065, 16, 16);
      const sphereMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: isSelected ? 0.8 : 0.4,
        roughness: 0.3
      });
      const pinSphere = new THREE.Mesh(sphereGeo, sphereMat);
      pinSphere.userData = { detection: det };
      pinAnchor.add(pinSphere);

      // Pin Stem line to surface
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        normalVec.clone().negate().multiplyScalar(0.18)
      ]);
      const lineMat = new THREE.LineBasicMaterial({ color: colorHex, linewidth: 2 });
      const pinLine = new THREE.Line(lineGeo, lineMat);
      pinAnchor.add(pinLine);

      group.add(pinAnchor);
    });
  }, [mode, detections, selectedDetectionId]);

  // Pointer Interaction Handlers (Orbit, Pan, Raycasting)
  const handlePointerDown = (e: React.PointerEvent) => {
    introAnimationRef.current.active = false;
    mousePosRef.current = { x: e.clientX, y: e.clientY };

    if (e.button === 2 || e.shiftKey) {
      isPanningRef.current = true;
    } else if (e.button === 0) {
      isDraggingRef.current = true;
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const deltaX = e.clientX - mousePosRef.current.x;
    const deltaY = e.clientY - mousePosRef.current.y;
    mousePosRef.current = { x: e.clientX, y: e.clientY };

    if (isDraggingRef.current) {
      cameraSphericalRef.current.theta -= deltaX * 0.007;
      cameraSphericalRef.current.phi = Math.max(
        0.15,
        Math.min(Math.PI / 2 + 0.1, cameraSphericalRef.current.phi - deltaY * 0.007)
      );
      updateCameraPosition();
    } else if (isPanningRef.current) {
      const panSpeed = 0.006 * (cameraSphericalRef.current.radius / 8);
      const right = new THREE.Vector3();
      cameraRef.current?.getWorldDirection(right);
      right.cross(new THREE.Vector3(0, 1, 0)).normalize();

      cameraTargetRef.current.addScaledVector(right, -deltaX * panSpeed);
      cameraTargetRef.current.y += deltaY * panSpeed;
      updateCameraPosition();
    }
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
    isPanningRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    introAnimationRef.current.active = false;
    e.preventDefault();
    cameraSphericalRef.current.radius = Math.max(
      2.8,
      Math.min(16.0, cameraSphericalRef.current.radius + e.deltaY * 0.006)
    );
    updateCameraPosition();
  };

  // Raycasting Click: Select Component or Damage Pin
  const handleClick = (e: React.MouseEvent) => {
    if (!mountRef.current || !cameraRef.current || !sceneRef.current) return;
    const rect = mountRef.current.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, cameraRef.current);

    // 1. Check for Damage Markers first
    if (damageMarkersGroupRef.current && damageMarkersGroupRef.current.children.length > 0) {
      const markerHits = raycaster.intersectObjects(damageMarkersGroupRef.current.children, true);
      if (markerHits.length > 0) {
        let hitObj: THREE.Object3D | null = markerHits[0].object;
        while (hitObj && !hitObj.userData?.detection) {
          hitObj = hitObj.parent;
        }
        if (hitObj && hitObj.userData?.detection) {
          if (onSelectDetection) onSelectDetection(hitObj.userData.detection as DamageDetection);
          return;
        }
      }
    }

    // 2. Check for Building Components
    if (rootGroupRef.current) {
      const compHits = raycaster.intersectObjects(rootGroupRef.current.children, true);
      if (compHits.length > 0) {
        let hitComp: THREE.Object3D | null = compHits[0].object;
        while (hitComp && !hitComp.userData?.componentId) {
          hitComp = hitComp.parent;
        }
        if (hitComp && hitComp.userData?.componentId) {
          const compId = hitComp.userData.componentId as string;
          const meta = NAJDI_COMPONENTS_META[compId] || null;
          if (onSelectComponent) onSelectComponent(meta);
        }
      }
    }
  };

  // Switch to preset camera
  const setCameraPreset = useCallback(
    (key: string) => {
      introAnimationRef.current.active = false;
      const preset = CAMERA_PRESETS[key];
      if (!preset || !cameraRef.current) return;

      const [px, py, pz] = preset.position;
      const [tx, ty, tz] = preset.target;
      cameraTargetRef.current.set(tx, ty, tz);

      const dx = px - tx;
      const dy = py - ty;
      const dz = pz - tz;
      const r = Math.sqrt(dx * dx + dy * dy + dz * dz);
      cameraSphericalRef.current.radius = r;
      cameraSphericalRef.current.phi = Math.acos(dy / r);
      cameraSphericalRef.current.theta = Math.atan2(dx, dz);
      updateCameraPosition();
    },
    [updateCameraPosition]
  );

  useEffect(() => {
    if (activeCameraPreset) {
      setCameraPreset(activeCameraPreset);
    }
  }, [activeCameraPreset, setCameraPreset]);

  return (
    <div
      ref={mountRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onWheel={handleWheel}
      onClick={handleClick}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative w-full h-full cursor-grab active:cursor-grabbing select-none outline-none ${className}`}
    >
      {isLoading && (
        <div className="absolute inset-0 bg-stone-950/80 backdrop-blur-md flex flex-col items-center justify-center text-amber-400 gap-3 z-20">
          <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-mono tracking-wider text-stone-300">
            جاري تهيئة بيئة التوأم الرقمي (WebGL 3D Engine)...
          </span>
        </div>
      )}
    </div>
  );
};
