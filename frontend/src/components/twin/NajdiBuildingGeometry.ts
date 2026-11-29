import * as THREE from 'three';
import {
  createMudBrickTexture,
  createMudBumpTexture,
  createStoneFoundationTexture,
  createWoodTexture,
  createRestoredPlasterTexture,
  createHeatmapTexture
} from './ProceduralNajdiTextures';

/**
 * ARCHITECTURAL SPECIFICATION:
 * Authentic Monumental Najdi Palace Model (At-Turaif, Diriyah UNESCO #1329)
 *
 * Distinct selectable and isolatable components:
 * 1. wall_north: Main North Facade with entrance portal & triangular windows
 * 2. wall_south: South Rear Facade
 * 3. wall_east_tower: Cylindrical Defensive Corner Watchtower & East Wall
 * 4. wall_west: West Massive Earthen Wall with structural buttress
 * 5. foundation_base: Natural Limestone Rubble Plinth (الأساسات الحجرية)
 * 6. roof_structure: Tamarisk Joists & Palm Deck (السقف الخشبي والمرابيع)
 * 7. crenel_parapets: Traditional Triangular Crenellations (الشرفات النجدية)
 * 8. interior_core: Structural Cross-Walls & Internal Chambers (القلب الإنشائي)
 */

export interface BuildingComponentMeta {
  id: string;
  nameAr: string;
  nameEn: string;
  categoryAr: string;
  categoryEn: string;
  materialAr: string;
  materialEn: string;
  heightM: number;
  thicknessCm: number;
  surfaceAreaM2: number;
  soundnessScore: number;
  structuralRoleAr: string;
  structuralRoleEn: string;
  explodedOffset: [number, number, number]; // Vector offset multiplier
}

