let ortInstance: any = null;
let sessionInstance: any = null;
let isModelLoading = false;

export async function getOrt(): Promise<any> {
  if (typeof window === 'undefined') return null;
  if ((window as any).ort) return (window as any).ort;
  if (ortInstance) return ortInstance;

  return new Promise((resolve) => {
    // Check if script already injected
    const existing = document.querySelector('script[src="/wasm/ort.min.js"]');
    if (existing) {
      existing.addEventListener('load', () => {
        ortInstance = (window as any).ort;
        if (ortInstance?.env?.wasm) {
          ortInstance.env.wasm.wasmPaths = '/wasm/';
          ortInstance.env.wasm.numThreads = 1;
        }
        resolve(ortInstance);
      });
      if ((window as any).ort) {
        ortInstance = (window as any).ort;
        resolve(ortInstance);
      }
      return;
    }

    const script = document.createElement('script');
    script.src = '/wasm/ort.min.js';
    script.async = true;
    script.onload = () => {
      ortInstance = (window as any).ort;
      if (ortInstance?.env?.wasm) {
        ortInstance.env.wasm.wasmPaths = '/wasm/';
        ortInstance.env.wasm.numThreads = 1;
      }
      resolve(ortInstance);
    };
    script.onerror = () => {
      console.warn('Could not load /wasm/ort.min.js, falling back to pure CV engine.');
      resolve(null);
    };
    document.head.appendChild(script);
  });
}

export async function loadYoloModel(onProgress?: (msg: string) => void): Promise<any> {
  if (typeof window === 'undefined') return null;
  if (sessionInstance) return sessionInstance;
  if (isModelLoading) {
    while (isModelLoading) {
      await new Promise((r) => setTimeout(r, 100));
    }
    return sessionInstance;
  }

  isModelLoading = true;
  try {
    const ort = await getOrt();
    if (!ort) return null;

    if (onProgress) onProgress('جاري استدعاء نموذج التجزئة الذكي (YOLOv8-Seg ONNX)...');

    const modelUrl = '/models/yolov8n-seg.onnx';
    sessionInstance = await ort.InferenceSession.create(modelUrl, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all'
    });

    if (onProgress) onProgress('تم تهيئة نموذج الفحص بنجاح.');
    return sessionInstance;
  } catch (err) {
    console.warn('ONNX Session creation notice:', err);
    return null;
  } finally {
    isModelLoading = false;
  }
}

export function preprocessImageToFloat32Tensor(
  ctx: CanvasRenderingContext2D,
  width: number = 640,
  height: number = 640
): Float32Array {
  const imgData = ctx.getImageData(0, 0, width, height);
  const { data } = imgData;
  const floatData = new Float32Array(1 * 3 * width * height);

  // Layout: NCHW (1, 3, 640, 640)
  const channelSize = width * height;
  for (let i = 0; i < channelSize; i++) {
    const r = data[i * 4] / 255.0;
    const g = data[i * 4 + 1] / 255.0;
    const b = data[i * 4 + 2] / 255.0;

    floatData[i] = r;
    floatData[channelSize + i] = g;
    floatData[channelSize * 2 + i] = b;
  }

  return floatData;
}
