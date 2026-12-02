/**
 * Types and lightweight constants for Najdi Digital Twin
 */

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