export const NAJDI_COMPONENTS_META: Record<string, BuildingComponentMeta> = {
  wall_north: {
    id: 'wall_north',
    nameAr: 'الواجهة الشمالية الرئيسية (بوابة القصر)',
    nameEn: 'North Monumental Facade (Main Portal)',
    categoryAr: 'جدار حامل خارجي',
    categoryEn: 'Exterior Load-bearing Wall',
    materialAr: 'مداميك طين ولبن مجفف بالشمس مع تبن',
    materialEn: 'Sun-dried Adobe Mudbrick with Straw Fibers',
    heightM: 4.8,
    thicknessCm: 70,
    surfaceAreaM2: 28.5,
    soundnessScore: 78,
    structuralRoleAr: 'حمل الأسقف العلوية والربط الإنشائي للبوابة الرئيسية',
    structuralRoleEn: 'Load transfer from roof joists & portal arch stabilization',
    explodedOffset: [0, 0, 1.8]
  },
  wall_south: {
    id: 'wall_south',
    nameAr: 'الواجهة الجنوبية الخلفية',
    nameEn: 'South Rear Facade',
    categoryAr: 'جدار حامل خارجي',
    categoryEn: 'Exterior Load-bearing Wall',
    materialAr: 'لبن طيني تقليدي مع لياسة طينية رملية',
    materialEn: 'Traditional Mudbrick with Sand-Clay Plaster',
    heightM: 4.8,
    thicknessCm: 65,
    surfaceAreaM2: 26.0,
    soundnessScore: 84,
    structuralRoleAr: 'توزيع الأحمال وتوفير عزل حراري للمبنى',
    structuralRoleEn: 'Thermal envelope & vertical load distribution',
    explodedOffset: [0, 0, -1.8]
  },
  wall_east_tower: {
    id: 'wall_east_tower',
    nameAr: 'برج المراقبة والدفاع الزاوي الشرقي',
    nameEn: 'East Defensive Corner Watchtower',
    categoryAr: 'برج مراقبة إسطواني نجدي',
    categoryEn: 'Cylindrical Najdi Watchtower',
    materialAr: 'مداميك طينية دائرية متدرجة بسماكة مضاعفة',
    materialEn: 'Radial Stepped Mudbrick with Reinforced Core',
    heightM: 6.2,
    thicknessCm: 85,
    surfaceAreaM2: 32.4,
    soundnessScore: 69,
    structuralRoleAr: 'ربط زاوي إنشائي ودفاع تاريخي لحي الطريف',
    structuralRoleEn: 'Corner seismic tie-back & historic surveillance',
    explodedOffset: [1.8, 0.4, 0.9]
  },
  wall_west: {
    id: 'wall_west',
    nameAr: 'الجدار الغربي والدعامة الإنشائية الساندة',
    nameEn: 'West Wall & Structural Mud Buttress',
    categoryAr: 'جدار خارجي مدعم',
    categoryEn: 'Buttressed Exterior Wall',
    materialAr: 'طين مدكوك (عروق) وحجر جيري في القاعدة',
    materialEn: 'Rammed Earth (Urouq) with Limestone Base',
    heightM: 4.8,
    thicknessCm: 75,
    surfaceAreaM2: 27.2,
    soundnessScore: 74,
    structuralRoleAr: 'مقاومة قوى الرياح ودعم الجدران الداخلية العرضية',
    structuralRoleEn: 'Wind shear resistance & lateral load stabilization',
    explodedOffset: [-1.8, 0, 0]
  },
  foundation_base: {
    id: 'foundation_base',
    nameAr: 'الأساسات الحجرية الحاملة (حجر طريف)',
    nameEn: 'Natural Limestone Rubble Foundation',
    categoryAr: 'أساس حجري طبيعي',
    categoryEn: 'Natural Bedrock Plinth',
    materialAr: 'حجر جيري طبيعي (رَبش) بمونة طينية جيرية',
    materialEn: 'Diriyah Limestone Rubble with Lime-Clay Mortar',
    heightM: 0.6,
    thicknessCm: 90,
    surfaceAreaM2: 38.0,
    soundnessScore: 88,
    structuralRoleAr: 'عزل الجدران الطينية عن رطوبة الأرض وحمل الهيكل',
    structuralRoleEn: 'Capillary damp barrier & direct dead-load transfer',
    explodedOffset: [0, -0.6, 0]
  },
  roof_structure: {
    id: 'roof_structure',
    nameAr: 'السقف التراثي وأخشاب الأثل والجريد',
    nameEn: 'Tamarisk Timber Ceiling & Palm-Leaf Deck',
    categoryAr: 'سقف تراثي محمول',
    categoryEn: 'Timber Joist & Palm Frond Deck',
    materialAr: 'مرابيع أثل، جريد نخل، طبقة طين عازلة',
    materialEn: 'Athel Wood Joists, Palm Ribs, Insulating Mud Layer',
    heightM: 0.45,
    thicknessCm: 35,
    surfaceAreaM2: 24.0,
    soundnessScore: 81,
    structuralRoleAr: 'تأمين الغطاء المعماري وتثبيت أعالي الجدران',
    structuralRoleEn: 'Diaphragm horizontal stiffness & weather roofing',
    explodedOffset: [0, 1.4, 0]
  },
  crenel_parapets: {
    id: 'crenel_parapets',
    nameAr: 'الشرفات النجدية المثلثية التراثية',
    nameEn: 'Traditional Najdi Triangular Crenellations',
    categoryAr: 'عناصر زخرفية ودفاعية علوية',
    categoryEn: 'Parapet Battlements & Shurfat',
    materialAr: 'لبن طيني مشكل يدوياً بزوايا حادة',
    materialEn: 'Hand-formed Mudbrick Triangular Parapets',
    heightM: 0.7,
    thicknessCm: 25,
    surfaceAreaM2: 12.0,
    soundnessScore: 65,
    structuralRoleAr: 'حماية حواف السطح من مياه الأمطار وعنصر هوية نجدية',
    structuralRoleEn: 'Roof edge weather shedding & authentic cultural motif',
    explodedOffset: [0, 2.2, 0]
  },
  interior_core: {
    id: 'interior_core',
    nameAr: 'القلب الإنشائي والغرف الداخلية',
    nameEn: 'Structural Interior Core & Chambers',
    categoryAr: 'قواطع إنشائية داخلية',
    categoryEn: 'Internal Bearing Partitions',
    materialAr: 'طين مضغوط مع فتحات تهوية نجدية داخلية',
    materialEn: 'Compacted Adobe Mudbrick Partition',
    heightM: 4.4,
    thicknessCm: 50,
    surfaceAreaM2: 22.0,
    soundnessScore: 90,
    structuralRoleAr: 'ربط الجدران الأربعة ومنع الانبعاج الجانبي',
    structuralRoleEn: 'Cross-bracing walls preventing lateral wall buckling',
    explodedOffset: [0, 0, 0]
  }
};

