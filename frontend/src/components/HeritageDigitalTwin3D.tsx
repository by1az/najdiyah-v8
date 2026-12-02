'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  AlertTriangle,
  Info,
  Layers,
  Eye,
  EyeOff,
  Sun,
  ShieldCheck,
  CheckCircle2,
  Box
} from 'lucide-react';
import { DamageDetection } from '../types';
import { getDamageClass, getDamageColor, getDamageHexNumber, getSeverityColor } from '../lib/damageColors';

export interface HeritageDigitalTwin3DProps {
  imageSrc?: string;
  detections: DamageDetection[];
  selectedRegionId?: string | number | null;
  onSelectRegion?: (detection: DamageDetection | null) => void;
  isGeometricallyCalibrated?: boolean;
  calibrationNotes?: string;
  isRTL?: boolean;
  className?: string;
}

export const HeritageDigitalTwin3D: React.FC<HeritageDigitalTwin3DProps> = ({
  imageSrc,
  detections = [],
  selectedRegionId,
  onSelectRegion,
  isGeometricallyCalibrated = false,
  calibrationNotes,
  isRTL = true,
  className = ''
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webGLSupported, setWebGLSupported] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [showDamageMesh, setShowDamageMesh] = useState<boolean>(true);
  const [lightIntensity, setLightIntensity] = useState<number>(1.2);
  const [activeCameraAngle, setActiveCameraAngle] = useState<'front' | 'side' | 'top'>('front');

  // References for Three.js scene objects
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const damageMeshesRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const animationFrameId = useRef<number | null>(null);

  // Orbit rotation controls
  const isDraggingRef = useRef<boolean>(false);
  const previousMousePositionRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const wallGroupRef = useRef<THREE.Group | null>(null);

  // Check WebGL availability
  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) {
        setWebGLSupported(false);
        setLoading(false);
      }
    } catch {
      setWebGLSupported(false);
      setLoading(false);
    }
  }, []);

  // Initialize Three.js Scene
  useEffect(() => {
    if (!webGLSupported || !mountRef.current) return;

    const width = mountRef.current.clientWidth || 600;
    const height = 480;

    // 1. Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x0e0e11);

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0, 4.5);
    cameraRef.current = camera;

    // 3. Renderer with WebGL context crash safety
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      console.warn('WebGL initialization failed in HeritageDigitalTwin3D:', e);
      setWebGLSupported(false);
      setLoading(false);
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    mountRef.current.innerHTML = '';
    mountRef.current.appendChild(renderer.domElement);

    // 4. Lighting (Simulating Diriyah Sunlight & Ambient Desert Illumination)
    const ambientLight = new THREE.AmbientLight(0xffecd1, 0.65 * lightIntensity);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfff5ea, 1.3 * lightIntensity);
    dirLight.position.set(4, 5, 4);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    scene.add(dirLight);

    const groundReflectLight = new THREE.DirectionalLight(0xd4a373, 0.4);
    groundReflectLight.position.set(-2, -3, 2);
    scene.add(groundReflectLight);

    // 5. Procedural Najdi Earthen Wall Texture & Geometry
    const wallGroup = new THREE.Group();
    wallGroupRef.current = wallGroup;
    scene.add(wallGroup);

    // Generate procedural earthen mudbrick canvas texture (Tibn & Clay relief)
    const textureCanvas = document.createElement('canvas');
    textureCanvas.width = 1024;
    textureCanvas.height = 1024;
    const tCtx = textureCanvas.getContext('2d');
    if (tCtx) {
      // Base clay gradient
      const grad = tCtx.createLinearGradient(0, 0, 0, 1024);
      grad.addColorStop(0, '#9c6644');
      grad.addColorStop(0.5, '#8a5535');
      grad.addColorStop(1, '#7a4627');
      tCtx.fillStyle = grad;
      tCtx.fillRect(0, 0, 1024, 1024);

      // Horizontal adobe mud coursing (مداميك اللبن النجدية التقليدية)
      const courses = 14;
      const courseH = 1024 / courses;
      for (let i = 0; i <= courses; i++) {
        const y = i * courseH;
        tCtx.strokeStyle = 'rgba(60, 32, 16, 0.45)';
        tCtx.lineWidth = 4 + Math.random() * 3;
        tCtx.beginPath();
        tCtx.moveTo(0, y + (Math.random() - 0.5) * 5);
        for (let x = 50; x <= 1024; x += 50) {
          tCtx.lineTo(x, y + (Math.random() - 0.5) * 6);
        }
        tCtx.stroke();
      }

      // Straw & chaff (التبن) and earthen micro-texture
      tCtx.fillStyle = 'rgba(235, 205, 150, 0.35)';
      for (let s = 0; s < 1200; s++) {
        const sx = Math.random() * 1024;
        const sy = Math.random() * 1024;
        const sl = 3 + Math.random() * 8;
        const sa = Math.random() * Math.PI;
        tCtx.beginPath();
        tCtx.moveTo(sx, sy);
        tCtx.lineTo(sx + Math.cos(sa) * sl, sy + Math.sin(sa) * sl);
        tCtx.lineWidth = 1.2;
        tCtx.stroke();
      }

      // Fine grit noise
      for (let n = 0; n < 4000; n++) {
        const nx = Math.random() * 1024;
        const ny = Math.random() * 1024;
        tCtx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
        tCtx.fillRect(nx, ny, 1.5, 1.5);
      }
    }

    const wallTexture = new THREE.CanvasTexture(textureCanvas);
    wallTexture.wrapS = THREE.RepeatWrapping;
    wallTexture.wrapT = THREE.RepeatWrapping;

    // Najdi Wall Mesh (3.0m width, 2.0m height, 0.35m thickness)
    const wallGeometry = new THREE.BoxGeometry(3.0, 2.0, 0.35, 32, 24, 6);

    // Subtly displace vertices to represent traditional organic mud hand-plastering
    const pos = wallGeometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      if (Math.abs(z) > 0.16) {
        // Front and back face organic undulation
        const disp = (Math.sin(pos.getX(i) * 5) * Math.cos(pos.getY(i) * 6)) * 0.015;
        pos.setZ(i, z + disp);
      }
    }
    wallGeometry.computeVertexNormals();

    const wallMaterial = new THREE.MeshStandardMaterial({
      map: wallTexture,
      roughness: 0.92,
      metalness: 0.05
    });

    const wallMesh = new THREE.Mesh(wallGeometry, wallMaterial);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    wallGroup.add(wallMesh);

    // Stone Foundation Base (الأساس الحجري التقليدي الشائع في عمارة الطريف)
    const foundationGeo = new THREE.BoxGeometry(3.1, 0.25, 0.42);
    const foundationMat = new THREE.MeshStandardMaterial({
      color: 0x6e6259,
      roughness: 0.95,
      metalness: 0.08
    });
    const foundationMesh = new THREE.Mesh(foundationGeo, foundationMat);
    foundationMesh.position.set(0, -1.05, 0);
    foundationMesh.castShadow = true;
    foundationMesh.receiveShadow = true;
    wallGroup.add(foundationMesh);

    // Traditional Najdi Triangular Parapet Cornice (الشرفات المثلثية النجدية)
    const triangleH = 0.25;
    const count = 7;
    const spacing = 3.0 / count;
    for (let t = 0; t < count; t++) {
      const triShape = new THREE.Shape();
      const tx = -1.5 + t * spacing + spacing / 2;
      triShape.moveTo(0, 0);
      triShape.lineTo(spacing * 0.35, triangleH);
      triShape.lineTo(spacing * 0.7, 0);
      triShape.closePath();

      const extrudeSettings = { depth: 0.2, bevelEnabled: false };
      const triGeo = new THREE.ExtrudeGeometry(triShape, extrudeSettings);
      const triMat = new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.9 });
      const triMesh = new THREE.Mesh(triGeo, triMat);
      triMesh.position.set(tx - spacing * 0.35, 1.0, -0.1);
      wallGroup.add(triMesh);
    }

    setLoading(false);

    // 6. Animation Loop
    const animate = () => {
      animationFrameId.current = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    // Resize Handler
    const handleResize = () => {
      if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;
      const newW = mountRef.current.clientWidth;
      cameraRef.current.aspect = newW / height;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(newW, height);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
      renderer.dispose();
      wallGeometry.dispose();
      wallMaterial.dispose();
    };
  }, [webGLSupported]);

  // Update Damage Regions on 3D Model Surface
  useEffect(() => {
    if (!wallGroupRef.current) return;

    // Clear previous damage markers
    damageMeshesRef.current.forEach((mesh) => {
      wallGroupRef.current?.remove(mesh);
      mesh.geometry.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    });
    damageMeshesRef.current.clear();

    if (!showDamageMesh || detections.length === 0) return;

    // Wall dimensions are 3.0m wide (X: -1.5 to 1.5) by 2.0m high (Y: -1.0 to 1.0)
    // Z is positioned slightly on top of front face (Z = 0.18)
    const wallW = 3.0;
    const wallH = 2.0;

    detections.forEach((det, idx) => {
      let nx = 0.5, ny = 0.5, nw = 0.2, nh = 0.2;

      // Extract coordinates
      let bboxArr: number[] | null = null;
      const rawBbox = det.bbox as unknown;
      if (typeof rawBbox === 'string') {
        try {
          const parsed = JSON.parse(rawBbox);
          if (Array.isArray(parsed) && parsed.length >= 4) bboxArr = parsed;
        } catch {}
      } else if (Array.isArray(rawBbox) && rawBbox.length >= 4) {
        bboxArr = rawBbox as number[];
      }

      if (bboxArr && bboxArr.length >= 4) {
        // Normalized or pixel coords
        const [bx, by, bw, bh] = bboxArr;
        // Approximate normalization if pixel coordinates (standard 640x640 or higher)
        const maxDim = Math.max(bx + bw, by + bh);
        if (maxDim > 1.5) {
          nx = (bx + bw / 2) / Math.max(100, maxDim);
          ny = (by + bh / 2) / Math.max(100, maxDim);
          nw = Math.max(0.1, bw / Math.max(100, maxDim));
          nh = Math.max(0.1, bh / Math.max(100, maxDim));
        } else {
          nx = bx + bw / 2;
          ny = by + bh / 2;
          nw = bw;
          nh = bh;
        }
      } else {
        // Disperse sequentially if no bbox
        nx = 0.2 + (idx % 3) * 0.3;
        ny = 0.2 + Math.floor(idx / 3) * 0.35;
      }

      // Map [0..1] to wall 3D coordinate space
      const posX = (nx - 0.5) * (wallW * 0.85);
      const posY = (0.5 - ny) * (wallH * 0.85);
      const posZ = 0.185;

      const sizeX = Math.min(0.8, Math.max(0.2, nw * wallW));
      const sizeY = Math.min(0.8, Math.max(0.15, nh * wallH));

      // Unified Official Damage Color (matching CVAT, 2D map, and legend)
      const colorHex = getDamageHexNumber(det.damage_class);
      const isSelected = selectedRegionId !== null && selectedRegionId !== undefined && (
        (det.id !== undefined && selectedRegionId === det.id) ||
        (det.region_id !== undefined && selectedRegionId === det.region_id)
      );

      // Create 3D damage overlay geometry (slightly curved patch adhering to wall)
      const patchGeo = new THREE.PlaneGeometry(sizeX, sizeY, 4, 4);
      const patchMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.6,
        transparent: true,
        opacity: isSelected ? 0.95 : 0.75,
        side: THREE.DoubleSide
      });

      const patchMesh = new THREE.Mesh(patchGeo, patchMat);
      patchMesh.position.set(posX, posY, posZ);
      patchMesh.userData = { detection: det };

      // Add border outline if selected
      if (isSelected) {
        const edges = new THREE.EdgesGeometry(patchGeo);
        const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 3 }));
        patchMesh.add(line);
      }

      wallGroupRef.current?.add(patchMesh);
      damageMeshesRef.current.set(String(det.id || det.region_id || idx), patchMesh);
    });
  }, [detections, showDamageMesh, selectedRegionId]);

  // Mouse drag interaction for 360 degree rotation
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current || !wallGroupRef.current) return;
    const deltaX = e.clientX - previousMousePositionRef.current.x;
    const deltaY = e.clientY - previousMousePositionRef.current.y;

    wallGroupRef.current.rotation.y += deltaX * 0.008;
    wallGroupRef.current.rotation.x = Math.max(
      -Math.PI / 4,
      Math.min(Math.PI / 4, wallGroupRef.current.rotation.x + deltaY * 0.008)
    );

    previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  // Raycasting click detection on 3D damage markers
  const handleClick = (e: React.MouseEvent) => {
    if (!mountRef.current || !cameraRef.current || !sceneRef.current) return;
    const rect = mountRef.current.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, cameraRef.current);

    const damageMeshes = Array.from(damageMeshesRef.current.values());
    const intersects = raycaster.intersectObjects(damageMeshes);

    if (intersects.length > 0) {
      const hit = intersects[0].object;
      const det = hit.userData.detection as DamageDetection;
      if (onSelectRegion) onSelectRegion(det);
    }
  };

  // Preset Camera Angles
  const setCameraView = (angle: 'front' | 'side' | 'top') => {
    if (!wallGroupRef.current || !cameraRef.current) return;
    setActiveCameraAngle(angle);
    if (angle === 'front') {
      wallGroupRef.current.rotation.set(0, 0, 0);
      cameraRef.current.position.set(0, 0, 4.5);
    } else if (angle === 'side') {
      wallGroupRef.current.rotation.set(0, Math.PI / 4, 0);
      cameraRef.current.position.set(1.5, 0.5, 4.2);
    } else if (angle === 'top') {
      wallGroupRef.current.rotation.set(Math.PI / 6, 0, 0);
      cameraRef.current.position.set(0, 1.0, 4.0);
    }
  };

  const handleZoom = (delta: number) => {
    if (!cameraRef.current) return;
    cameraRef.current.position.z = Math.max(2.2, Math.min(6.5, cameraRef.current.position.z + delta));
  };

  // Graceful Fallback if WebGL is not available
  if (!webGLSupported) {
    return (
      <div className={`bg-stone-900 border border-stone-800 rounded-xl p-8 text-center ${className}`}>
        <div className="w-12 h-12 rounded-full bg-amber-900/40 text-amber-400 mx-auto flex items-center justify-center mb-3">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h4 className="font-bold text-white mb-2">
          {isRTL ? 'تسريع WebGL ثلاثي الأبعاد غير متوفر' : 'WebGL 3D Acceleration Unavailable'}
        </h4>
        <p className="text-xs text-stone-400 max-w-md mx-auto mb-4">
          {isRTL
            ? 'يتعذر تشغيل العرض ثلاثي الأبعاد لعدم توفر دعم WebGL في هذا المتصفح. يمكنك الاعتماد بشكل كامل وموثوق على خريطة التلف ثنائية الأبعاد (2D).'
            : '3D WebGL renderer could not initialize. Please rely on the 2D unified damage map.'}
        </p>
      </div>
    );
  }

  return (
    <div className={`relative flex flex-col bg-stone-950 rounded-xl overflow-hidden border border-stone-800 shadow-xl ${className}`}>
      {/* ⚠️ RIGOROUS SCIENTIFIC COMPLIANCE BADGE (شرط المطابقة الهندسية الإلزامي) */}
      <div className="bg-gradient-to-r from-amber-950/90 via-stone-900/90 to-amber-950/90 border-b border-amber-800/40 px-4 py-2 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          {isGeometricallyCalibrated ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-600 text-emerald-300 font-semibold text-[11px]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isRTL ? 'توأم رقمي مطابق هندسياً (مسح معتمد)' : 'Calibrated Heritage Twin'}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-950 border border-amber-600/70 text-amber-200 font-semibold text-[11px]">
              <Box className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {isRTL
                  ? 'نموذج ثلاثي الأبعاد توضيحي – غير مطابق هندسيًا للمبنى الأصلي'
                  : 'Illustrative 3D Model – Not Geometrically Calibrated to As-Built Structure'}
              </span>
            </span>
          )}
        </div>

        <span className="text-[10px] text-stone-400 hidden sm:inline">
          {isRTL
            ? 'اسحب للتدوير 360° | اضغط على التلف لعرض التفاصيل'
            : 'Drag to Orbit 360° | Click Defect for Details'}
        </span>
      </div>

      {/* 3D Viewport Controls */}
      <div className="absolute top-12 left-4 z-10 flex flex-col gap-1.5">
        {/* Camera Angles */}
        <div className="flex bg-stone-900/80 backdrop-blur border border-stone-800 rounded-lg p-1 text-[10px]">
          <button
            onClick={() => setCameraView('front')}
            className={`px-2 py-1 rounded transition ${activeCameraAngle === 'front' ? 'bg-amber-600 text-white' : 'text-stone-300 hover:bg-stone-800'}`}
          >
            {isRTL ? 'أمامي' : 'Front'}
          </button>
          <button
            onClick={() => setCameraView('side')}
            className={`px-2 py-1 rounded transition ${activeCameraAngle === 'side' ? 'bg-amber-600 text-white' : 'text-stone-300 hover:bg-stone-800'}`}
          >
            {isRTL ? 'منظوري' : 'Perspective'}
          </button>
          <button
            onClick={() => setCameraView('top')}
            className={`px-2 py-1 rounded transition ${activeCameraAngle === 'top' ? 'bg-amber-600 text-white' : 'text-stone-300 hover:bg-stone-800'}`}
          >
            {isRTL ? 'علوي' : 'Top'}
          </button>
        </div>

        {/* Zoom */}
        <div className="flex flex-col bg-stone-900/80 backdrop-blur border border-stone-800 rounded-lg p-1">
          <button
            onClick={() => handleZoom(-0.5)}
            className="p-1.5 text-stone-300 hover:bg-stone-800 rounded"
            title={isRTL ? 'تقريب' : 'Zoom In'}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleZoom(0.5)}
            className="p-1.5 text-stone-300 hover:bg-stone-800 rounded"
            title={isRTL ? 'إبعاد' : 'Zoom Out'}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setCameraView('front')}
            className="p-1.5 text-stone-300 hover:bg-stone-800 rounded border-t border-stone-800"
            title={isRTL ? 'إعادة التعيين' : 'Reset'}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Damage Toggle */}
        <button
          onClick={() => setShowDamageMesh(!showDamageMesh)}
          className={`p-1.5 rounded-lg border text-xs flex items-center justify-center transition ${
            showDamageMesh
              ? 'bg-amber-600/90 text-white border-amber-500'
              : 'bg-stone-900/80 text-stone-400 border-stone-800'
          }`}
          title={isRTL ? 'إظهار/إخفاء مواضع التلف في 3D' : 'Toggle 3D Damage Overlay'}
        >
          {showDamageMesh ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Three.js Mount Canvas */}
      <div
        ref={mountRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onClick={handleClick}
        className="w-full h-[480px] cursor-grab active:cursor-grabbing select-none"
      />

      {/* Bottom Technical Note on Earthen Geometry */}
      <div className="bg-stone-950/95 border-t border-stone-800/80 px-4 py-2.5 flex items-center justify-between text-xs text-stone-400">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>
            {isRTL
              ? 'محاكاة خامة اللبن الطيني النجدي، مداميك التبن، والأساس الحجري'
              : 'Procedural Najdi Sun-Dried Adobe, Tibn Plaster, & Stone Foundation Base'}
          </span>
        </div>

        <span className="text-[11px] font-mono text-stone-400">
          Three.js WebGL / PBR Shading
        </span>
      </div>
    </div>
  );
};
