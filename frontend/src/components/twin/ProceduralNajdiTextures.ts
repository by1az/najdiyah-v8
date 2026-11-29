import * as THREE from 'three';

/**
 * NAJDIYAH 3D DIGITAL TWIN - PROCEDURAL PBR TEXTURES
 * Authentic Saudi Heritage Materials (At-Turaif, Diriyah UNESCO #1329)
 *
 * Generates photorealistic, lightweight procedural canvas textures:
 * 1. Mud-Brick Earthen Wall (مداميك الطين واللبن والتبن)
 * 2. Bump & Micro-relief Normal Map (تضاريس السطح الطيني)
 * 3. Diriyah Limestone Foundation (أساسات حجر طريف الجيري)
 * 4. Traditional Tamarisk Wood (أخشاب الأثل وجريد النخل)
 * 5. Restored Nourah & Clay Finish (اللياسة التراثية المرممة)
 * 6. Engineering Stress Heatmap (خريطة الإجهاد والتآكل الهندسية)
 */

export interface NajdiTextureSet {
  diffuse: THREE.CanvasTexture;
  bump?: THREE.CanvasTexture;
  roughness?: THREE.CanvasTexture;
}

/**
 * Creates a browser HTMLCanvasElement safely without breaking during Next.js SSR build.
 */
function createSafeCanvas(width: number, height: number): HTMLCanvasElement {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  return {
    width,
    height,
    getContext: () => null
  } as unknown as HTMLCanvasElement;
}

/**
 * 1. Traditional Earthen Mud-Brick Texture
 * Simulates handmade adobe mud bricks with embedded straw (تبن) and horizontal coursing.
 */