/**
 * Builds the complete 3D Najdi Building Group with materials and named components.
 */
export function buildNajdiBuilding3D(materials: {
  mud: THREE.Material;
  stone: THREE.Material;
  wood: THREE.Material;
  crenel: THREE.Material;
  door: THREE.Material;
  interior: THREE.Material;
}): {
  rootGroup: THREE.Group;
  componentMeshes: Map<string, THREE.Mesh | THREE.Group>;
} {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'NajdiBuilding_Root';
  const componentMeshes = new Map<string, THREE.Mesh | THREE.Group>();

  // 1. Foundation Plinth (الأساسات الحجرية)
  const foundationGroup = new THREE.Group();
  foundationGroup.name = 'foundation_base';
  foundationGroup.userData = { componentId: 'foundation_base' };

  // Main foundation rectangle
  const baseGeo = new THREE.BoxGeometry(5.4, 0.6, 4.4, 8, 2, 8);
  const baseMesh = new THREE.Mesh(baseGeo, materials.stone);
  baseMesh.position.set(0, 0.3, 0);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  baseMesh.userData = { componentId: 'foundation_base' };
  foundationGroup.add(baseMesh);

  // Tower circular foundation base
  const towerBaseGeo = new THREE.CylinderGeometry(1.4, 1.5, 0.65, 24);
  const towerBaseMesh = new THREE.Mesh(towerBaseGeo, materials.stone);
  towerBaseMesh.position.set(2.4, 0.32, 1.9);
  towerBaseMesh.castShadow = true;
  towerBaseMesh.receiveShadow = true;
  towerBaseMesh.userData = { componentId: 'foundation_base' };
  foundationGroup.add(towerBaseMesh);

  rootGroup.add(foundationGroup);
  componentMeshes.set('foundation_base', foundationGroup);

  // 2. North Facade (الواجهة الشمالية الرئيسية مع بوابة القصر)
  const northGroup = new THREE.Group();
  northGroup.name = 'wall_north';
  northGroup.userData = { componentId: 'wall_north' };

  // Main wall slab with subtle hand-plastered displacement
  const northGeo = new THREE.BoxGeometry(4.8, 3.8, 0.65, 24, 20, 4);
  displaceMudSurface(northGeo, 0.02);
  const northMesh = new THREE.Mesh(northGeo, materials.mud);
  northMesh.position.set(-0.2, 2.5, 1.9);
  northMesh.castShadow = true;
  northMesh.receiveShadow = true;
  northMesh.userData = { componentId: 'wall_north' };
  northGroup.add(northMesh);

  // Traditional Najdi Entrance Portal Niche (إطار الباب الغائر)
  const doorFrameGeo = new THREE.BoxGeometry(1.2, 2.1, 0.15);
  const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x5a341b, roughness: 0.85 });
  const doorFrame = new THREE.Mesh(doorFrameGeo, doorFrameMat);
  doorFrame.position.set(-0.2, 1.65, 2.24);
  northGroup.add(doorFrame);

  // Carved Najdi Wooden Door with antique iron studs (باب نجدي تراثي)
  const doorLeafGeo = new THREE.BoxGeometry(1.0, 1.9, 0.08);
  const doorLeaf = new THREE.Mesh(doorLeafGeo, materials.door);
  doorLeaf.position.set(-0.2, 1.6, 2.27);
  northGroup.add(doorLeaf);

  // Triangular Ventilation Windows atop entrance (مثلثات التهوية النجدية)
  addTriangularWindowGroup(northGroup, -0.2, 3.6, 2.24, 3, 0.22);
  addTriangularWindowGroup(northGroup, -1.5, 3.4, 2.24, 2, 0.18);

  // Protruding Tamarisk Gutter Spout (المثعاب الخشبي)
  const spoutGeo = new THREE.CylinderGeometry(0.04, 0.05, 0.7, 8);
  const spout = new THREE.Mesh(spoutGeo, materials.wood);
  spout.rotation.x = Math.PI / 2;
  spout.position.set(0.8, 4.3, 2.45);
  spout.castShadow = true;
  northGroup.add(spout);

  rootGroup.add(northGroup);
  componentMeshes.set('wall_north', northGroup);

  // 3. South Facade (الواجهة الجنوبية الخلفية)
  const southGroup = new THREE.Group();
  southGroup.name = 'wall_south';
  southGroup.userData = { componentId: 'wall_south' };

  const southGeo = new THREE.BoxGeometry(4.8, 3.8, 0.65, 24, 20, 4);
  displaceMudSurface(southGeo, 0.018);
  const southMesh = new THREE.Mesh(southGeo, materials.mud);
  southMesh.position.set(-0.2, 2.5, -1.9);
  southMesh.castShadow = true;
  southMesh.receiveShadow = true;
  southMesh.userData = { componentId: 'wall_south' };
  southGroup.add(southMesh);

  // South high ventilation slits
  addTriangularWindowGroup(southGroup, -0.8, 3.5, -2.24, 4, 0.18);
  addTriangularWindowGroup(southGroup, 0.9, 3.5, -2.24, 3, 0.18);

  rootGroup.add(southGroup);
  componentMeshes.set('wall_south', southGroup);

  // 4. West Wall & Buttress (الجدار الغربي والدعامة الساندة)
  const westGroup = new THREE.Group();
  westGroup.name = 'wall_west';
  westGroup.userData = { componentId: 'wall_west' };

  const westGeo = new THREE.BoxGeometry(0.65, 3.8, 4.4, 4, 20, 24);
  displaceMudSurface(westGeo, 0.02);
  const westMesh = new THREE.Mesh(westGeo, materials.mud);
  westMesh.position.set(-2.55, 2.5, 0);
  westMesh.castShadow = true;
  westMesh.receiveShadow = true;
  westMesh.userData = { componentId: 'wall_west' };
  westGroup.add(westMesh);

  // Traditional Tapering Mud Buttress (دعامة طينية مائلة)
  const buttressGeo = new THREE.BoxGeometry(0.5, 2.6, 0.8);
  buttressGeo.rotateZ(0.08); // Slight inward lean
  const buttress = new THREE.Mesh(buttressGeo, materials.mud);
  buttress.position.set(-2.9, 1.9, 0.4);
  buttress.castShadow = true;
  buttress.receiveShadow = true;
  westGroup.add(buttress);

  rootGroup.add(westGroup);
  componentMeshes.set('wall_west', westGroup);

  // 5. East Wall & Cylindrical Corner Watchtower (برج المراقبة الزاوي النجدي)
  const eastGroup = new THREE.Group();
  eastGroup.name = 'wall_east_tower';
  eastGroup.userData = { componentId: 'wall_east_tower' };

  // Straight East wall section
  const eastWallGeo = new THREE.BoxGeometry(0.65, 3.8, 2.8, 4, 20, 16);
  displaceMudSurface(eastWallGeo, 0.018);
  const eastWallMesh = new THREE.Mesh(eastWallGeo, materials.mud);
  eastWallMesh.position.set(2.15, 2.5, -0.6);
  eastWallMesh.castShadow = true;
  eastWallMesh.receiveShadow = true;
  eastWallMesh.userData = { componentId: 'wall_east_tower' };
  eastGroup.add(eastWallMesh);

  // Cylindrical Tapering Corner Tower (برج القصر الدائري المخروطي)
  // Radius: 1.15 at top, 1.35 at base, height: 5.2m
  const towerGeo = new THREE.CylinderGeometry(1.15, 1.35, 5.2, 28, 16);
  const towerMesh = new THREE.Mesh(towerGeo, materials.mud);
  towerMesh.position.set(2.4, 3.2, 1.9);
  towerMesh.castShadow = true;
  towerMesh.receiveShadow = true;
  towerMesh.userData = { componentId: 'wall_east_tower' };
  eastGroup.add(towerMesh);

  // Tower Embrasures & Triangular Vents (مرامي السهام وفتحات المراقبة)
  for (let a = 0; a < 6; a++) {
    const angle = (a * Math.PI) / 3;
    const ventGeo = new THREE.BoxGeometry(0.12, 0.35, 0.3);
    const vent = new THREE.Mesh(ventGeo, new THREE.MeshBasicMaterial({ color: 0x1a0f07 }));
    vent.position.set(
      2.4 + Math.cos(angle) * 1.15,
      4.6,
      1.9 + Math.sin(angle) * 1.15
    );
    vent.lookAt(2.4, 4.6, 1.9);
    eastGroup.add(vent);
  }

  rootGroup.add(eastGroup);
  componentMeshes.set('wall_east_tower', eastGroup);

  // 6. Roof Structure & Tamarisk Joists (السقف والمرابيع الخشبية)
  const roofGroup = new THREE.Group();
  roofGroup.name = 'roof_structure';
  roofGroup.userData = { componentId: 'roof_structure' };

  // Main clay roof deck
  const roofGeo = new THREE.BoxGeometry(4.9, 0.35, 4.2);
  const roofMesh = new THREE.Mesh(roofGeo, materials.interior);
  roofMesh.position.set(-0.2, 4.4, 0);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  roofMesh.userData = { componentId: 'roof_structure' };
  roofGroup.add(roofMesh);

  // Protruding Tamarisk Round Beams (أخشاب الأثل البارزة من الجدار)
  const beamCount = 9;
  for (let b = 0; b < beamCount; b++) {
    const beamGeo = new THREE.CylinderGeometry(0.06, 0.06, 4.7, 8);
    const beam = new THREE.Mesh(beamGeo, materials.wood);
    beam.rotation.x = Math.PI / 2;
    beam.position.set(-2.2 + b * 0.5, 4.25, 0);
    beam.castShadow = true;
    roofGroup.add(beam);
  }

  rootGroup.add(roofGroup);
  componentMeshes.set('roof_structure', roofGroup);

  // 7. Parapet Crenellations (الشرفات النجدية المثلثية التقليدية)
  const crenelGroup = new THREE.Group();
  crenelGroup.name = 'crenel_parapets';
  crenelGroup.userData = { componentId: 'crenel_parapets' };

  // Along North parapet
  addParapetCrenels(crenelGroup, -2.4, 2.0, 1.9, 0.45, materials.crenel, 'north');
  // Along South parapet
  addParapetCrenels(crenelGroup, -2.4, 2.0, -1.9, 0.45, materials.crenel, 'south');
  // Along West parapet
  addParapetCrenels(crenelGroup, -2.0, 2.0, -2.55, 0.45, materials.crenel, 'west');

  // Tower circular parapet crenels
  for (let c = 0; c < 12; c++) {
    const angle = (c * Math.PI) / 6;
    const tri = createTriangularCrenelMesh(materials.crenel, 0.28, 0.35);
    tri.position.set(
      2.4 + Math.cos(angle) * 1.15,
      5.8,
      1.9 + Math.sin(angle) * 1.15
    );
    tri.lookAt(2.4, 5.8, 1.9);
    crenelGroup.add(tri);
  }

  rootGroup.add(crenelGroup);
  componentMeshes.set('crenel_parapets', crenelGroup);

  // 8. Interior Structural Core (القلب الإنشائي والغرف الداخلية)
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'interior_core';
  interiorGroup.userData = { componentId: 'interior_core' };

  // Internal partition cross-wall
  const partitionGeo = new THREE.BoxGeometry(0.4, 3.8, 3.2);
  const partition = new THREE.Mesh(partitionGeo, materials.interior);
  partition.position.set(-0.2, 2.5, -0.2);
  partition.castShadow = true;
  partition.receiveShadow = true;
  partition.userData = { componentId: 'interior_core' };
  interiorGroup.add(partition);

  // Internal arched doorway opening
  const archFrameGeo = new THREE.BoxGeometry(0.42, 1.8, 0.9);
  const archFrame = new THREE.Mesh(archFrameGeo, new THREE.MeshBasicMaterial({ color: 0x110b06 }));
  archFrame.position.set(-0.2, 1.5, 0);
  interiorGroup.add(archFrame);

  rootGroup.add(interiorGroup);
  componentMeshes.set('interior_core', interiorGroup);

  return { rootGroup, componentMeshes };
}

/**
 * Adds triangular Najdi window clusters (الفتحات المثلثية النجدية)
 */
function addTriangularWindowGroup(
  parent: THREE.Group,
  startX: number,
  y: number,
  z: number,
  count: number,
  size: number
) {
  const shape = new THREE.Shape();
  shape.moveTo(-size / 2, -size / 2);
  shape.lineTo(size / 2, -size / 2);
  shape.lineTo(0, size / 2);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape);
  const mat = new THREE.MeshBasicMaterial({ color: 0x1c1008, side: THREE.DoubleSide });

  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(startX + (i - (count - 1) / 2) * (size * 1.6), y, z);
    parent.add(mesh);
  }
}

/**
 * Adds stepped triangular crenellations along a wall rim (شرفات السطح)
 */
function addParapetCrenels(
  parent: THREE.Group,
  start: number,
  end: number,
  fixedCoord: number,
  spacing: number,
  material: THREE.Material,
  facing: 'north' | 'south' | 'west' | 'east'
) {
  const count = Math.floor(Math.abs(end - start) / spacing);
  for (let i = 0; i <= count; i++) {
    const t = start + (i * (end - start)) / count;
    const mesh = createTriangularCrenelMesh(material, 0.28, 0.35);

    if (facing === 'north') {
      mesh.position.set(t, 4.6, fixedCoord);
    } else if (facing === 'south') {
      mesh.position.set(t, 4.6, fixedCoord);
      mesh.rotation.y = Math.PI;
    } else if (facing === 'west') {
      mesh.position.set(fixedCoord, 4.6, t);
      mesh.rotation.y = Math.PI / 2;
    } else {
      mesh.position.set(fixedCoord, 4.6, t);
      mesh.rotation.y = -Math.PI / 2;
    }
    parent.add(mesh);
  }
}

/**
 * Creates an authentic extruded triangular crenel prism
 */
function createTriangularCrenelMesh(material: THREE.Material, width: number, height: number): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(0, height);
  shape.closePath();

  const extrudeSettings = { depth: 0.18, bevelEnabled: false };
  const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Subtly displaces vertex positions to achieve organic handmade mud-plaster appearance
 */
function displaceMudSurface(geometry: THREE.BufferGeometry, magnitude: number) {
  const pos = geometry.attributes.position;
  if (!pos) return;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Displace outward along normal
    const noise = Math.sin(x * 6.2) * Math.cos(y * 5.4) * magnitude;
    if (Math.abs(z) > 0.1) {
      pos.setZ(i, z + noise);
    }
  }
  geometry.computeVertexNormals();
}