export function createMudBrickTexture(): THREE.CanvasTexture {
  const canvas = createSafeCanvas(1024, 1024);
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Base earthy clay gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 1024);
  baseGrad.addColorStop(0, '#935e3b');
  baseGrad.addColorStop(0.35, '#82502f');
  baseGrad.addColorStop(0.7, '#724324');
  baseGrad.addColorStop(1, '#633719');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Horizontal adobe coursing (مداميك اللبن النجدية)
  const courses = 16;
  const courseHeight = 1024 / courses;
  for (let i = 0; i <= courses; i++) {
    const y = i * courseHeight;
    // Mortar shadow line
    ctx.strokeStyle = 'rgba(40, 20, 10, 0.55)';
    ctx.lineWidth = 5 + Math.random() * 3;
    ctx.beginPath();
    ctx.moveTo(0, y + (Math.random() - 0.5) * 6);
    for (let x = 60; x <= 1024; x += 60) {
      ctx.lineTo(x, y + (Math.random() - 0.5) * 8);
    }
    ctx.stroke();

    // Mortar highlight line
    ctx.strokeStyle = 'rgba(210, 175, 130, 0.25)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, y + 4 + (Math.random() - 0.5) * 4);
    for (let x = 60; x <= 1024; x += 60) {
      ctx.lineTo(x, y + 4 + (Math.random() - 0.5) * 6);
    }
    ctx.stroke();
  }

  // Vertical mortar joints (irregular staggered bricks)
  for (let row = 0; row < courses; row++) {
    const y = row * courseHeight;
    const offset = (row % 2) * 55;
    for (let col = 0; col < 10; col++) {
      const x = col * 110 + offset + (Math.random() - 0.5) * 15;
      if (x > 10 && x < 1010) {
        ctx.strokeStyle = 'rgba(45, 22, 12, 0.4)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(x, y + 3);
        ctx.lineTo(x + (Math.random() - 0.5) * 4, y + courseHeight - 3);
        ctx.stroke();
      }
    }
  }

  // Straw & Chaff fibers (ألياف التبن المجفف)
  ctx.fillStyle = 'rgba(235, 210, 160, 0.45)';
  for (let s = 0; s < 1800; s++) {
    const sx = Math.random() * 1024;
    const sy = Math.random() * 1024;
    const len = 4 + Math.random() * 12;
    const angle = Math.random() * Math.PI;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(angle) * len, sy + Math.sin(angle) * len);
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  // Earthen grit & surface micro-fissures
  for (let g = 0; g < 5000; g++) {
    const gx = Math.random() * 1024;
    const gy = Math.random() * 1024;
    const isDark = Math.random() > 0.45;
    ctx.fillStyle = isDark ? 'rgba(30, 15, 8, 0.12)' : 'rgba(245, 225, 195, 0.08)';
    ctx.fillRect(gx, gy, 1.8, 1.8);
  }

  // Subtle weathering stains / moisture wash streaks
  for (let w = 0; w < 6; w++) {
    const wx = Math.random() * 1024;
    const wWidth = 40 + Math.random() * 80;
    const wGrad = ctx.createLinearGradient(wx, 0, wx, 1024);
    wGrad.addColorStop(0, 'rgba(45, 25, 15, 0.25)');
    wGrad.addColorStop(0.5, 'rgba(60, 35, 20, 0.12)');
    wGrad.addColorStop(1, 'rgba(35, 20, 10, 0.0)');
    ctx.fillStyle = wGrad;
    ctx.fillRect(wx - wWidth / 2, 0, wWidth, 1024);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/**
 * 2. Earthen Bump / Relief Map for physical depth
 */
export function createMudBumpTexture(): THREE.CanvasTexture {
  const canvas = createSafeCanvas(512, 512);
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);

  // Relief coursing grooves
  const courses = 16;
  const courseH = 512 / courses;
  for (let i = 0; i <= courses; i++) {
    const y = i * courseH;
    ctx.strokeStyle = '#303030';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y + (Math.random() - 0.5) * 4);
    ctx.stroke();

    ctx.strokeStyle = '#c0c0c0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y + 3);
    ctx.lineTo(512, y + 3 + (Math.random() - 0.5) * 4);
    ctx.stroke();
  }

  // Noise bumps
  for (let n = 0; n < 3000; n++) {
    const nx = Math.random() * 512;
    const ny = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? '#a0a0a0' : '#606060';
    ctx.fillRect(nx, ny, 2, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/**
 * 3. Limestone Foundation Texture (حجر طريف الجيري الطبيعي)
 */
export function createStoneFoundationTexture(): THREE.CanvasTexture {
  const canvas = createSafeCanvas(512, 512);
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Buff limestone base
  ctx.fillStyle = '#7a7065';
  ctx.fillRect(0, 0, 512, 512);

  // Irregular rubble blocks
  const rows = 4;
  const cols = 8;
  const rH = 512 / rows;
  const cW = 512 / cols;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cW + (Math.random() - 0.5) * 8;
      const y = r * rH + (Math.random() - 0.5) * 6;
      const shade = 95 + Math.floor(Math.random() * 35);
      ctx.fillStyle = `rgb(${shade + 10}, ${shade}, ${shade - 10})`;
      ctx.fillRect(x + 2, y + 2, cW - 4, rH - 4);

      // Deep joint line
      ctx.strokeStyle = '#3a3530';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, cW, rH);
    }
  }

  // Surface mineral specks
  for (let s = 0; s < 1200; s++) {
    ctx.fillStyle = Math.random() > 0.5 ? '#dcd6ce' : '#454038';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/**
 * 4. Traditional Weathered Tamarisk Wood (أخشاب الأثل وجريد النخل)
 */
export function createWoodTexture(): THREE.CanvasTexture {
  const canvas = createSafeCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = '#4a3319';
  ctx.fillRect(0, 0, 256, 256);

  // Wood grain lines
  for (let i = 0; i < 40; i++) {
    const y = i * 6.5;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(30, 20, 10, 0.45)' : 'rgba(95, 70, 40, 0.35)';
    ctx.lineWidth = 1.5 + Math.random() * 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 30; x <= 256; x += 30) {
      ctx.lineTo(x, y + (Math.random() - 0.5) * 3);
    }
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

/**
 * 5. Restored Nourah & Earthen Plaster (اللياسة النجدية المرممة بدقة)
 * Smooth, coherent, stabilized clay & lime coating adhering to heritage preservation charters.
 */
export function createRestoredPlasterTexture(): THREE.CanvasTexture {
  const canvas = createSafeCanvas(1024, 1024);
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Warm, refined ochre-clay base
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, '#be8f6a');
  grad.addColorStop(0.5, '#b07f59');
  grad.addColorStop(1, '#a1704c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Extremely fine, uniform plaster trowel finish
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255, 240, 220, 0.09)' : 'rgba(90, 55, 30, 0.05)';
    ctx.fillRect(x, y, 3, 3);
  }

  // Subtle clean hand-rendered horizontal smoothing bands
  ctx.fillStyle = 'rgba(255, 245, 230, 0.04)';
  for (let b = 0; b < 12; b++) {
    ctx.fillRect(0, b * 85, 1024, 40);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/**
 * 6. Engineering Degradation Heatmap Texture
 * Color gradient from green (stable/sound) to yellow, orange, and crimson red (critical stress/erosion).
 */
export function createHeatmapTexture(): THREE.CanvasTexture {
  const canvas = createSafeCanvas(512, 512);
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Background stable state (dark navy / deep teal)
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 512);

  // Base ground rising damp stress hotspot (bottom)
  const baseGrad = ctx.createLinearGradient(0, 512, 0, 320);
  baseGrad.addColorStop(0, '#ef4444'); // Critical (Red)
  baseGrad.addColorStop(0.4, '#f97316'); // Severe (Orange)
  baseGrad.addColorStop(0.7, '#eab308'); // Moderate (Yellow)
  baseGrad.addColorStop(1, 'rgba(16, 185, 129, 0)'); // Sound (Green transparent)
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 320, 512, 192);

  // Corner shear stress hotspot (left/right edges)
  const cornerGrad = ctx.createRadialGradient(80, 220, 10, 80, 220, 140);
  cornerGrad.addColorStop(0, '#ef4444');
  cornerGrad.addColorStop(0.5, '#f97316');
  cornerGrad.addColorStop(0.8, '#eab308');
  cornerGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = cornerGrad;
  ctx.fillRect(0, 80, 200, 280);

  // Parapet rain runoff erosion hotspots (top)
  const topGrad = ctx.createLinearGradient(0, 0, 0, 120);
  topGrad.addColorStop(0, '#f97316');
  topGrad.addColorStop(0.6, '#eab308');
  topGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, 512, 120);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
