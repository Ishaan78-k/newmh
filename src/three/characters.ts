import * as THREE from 'three';

export type CharacterArchetype =
  | 'main_leader'
  | 'police_officer'
  | 'military_soldier'
  | 'paramedic'
  | 'politician'
  | 'protester'
  | 'journalist'
  | 'civilian_man'
  | 'civilian_woman'
  | 'civilian_child';

export type HumanActionMode =
  | 'default'
  | 'guard'
  | 'protest_chant'
  | 'lathi_strike'
  | 'protest_pushback'
  | 'hit_recoil'
  | 'flee'
  | 'player_fight'
  | 'knocked_down'
  | 'handcuffed'
  | 'treat_patient'
  | 'aim_gun'
  | 'fire_gun'
  | 'warning_shot';

export interface HumanRig {
  group: THREE.Group;
  hipGroup: THREE.Group;
  torsoGroup: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  headGroup: THREE.Group;
  scarfMesh?: THREE.Mesh;
  lathiMesh?: THREE.Mesh;
  gunGroup?: THREE.Group;
  muzzleFlash?: THREE.Mesh;
  holsteredGunMesh?: THREE.Mesh;
  shieldMesh?: THREE.Group;
  helmetMesh?: THREE.Group;
  placardGroup?: THREE.Group;
  cameraGroup?: THREE.Group;
  handcuffGroup?: THREE.Group;
  archetype: CharacterArchetype;
}

export type CharacterMaterialCache = Map<string, THREE.MeshStandardMaterial>;

export function createCharacterMaterialCache(): CharacterMaterialCache {
  return new Map<string, THREE.MeshStandardMaterial>();
}

let _sharedFabricNormal: THREE.CanvasTexture | null = null;
let _sharedFabricRough: THREE.CanvasTexture | null = null;

function getSharedFabricMaps(): { normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  if (_sharedFabricNormal && _sharedFabricRough) {
    return { normalMap: _sharedFabricNormal, roughnessMap: _sharedFabricRough };
  }
  const size = 64;
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const wx = Math.sin(x * 1.65) * 0.5 + 0.5;
      const wy = Math.cos(y * 1.65) * 0.5 + 0.5;
      const weave = ((Math.floor(x / 2) + Math.floor(y / 2)) & 1) === 0 ? wx : wy;
      const dx = Math.cos(x * 1.65) * 28;
      const dy = -Math.sin(y * 1.65) * 28;
      nImg.data[idx] = Math.max(0, Math.min(255, Math.round(128 + dx)));
      nImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + dy)));
      nImg.data[idx + 2] = 248;
      nImg.data[idx + 3] = 255;

      const rv = Math.round(186 + weave * 56);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  _sharedFabricNormal = new THREE.CanvasTexture(nCanvas);
  _sharedFabricNormal.colorSpace = THREE.NoColorSpace;
  _sharedFabricNormal.wrapS = THREE.RepeatWrapping;
  _sharedFabricNormal.wrapT = THREE.RepeatWrapping;
  _sharedFabricNormal.repeat.set(3, 3);
  _sharedFabricNormal.needsUpdate = true;

  _sharedFabricRough = new THREE.CanvasTexture(rCanvas);
  _sharedFabricRough.colorSpace = THREE.NoColorSpace;
  _sharedFabricRough.wrapS = THREE.RepeatWrapping;
  _sharedFabricRough.wrapT = THREE.RepeatWrapping;
  _sharedFabricRough.repeat.set(3, 3);
  _sharedFabricRough.needsUpdate = true;

  return { normalMap: _sharedFabricNormal, roughnessMap: _sharedFabricRough };
}

function getCachedMaterial(
  cache: CharacterMaterialCache | undefined,
  key: string,
  factory: () => THREE.MeshStandardMaterial
): THREE.MeshStandardMaterial {
  if (!cache) return factory();
  let mat = cache.get(key);
  if (!mat) {
    mat = factory();
    mat.userData.sharedCached = true;
    cache.set(key, mat);
  }
  return mat;
}

export interface HumanCharacterOptions {
  archetype?: CharacterArchetype;
  shirtColor: string;
  jacketColor: string;
  trouserColor: string;
  skinColor: string;
  scarfColor?: string;
  hasCap?: boolean;
  hasGlasses?: boolean;
  hasMustache?: boolean;
  hasHeldLathi?: boolean;
  hasPlacard?: boolean;
  hasShield?: boolean;
  hasHelmet?: boolean;
  kurtaTexture?: THREE.Texture;
  uniformTexture?: THREE.Texture;
  scale?: number;
  disableCastShadow?: boolean;
  materialCache?: CharacterMaterialCache;
  shadowTexture: THREE.Texture;
}

export function createHumanCharacter(opts: HumanCharacterOptions): HumanRig {
  const archetype = opts.archetype ?? 'politician';
  const group = new THREE.Group();
  const s = opts.scale ?? 1;
  group.scale.setScalar(s);
  const mc = opts.materialCache;
  const fabricMaps = getSharedFabricMaps();

  const skinMat = getCachedMaterial(mc, `skin:${opts.skinColor}`, () =>
    new THREE.MeshPhysicalMaterial({
      color: opts.skinColor,
      roughness: 0.54,
      metalness: 0.02,
      sheen: 0.22,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color('#FFD7BA'),
    })
  );
  const hairMat = getCachedMaterial(mc, 'hair:#18181B', () =>
    new THREE.MeshPhysicalMaterial({
      color: '#18181B',
      roughness: 0.62,
      metalness: 0.06,
      sheen: 0.35,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color('#3F3F46'),
    })
  );
  const eyeWhiteMat = getCachedMaterial(mc, 'eyeWhite', () =>
    new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.16, metalness: 0.04 })
  );
  const pupilMat = getCachedMaterial(mc, 'pupil', () =>
    new THREE.MeshStandardMaterial({ color: '#09090B', roughness: 0.08, metalness: 0.12 })
  );
  const metalSilverMat = getCachedMaterial(mc, 'metalSilver', () =>
    new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.16, metalness: 0.94 })
  );
  const brassMat = getCachedMaterial(mc, 'brass', () =>
    new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.2, metalness: 0.9 })
  );
  const leatherBlackMat = getCachedMaterial(mc, 'leatherBlack', () =>
    new THREE.MeshPhysicalMaterial({
      color: '#111318',
      roughness: 0.28,
      metalness: 0.18,
      clearcoat: 0.45,
      clearcoatRoughness: 0.35,
    })
  );

  let upperMat: THREE.MeshStandardMaterial;
  let lowerMat: THREE.MeshStandardMaterial;
  let trouserMat: THREE.MeshStandardMaterial;

  if (archetype === 'main_leader') {
    upperMat = getCachedMaterial(mc, `mainLeaderUpper:${opts.kurtaTexture ? 'tex' : 'flat'}`, () =>
      new THREE.MeshPhysicalMaterial({
        color: opts.kurtaTexture ? '#FFFFFF' : '#877B5B',
        map: opts.kurtaTexture,
        normalMap: fabricMaps.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: fabricMaps.roughnessMap,
        roughness: 0.92,
        metalness: 0.03,
        sheen: 0.48,
        sheenRoughness: 0.65,
        sheenColor: new THREE.Color('#E7DFC8'),
      })
    );
    lowerMat = upperMat;
    trouserMat = getCachedMaterial(mc, 'trouser:#F8FAFC', () =>
      new THREE.MeshPhysicalMaterial({
        color: '#F8FAFC',
        normalMap: fabricMaps.normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        roughness: 0.78,
        metalness: 0.02,
        sheen: 0.3,
        sheenRoughness: 0.7,
      })
    );
  } else if (archetype === 'police_officer') {
    upperMat = getCachedMaterial(mc, `policeUpper:${opts.uniformTexture ? 'tex' : 'flat'}`, () =>
      new THREE.MeshStandardMaterial({
        color: opts.uniformTexture ? '#FFFFFF' : '#141923',
        map: opts.uniformTexture,
        normalMap: fabricMaps.normalMap,
        normalScale: new THREE.Vector2(0.38, 0.38),
        roughnessMap: fabricMaps.roughnessMap,
        roughness: 0.78,
        metalness: 0.08,
      })
    );
    lowerMat = getCachedMaterial(mc, 'policeLower:#0F131C', () =>
      new THREE.MeshStandardMaterial({
        color: '#0F131C',
        normalMap: fabricMaps.normalMap,
        normalScale: new THREE.Vector2(0.3, 0.3),
        roughness: 0.72,
        metalness: 0.06,
      })
    );
    trouserMat = lowerMat;
  } else if (archetype === 'military_soldier') {
    upperMat = getCachedMaterial(mc, 'milUpper', () =>
      new THREE.MeshStandardMaterial({
        color: '#4B5D3F',
        normalMap: fabricMaps.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 0.82,
        metalness: 0.08,
      })
    );
    lowerMat = getCachedMaterial(mc, 'milLower', () =>
      new THREE.MeshStandardMaterial({
        color: '#37462E',
        normalMap: fabricMaps.normalMap,
        normalScale: new THREE.Vector2(0.42, 0.42),
        roughness: 0.85,
        metalness: 0.08,
      })
    );
    trouserMat = getCachedMaterial(mc, 'milTrouser', () =>
      new THREE.MeshStandardMaterial({
        color: '#3A4A30',
        normalMap: fabricMaps.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.84,
        metalness: 0.06,
      })
    );
  } else {
    upperMat = getCachedMaterial(mc, `shirt:${opts.shirtColor}`, () =>
      new THREE.MeshStandardMaterial({
        color: opts.shirtColor,
        normalMap: fabricMaps.normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        roughnessMap: fabricMaps.roughnessMap,
        roughness: 0.88,
        metalness: 0.04,
      })
    );
    lowerMat = getCachedMaterial(mc, `jacket:${opts.jacketColor}`, () =>
      new THREE.MeshStandardMaterial({
        color: opts.jacketColor,
        normalMap: fabricMaps.normalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.68,
        metalness: 0.08,
      })
    );
    trouserMat = getCachedMaterial(mc, `trouser:${opts.trouserColor}`, () =>
      new THREE.MeshStandardMaterial({
        color: opts.trouserColor,
        normalMap: fabricMaps.normalMap,
        normalScale: new THREE.Vector2(0.28, 0.28),
        roughness: 0.82,
        metalness: 0.05,
      })
    );
  }

  // Ground contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 1.05),
    new THREE.MeshBasicMaterial({ map: opts.shadowTexture, transparent: true, depthWrite: false, opacity: 0.7 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.022;
  group.add(shadowPlane);

  // Pelvis / Hip Group (y = 0.88)
  const hipGroup = new THREE.Group();
  hipGroup.position.y = 0.88;
  group.add(hipGroup);

  const pelvisMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.16, 14), trouserMat);
  pelvisMesh.castShadow = true;
  hipGroup.add(pelvisMesh);

  // Articulated 2-segment Legs (Hip -> Thigh -> Knee -> Shin -> Foot/Sandal/Boot)
  const makeLeg = (xOffset: number) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(xOffset, -0.02, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 6, 12), trouserMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.42, 0);
    hipPivot.add(kneePivot);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.28, 6, 12), trouserMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    kneePivot.add(shin);

    if (archetype === 'main_leader') {
      // Bare ankles + authentic black leather strapped sandals (Image 3)
      const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.07, 10), skinMat);
      ankle.position.y = -0.39;
      kneePivot.add(ankle);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.24), leatherBlackMat);
      sole.position.set(0, -0.43, 0.04);
      sole.castShadow = true;
      kneePivot.add(sole);

      const strap1 = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.035, 0.05), leatherBlackMat);
      strap1.position.set(0, -0.405, 0.08);
      const strap2 = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.035, 0.05), leatherBlackMat);
      strap2.position.set(0, -0.4, 0.0);
      kneePivot.add(strap1, strap2);
    } else {
      // Polished formal/tactical boots
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.25), leatherBlackMat);
      shoe.position.set(0, -0.41, 0.045);
      shoe.castShadow = true;
      kneePivot.add(shoe);
    }

    hipGroup.add(hipPivot);
    return { hipPivot, kneePivot };
  };

  const leftLeg = makeLeg(-0.105);
  const rightLeg = makeLeg(0.105);

  // Upper Torso Group
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.06, 0);
  hipGroup.add(torsoGroup);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.185, 0.52, 16), upperMat);
  chest.position.y = 0.26;
  chest.scale.set(1.12, 1, 0.78);
  chest.castShadow = true;
  torsoGroup.add(chest);

  let scarfMesh: THREE.Mesh | undefined;

  if (archetype === 'main_leader') {
    // Long olive-khaki linen kurta skirt hanging down to knee level (Image 3)
    const kurtaSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.235, 0.46, 16, 1, false), upperMat);
    kurtaSkirt.position.y = -0.14;
    kurtaSkirt.scale.set(1.08, 1, 0.8);
    kurtaSkirt.castShadow = true;
    torsoGroup.add(kurtaSkirt);

    // Mandarin / Bandhgala collar & vertical button placket
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.07, 14), upperMat);
    collar.position.y = 0.535;
    torsoGroup.add(collar);

    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.22, 0.02), upperMat);
    placket.position.set(0, 0.39, 0.165);
    torsoGroup.add(placket);

    for (let b = 0; b < 3; b++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), brassMat);
      btn.position.set(0, 0.47 - b * 0.065, 0.175);
      torsoGroup.add(btn);
    }

    if (opts.scarfColor) {
      const scarfMat = new THREE.MeshStandardMaterial({ color: opts.scarfColor, roughness: 0.6 });
      scarfMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.52, 0.27), scarfMat);
      scarfMesh.position.set(0.14, 0.26, 0.01);
      torsoGroup.add(scarfMesh);
    }

    // Concealed/VIP tactical hip belt & holster for Main Leader sidearm
    const vipHolster = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.13, 0.085), leatherBlackMat);
    vipHolster.position.set(0.22, -0.02, 0.02);
    torsoGroup.add(vipHolster);
  } else if (archetype === 'police_officer') {
    // Black tie, metallic silver badge, tactical belt, holster, baton (Image 2)
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.02), leatherBlackMat);
    tie.position.set(0, 0.32, 0.165);
    torsoGroup.add(tie);

    const chestBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.018, 8), metalSilverMat);
    chestBadge.rotation.x = Math.PI / 2;
    chestBadge.position.set(0.11, 0.37, 0.165);
    torsoGroup.add(chestBadge);

    // Shoulder arm patches
    [-0.23, 0.23].forEach((px) => {
      const patch = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.07, 0.06), brassMat);
      patch.position.set(px, 0.44, 0);
      torsoGroup.add(patch);
    });

    // Tactical Leather Belt + Silver Buckle + Baton + Holster
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.075, 16), leatherBlackMat);
    belt.position.y = 0.02;
    belt.scale.set(1.13, 1, 0.8);
    torsoGroup.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.065, 0.03), metalSilverMat);
    buckle.position.set(0, 0.02, 0.165);
    torsoGroup.add(buckle);

    const holster = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.14, 0.09), leatherBlackMat);
    holster.position.set(-0.22, -0.02, 0.02);
    torsoGroup.add(holster);

    if (!opts.hasHeldLathi) {
      const baton = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.024, 0.44, 10),
        new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.45 })
      );
      baton.position.set(0.22, -0.17, -0.02);
      baton.rotation.x = 0.12;
      torsoGroup.add(baton);
    }
  } else if (archetype === 'military_soldier') {
    // Tactical Kevlar chest rig, belt, and olive combat insignia
    const tacVest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.3), lowerMat);
    tacVest.position.set(0, 0.27, 0);
    tacVest.castShadow = true;
    torsoGroup.add(tacVest);

    const chestBadge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.02), brassMat);
    chestBadge.position.set(0.11, 0.37, 0.16);
    torsoGroup.add(chestBadge);

    const tacBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.075, 14), leatherBlackMat);
    tacBelt.position.y = 0.02;
    tacBelt.scale.set(1.13, 1, 0.8);
    torsoGroup.add(tacBelt);
  } else if (archetype === 'paramedic') {
    // High-visibility emergency medical responder vest + red cross emblem
    const medVest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.21, 0.45, 14),
      getCachedMaterial(mc, 'medVest', () =>
        new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.55 })
      )
    );
    medVest.position.y = 0.24;
    medVest.scale.set(1.13, 1, 0.8);
    torsoGroup.add(medVest);

    const reflectStrip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.236, 0.222, 0.06, 14),
      new THREE.MeshBasicMaterial({ color: '#BEF264' })
    );
    reflectStrip.position.y = 0.16;
    reflectStrip.scale.set(1.13, 1, 0.8);
    torsoGroup.add(reflectStrip);

    const crossMat = new THREE.MeshBasicMaterial({ color: '#EF4444' });
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.02), crossMat);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.02), crossMat);
    crossV.position.set(0.08, 0.34, 0.175);
    crossH.position.set(0.08, 0.34, 0.175);
    torsoGroup.add(crossV, crossH);
  } else if (archetype === 'protester') {
    // Casual street vest/shirt + protest headband or sash
    if (opts.scarfColor) {
      const sashMat = new THREE.MeshStandardMaterial({ color: opts.scarfColor, roughness: 0.65 });
      const sash = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.25), sashMat);
      sash.position.set(-0.12, 0.26, 0.01);
      torsoGroup.add(sash);
    }
  } else if (archetype === 'civilian_woman') {
    // Mumbai saree / salwar-kurti silhouette with draped pallu sash
    const sareeSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.265, 0.56, 14), upperMat);
    sareeSkirt.position.y = -0.18;
    sareeSkirt.scale.set(1.06, 1, 0.86);
    sareeSkirt.castShadow = true;
    torsoGroup.add(sareeSkirt);

    const palluMat = new THREE.MeshStandardMaterial({
      color: opts.scarfColor || opts.jacketColor,
      roughness: 0.62,
    });
    const pallu = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.5, 0.25), palluMat);
    pallu.position.set(-0.1, 0.27, 0.01);
    pallu.rotation.z = -0.22;
    torsoGroup.add(pallu);
  } else if (archetype === 'civilian_child') {
    // Child t-shirt & colorful school backpack
    const packMat = new THREE.MeshStandardMaterial({ color: opts.jacketColor, roughness: 0.65 });
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.14), packMat);
    backpack.position.set(0, 0.26, -0.18);
    backpack.castShadow = true;
    torsoGroup.add(backpack);
  } else if (archetype === 'civilian_man') {
    // Everyday Mumbai commuter shirt + optional crossbody office bag
    const strapMat = new THREE.MeshStandardMaterial({ color: opts.jacketColor, roughness: 0.65 });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.22), strapMat);
    bag.position.set(0.22, -0.02, -0.02);
    torsoGroup.add(bag);
  } else if (archetype === 'journalist') {
    // Press Vest + Media Press ID Badge
    const pressVest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.228, 0.21, 0.46, 14),
      getCachedMaterial(mc, 'pressVest', () =>
        new THREE.MeshStandardMaterial({ color: '#1E3A8A', roughness: 0.65 })
      )
    );
    pressVest.position.y = 0.24;
    pressVest.scale.set(1.13, 1, 0.8);
    pressVest.castShadow = true;
    torsoGroup.add(pressVest);

    const pressBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.08, 0.02),
      new THREE.MeshBasicMaterial({ color: '#FACC15' })
    );
    pressBadge.position.set(0.08, 0.36, 0.175);
    torsoGroup.add(pressBadge);
  } else {
    // Standard Politician Nehru Jacket
    const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.21, 0.48, 14), lowerMat);
    jacket.position.y = 0.24;
    jacket.scale.set(1.13, 1, 0.8);
    jacket.castShadow = true;
    torsoGroup.add(jacket);

    if (opts.scarfColor) {
      const scarfMat = new THREE.MeshStandardMaterial({ color: opts.scarfColor, roughness: 0.6 });
      scarfMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.54, 0.28), scarfMat);
      scarfMesh.position.set(0.13, 0.25, 0.01);
      torsoGroup.add(scarfMesh);
    }
  }

  // Articulated 2-Segment Arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
  const makeArm = (xOffset: number) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(xOffset, 0.46, 0);

    const sleeveMat = archetype === 'main_leader' || archetype === 'police_officer' ? upperMat : upperMat;
    const isShortSleeve = archetype === 'police_officer';

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.2, 6, 10), sleeveMat);
    upperArm.position.y = -0.13;
    upperArm.castShadow = true;
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.26, 0);
    shoulderPivot.add(elbowPivot);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048, 0.2, 6, 10),
      isShortSleeve ? skinMat : sleeveMat
    );
    forearm.position.y = -0.13;
    forearm.castShadow = true;
    elbowPivot.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), skinMat);
    hand.scale.set(0.85, 1.15, 0.7);
    hand.position.y = -0.27;
    elbowPivot.add(hand);

    torsoGroup.add(shoulderPivot);
    return { shoulderPivot, elbowPivot, hand };
  };

  const leftArm = makeArm(-0.275);
  const rightArm = makeArm(0.275);

  let lathiMesh: THREE.Mesh | undefined;
  if ((archetype === 'police_officer' || archetype === 'protester') && opts.hasHeldLathi) {
    // Full-length wooden lathi held in right hand
    lathiMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.026, 0.92, 10),
      new THREE.MeshStandardMaterial({ color: '#6B4226', roughness: 0.42 })
    );
    lathiMesh.rotation.x = Math.PI / 2;
    lathiMesh.position.set(0, -0.28, 0.34);
    lathiMesh.castShadow = true;
    rightArm.elbowPivot.add(lathiMesh);
  }

  let gunGroup: THREE.Group | undefined;
  let muzzleFlash: THREE.Mesh | undefined;
  let holsteredGunMesh: THREE.Mesh | undefined;

  if (archetype === 'police_officer' || archetype === 'main_leader' || archetype === 'military_soldier') {
    const gunSteelMat = getCachedMaterial(mc, 'gunSteel', () =>
      new THREE.MeshStandardMaterial({ color: '#1F2937', roughness: 0.26, metalness: 0.85 })
    );
    const gripMat = getCachedMaterial(mc, 'gunGrip', () =>
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.72, metalness: 0.1 })
    );
    const flashMat = new THREE.MeshBasicMaterial({
      color: '#FDE047',
      transparent: true,
      opacity: 0.92,
    });

    if (archetype === 'military_soldier') {
      // Tactical Service Carbine / Assault Rifle
      gunGroup = new THREE.Group();
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.38), gunSteelMat);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.36, 8), gunSteelMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.02, 0.34);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.08, 0.22), gripMat);
      stock.position.set(0, -0.01, -0.27);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.14, 0.065), gripMat);
      mag.position.set(0, -0.09, 0.06);
      mag.rotation.x = 0.22;
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.09, 0.045), gripMat);
      grip.position.set(0, -0.075, -0.09);
      grip.rotation.x = -0.25;
      const optic = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.045, 0.1), gunSteelMat);
      optic.position.set(0, 0.065, 0.02);

      muzzleFlash = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 6), flashMat);
      muzzleFlash.rotation.x = Math.PI / 2;
      muzzleFlash.position.set(0, 0.02, 0.62);
      muzzleFlash.visible = false;

      gunGroup.add(receiver, barrel, stock, mag, grip, optic, muzzleFlash);
      gunGroup.position.set(0, -0.25, 0.16);
      gunGroup.visible = true;
      rightArm.elbowPivot.add(gunGroup);
    } else {
      // 9mm Service Semi-Auto Pistol (Police & VIP Licensed Sidearm)
      gunGroup = new THREE.Group();
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.048, 0.21), gunSteelMat);
      slide.position.set(0, 0.024, 0.075);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.026, 0.17), gripMat);
      frame.position.set(0, -0.005, 0.06);
      const barrelTip = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.04, 8), gunSteelMat);
      barrelTip.rotation.x = Math.PI / 2;
      barrelTip.position.set(0, 0.024, 0.19);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.095, 0.045), gripMat);
      grip.position.set(0, -0.055, -0.005);
      grip.rotation.x = -0.22;

      muzzleFlash = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.19, 6), flashMat);
      muzzleFlash.rotation.x = Math.PI / 2;
      muzzleFlash.position.set(0, 0.024, 0.28);
      muzzleFlash.visible = false;

      gunGroup.add(slide, frame, barrelTip, grip, muzzleFlash);
      gunGroup.position.set(0, -0.26, 0.04);
      gunGroup.visible = false;
      rightArm.elbowPivot.add(gunGroup);

      // Visible grip inside hip holster when holstered
      holsteredGunMesh = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.09, 0.055), gunSteelMat);
      holsteredGunMesh.position.set(archetype === 'police_officer' ? -0.22 : 0.22, 0.04, 0.02);
      holsteredGunMesh.rotation.x = -0.35;
      torsoGroup.add(holsteredGunMesh);
    }
  }

  let shieldMesh: THREE.Group | undefined;
  if (archetype === 'police_officer') {
    // Translucent Lexan Police Riot Shield mounted on Left Forearm (toggled via responseLevel!)
    shieldMesh = new THREE.Group();
    const shieldMat = getCachedMaterial(mc, 'riotShieldPoly', () =>
      new THREE.MeshStandardMaterial({
        color: '#1E3A8A',
        roughness: 0.22,
        metalness: 0.25,
        transparent: true,
        opacity: 0.72,
      })
    );
    const shieldPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.78, 0.035), shieldMat);
    const shieldStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.08, 0.042),
      new THREE.MeshBasicMaterial({ color: '#FACC15' })
    );
    shieldStripe.position.y = 0.16;
    shieldMesh.add(shieldPlate, shieldStripe);
    shieldMesh.position.set(-0.08, -0.14, 0.16);
    shieldMesh.visible = Boolean(opts.hasShield);
    leftArm.elbowPivot.add(shieldMesh);
  }

  let cameraGroup: THREE.Group | undefined;
  if (archetype === 'journalist') {
    cameraGroup = new THREE.Group();
    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.36), leatherBlackMat);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 10), metalSilverMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0, 0.22);
    const recLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 6, 6),
      new THREE.MeshBasicMaterial({ color: '#EF4444' })
    );
    recLed.position.set(0.06, 0.09, 0.05);
    cameraGroup.add(camBody, lens, recLed);
    cameraGroup.position.set(0.02, -0.1, 0.2);
    rightArm.elbowPivot.add(cameraGroup);
  }

  let placardGroup: THREE.Group | undefined;
  if (archetype === 'protester' && opts.hasPlacard) {
    placardGroup = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.95, 8),
      new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.65 })
    );
    pole.position.set(0, 0.25, 0.05);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.32, 0.025),
      new THREE.MeshStandardMaterial({ color: opts.scarfColor || '#FEF08A', roughness: 0.7 })
    );
    board.position.set(0, 0.74, 0.05);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.07, 0.03),
      new THREE.MeshBasicMaterial({ color: '#DC2626' })
    );
    stripe.position.set(0, 0.76, 0.052);
    placardGroup.add(pole, board, stripe);
    placardGroup.position.set(0, -0.26, 0.06);
    rightArm.elbowPivot.add(placardGroup);
  }

  // Detailed Head Group (Neck, Head, Ears, Nose, Eyes, Mustache, Glasses, Hair / Police Peaked Cap)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.55, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.11, 12), skinMat);
  neck.position.y = 0.04;
  headGroup.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 16), skinMat);
  cranium.scale.set(0.92, 1.08, 0.98);
  cranium.position.y = 0.2;
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Ears
  [-0.132, 0.132].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), skinMat);
    ear.scale.set(0.45, 1, 0.75);
    ear.position.set(ex, 0.195, 0);
    headGroup.add(ear);
  });

  // Nose bridge
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.055, 0.036), skinMat);
  nose.position.set(0, 0.195, 0.142);
  headGroup.add(nose);

  // Eyes (sclera + dark iris)
  [-0.048, 0.048].forEach((ex) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), eyeWhiteMat);
    sclera.scale.set(1.1, 0.75, 0.5);
    sclera.position.set(ex, 0.22, 0.13);
    headGroup.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), pupilMat);
    pupil.position.set(ex, 0.22, 0.138);
    headGroup.add(pupil);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.015), hairMat);
    brow.position.set(ex, 0.248, 0.134);
    headGroup.add(brow);
  });

  // Hair cap
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    hairMat
  );
  hair.scale.set(0.94, 1.04, 1.0);
  hair.position.set(0, 0.215, -0.01);
  hair.rotation.x = -0.26;
  headGroup.add(hair);

  if (opts.hasMustache || archetype === 'main_leader') {
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.016, 0.022), hairMat);
    stache.position.set(0, 0.152, 0.14);
    headGroup.add(stache);
  }

  if (opts.hasGlasses || archetype === 'main_leader') {
    const frameMat = new THREE.MeshStandardMaterial({ color: '#1F2937', metalness: 0.85, roughness: 0.2 });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.008, 0.012), frameMat);
    bridge.position.set(0, 0.222, 0.148);
    headGroup.add(bridge);

    [-0.048, 0.048].forEach((gx) => {
      const lensRim = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.036, 0.01), frameMat);
      lensRim.position.set(gx, 0.22, 0.146);
      headGroup.add(lensRim);
    });
  }

  if (archetype === 'police_officer') {
    // Authentic Peaked Officer Cap with glossy brim & gold crest (Image 2)
    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.142, 0.095, 16), lowerMat);
    capCrown.position.set(0, 0.34, 0.01);
    capCrown.castShadow = true;
    headGroup.add(capCrown);

    const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.146, 0.146, 0.04, 16), leatherBlackMat);
    capBand.position.set(0, 0.295, 0.005);
    headGroup.add(capBand);

    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.014, 14, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      leatherBlackMat
    );
    brim.position.set(0, 0.278, 0.05);
    brim.rotation.x = 0.2;
    headGroup.add(brim);

    const capCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), brassMat);
    capCrest.position.set(0, 0.34, 0.155);
    headGroup.add(capCrest);
  } else if (archetype === 'military_soldier') {
    // Army Combat Helmet + Gold/Crimson Unit Crest + Protective Chinstrap
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      lowerMat
    );
    helmet.position.set(0, 0.24, 0);
    helmet.castShadow = true;
    headGroup.add(helmet);

    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.02), brassMat);
    crest.position.set(0, 0.31, 0.165);
    headGroup.add(crest);
  } else if (opts.hasCap) {
    const capMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.75 });
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.26), capMat);
    cap.position.set(0, 0.35, -0.01);
    headGroup.add(cap);
  }

  if (archetype === 'protester') {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.148, 0.148, 0.035, 14),
      new THREE.MeshStandardMaterial({ color: opts.scarfColor || '#EF4444', roughness: 0.6 })
    );
    band.position.set(0, 0.27, 0);
    headGroup.add(band);
  } else if (archetype === 'civilian_woman') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), hairMat);
    bun.position.set(0, 0.2, -0.15);
    headGroup.add(bun);

    const bindi = new THREE.Mesh(
      new THREE.CircleGeometry(0.012, 8),
      new THREE.MeshBasicMaterial({ color: '#DC2626' })
    );
    bindi.position.set(0, 0.245, 0.143);
    headGroup.add(bindi);
  }

  let helmetMesh: THREE.Group | undefined;
  if (archetype === 'police_officer') {
    helmetMesh = new THREE.Group();
    const riotShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      getCachedMaterial(mc, 'riotHelmetShell', () =>
        new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.28, metalness: 0.35 })
      )
    );
    riotShell.position.set(0, 0.25, 0);
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.185, 0.12, 12, 1, true, -Math.PI * 0.35, Math.PI * 0.7),
      getCachedMaterial(mc, 'riotVisor', () =>
        new THREE.MeshStandardMaterial({ color: '#93C5FD', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      )
    );
    visor.position.set(0, 0.22, 0.01);
    helmetMesh.add(riotShell, visor);
    helmetMesh.visible = Boolean(opts.hasHelmet);
    headGroup.add(helmetMesh);
  }

  torsoGroup.add(headGroup);

  if (opts.disableCastShadow) {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = false;
      }
    });
  }

  const handcuffGroup = new THREE.Group();
  const cuffRingL = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.013, 6, 12), metalSilverMat);
  const cuffRingR = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.013, 6, 12), metalSilverMat);
  const cuffChain = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.018), metalSilverMat);
  cuffRingL.position.set(-0.065, 0.04, 0.29);
  cuffRingR.position.set(0.065, 0.04, 0.29);
  cuffChain.position.set(0, 0.04, 0.29);
  handcuffGroup.add(cuffRingL, cuffRingR, cuffChain);
  handcuffGroup.visible = false;
  torsoGroup.add(handcuffGroup);

  return {
    group,
    hipGroup,
    torsoGroup,
    leftHip: leftLeg.hipPivot,
    rightHip: rightLeg.hipPivot,
    leftKnee: leftLeg.kneePivot,
    rightKnee: rightLeg.kneePivot,
    leftShoulder: leftArm.shoulderPivot,
    rightShoulder: rightArm.shoulderPivot,
    leftElbow: leftArm.elbowPivot,
    rightElbow: rightArm.elbowPivot,
    headGroup,
    scarfMesh,
    lathiMesh,
    gunGroup,
    muzzleFlash,
    holsteredGunMesh,
    shieldMesh,
    helmetMesh,
    placardGroup,
    cameraGroup,
    handcuffGroup,
    archetype,
  };
}

export function setCharacterArmed(rig: HumanRig, armed: boolean): void {
  if (rig.gunGroup) {
    rig.gunGroup.visible = armed || rig.archetype === 'military_soldier';
  }
  if (rig.holsteredGunMesh) {
    rig.holsteredGunMesh.visible = !armed;
  }
  if (rig.lathiMesh && rig.archetype === 'police_officer') {
    rig.lathiMesh.visible = !armed;
  }
}

export function setPoliceRiotGear(rig: HumanRig, showShield: boolean, showHelmet: boolean): void {
  if (rig.shieldMesh) rig.shieldMesh.visible = showShield;
  if (rig.helmetMesh) rig.helmetMesh.visible = showHelmet;
}

export function animateHumanRig(
  rig: HumanRig,
  speedNormalized: number,
  time: number,
  phaseOffset = 0,
  dt = 0.016,
  action: boolean | HumanActionMode = false
): void {
  const mode: HumanActionMode =
    typeof action === 'boolean' ? (action ? 'guard' : 'default') : action;
  const dampFactor = 1 - Math.exp(-13 * dt);

  if (mode === 'lathi_strike') {
    // Active Police Lathi Charge Strike: dynamic lunges + overhead & diagonal wooden stick swings!
    const strikeCycle = time * 11.5 + phaseOffset;
    const stride = Math.sin(strikeCycle * 0.75) * 0.42;
    rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, stride, dampFactor);
    rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, -stride, dampFactor);
    rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 0.28, dampFactor);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 0.25, dampFactor);

    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, 0.22, dampFactor);
    rig.torsoGroup.rotation.y = THREE.MathUtils.lerp(rig.torsoGroup.rotation.y, Math.sin(strikeCycle) * 0.45, dampFactor);
    rig.hipGroup.position.y = 0.84 + Math.abs(Math.sin(strikeCycle)) * 0.04;

    // Right arm swings wooden lathi sharply down and across
    rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(
      rig.rightShoulder.rotation.x,
      -1.55 + Math.sin(strikeCycle) * 1.15,
      dampFactor
    );
    rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(
      rig.rightShoulder.rotation.z,
      -0.25 + Math.cos(strikeCycle) * 0.35,
      dampFactor
    );
    rig.rightElbow.rotation.x = THREE.MathUtils.lerp(
      rig.rightElbow.rotation.x,
      -0.45 + Math.cos(strikeCycle) * 0.55,
      dampFactor
    );
    // Left arm braced defensively forward
    rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -0.95, dampFactor);
    rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, 0.35, dampFactor);
    rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -1.1, dampFactor);
    return;
  }

  if (mode === 'protest_pushback') {
    // Protester shoving / swinging back in the scuffle before breaking
    const scuffle = time * 10.5 + phaseOffset;
    rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, Math.sin(scuffle) * 0.32, dampFactor);
    rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, -Math.sin(scuffle) * 0.32, dampFactor);
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, 0.16, dampFactor);
    rig.torsoGroup.rotation.y = THREE.MathUtils.lerp(rig.torsoGroup.rotation.y, Math.cos(scuffle) * 0.35, dampFactor);

    rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -1.1 + Math.sin(scuffle) * 0.65, dampFactor);
    rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -1.1 - Math.sin(scuffle) * 0.65, dampFactor);
    rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.5, dampFactor);
    rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.5, dampFactor);
    return;
  }

  if (mode === 'hit_recoil') {
    // Protester struck / forced back, shielding face while stumbling backward
    const wobble = Math.sin(time * 12 + phaseOffset);
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, -0.32, dampFactor);
    rig.torsoGroup.rotation.y = THREE.MathUtils.lerp(rig.torsoGroup.rotation.y, wobble * 0.32, dampFactor);
    rig.hipGroup.position.y = 0.85;
    rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, -0.25 + wobble * 0.25, dampFactor);
    rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, 0.25 - wobble * 0.25, dampFactor);

    rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -1.35, dampFactor);
    rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -1.35, dampFactor);
    rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -1.25, dampFactor);
    rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -1.25, dampFactor);
    return;
  }

  if (mode === 'player_fight') {
    // Dynamic forward street punch combo
    const punch = time * 16.0 + phaseOffset;
    const jab = Math.sin(punch);
    rig.hipGroup.position.y = 0.85;
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, 0.24, dampFactor);
    rig.torsoGroup.rotation.y = THREE.MathUtils.lerp(rig.torsoGroup.rotation.y, jab * 0.55, dampFactor);
    rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, 0.34, dampFactor);
    rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, -0.34, dampFactor);
    rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 0.3, dampFactor);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 0.22, dampFactor);

    rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -1.55 + jab * 0.45, dampFactor);
    rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, jab > 0 ? -0.2 : -1.2, dampFactor);
    rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -1.45 - jab * 0.45, dampFactor);
    rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, jab < 0 ? -0.2 : -1.2, dampFactor);
    return;
  }

  if (mode === 'knocked_down') {
    // Citizen / Protester knocked flat onto the pavement from car impact or punch
    rig.hipGroup.position.y = THREE.MathUtils.lerp(rig.hipGroup.position.y, 0.24, dampFactor);
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, -1.42, dampFactor);
    rig.torsoGroup.rotation.y = THREE.MathUtils.lerp(rig.torsoGroup.rotation.y, Math.sin(phaseOffset) * 0.2, dampFactor);
    rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, -1.35, dampFactor);
    rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, -1.2, dampFactor);
    rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 0.35, dampFactor);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 0.55, dampFactor);
    rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -0.45, dampFactor);
    rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -0.65, dampFactor);
    rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, 0.65, dampFactor);
    rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, -0.65, dampFactor);
    return;
  }

  if (mode === 'treat_patient') {
    // Paramedic kneeling beside casualty administering first aid
    const check = Math.sin(time * 5.2 + phaseOffset);
    rig.hipGroup.position.y = THREE.MathUtils.lerp(rig.hipGroup.position.y, 0.56, dampFactor);
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, 0.42, dampFactor);
    rig.torsoGroup.rotation.y = THREE.MathUtils.lerp(rig.torsoGroup.rotation.y, check * 0.14, dampFactor);
    rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, -0.95, dampFactor);
    rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, -0.45, dampFactor);
    rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 1.45, dampFactor);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 1.35, dampFactor);
    rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -0.95 + check * 0.15, dampFactor);
    rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -0.95 - check * 0.15, dampFactor);
    rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.45, dampFactor);
    rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.45, dampFactor);
    return;
  }

  if (mode === 'handcuffed') {
    // Handcuffed suspect walking slowly or standing with wrists bound together in front
    const cycle = time * 5.8 + phaseOffset;
    const walkAmt = speedNormalized > 0.05 ? Math.min(0.38, speedNormalized * 0.45) : 0;
    rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, Math.sin(cycle) * walkAmt, dampFactor);
    rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, -Math.sin(cycle) * walkAmt, dampFactor);
    rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, walkAmt > 0 ? Math.max(0, -Math.cos(cycle)) * 0.4 : 0, dampFactor);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, walkAmt > 0 ? Math.max(0, Math.cos(cycle)) * 0.4 : 0, dampFactor);
    rig.hipGroup.position.y = 0.87 + (walkAmt > 0 ? Math.abs(Math.sin(cycle)) * 0.02 : 0);
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, 0.09, dampFactor);
    rig.headGroup.rotation.x = THREE.MathUtils.lerp(rig.headGroup.rotation.x, 0.22, dampFactor);
    rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -0.52, dampFactor);
    rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -0.52, dampFactor);
    rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, -0.26, dampFactor);
    rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, 0.26, dampFactor);
    rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.82, dampFactor);
    rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.82, dampFactor);
    return;
  }

  if (mode === 'aim_gun' || mode === 'fire_gun' || mode === 'warning_shot') {
    const isMoving = speedNormalized > 0.08;
    const cycle = time * 8.5 + phaseOffset;
    const stride = isMoving ? Math.sin(cycle) * Math.min(0.45, speedNormalized * 0.42) : 0;
    rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, stride, dampFactor);
    rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, -stride, dampFactor);
    rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, isMoving ? Math.max(0, -Math.cos(cycle)) * 0.48 : 0.14, dampFactor);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, isMoving ? Math.max(0, Math.cos(cycle)) * 0.48 : 0.12, dampFactor);
    rig.hipGroup.position.y = 0.86 + (isMoving ? Math.abs(Math.sin(cycle)) * 0.024 : 0);

    const recoil = mode === 'fire_gun' ? -0.32 : 0;
    if (mode === 'warning_shot') {
      // Arm raised firing warning shot upward into air
      rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, -0.08, dampFactor);
      rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -2.72, dampFactor);
      rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, -0.1, dampFactor);
      rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.12, dampFactor);
      rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -0.45, dampFactor);
      rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.65, dampFactor);
    } else {
      // Tactical two-hand / braced forward aim stance
      rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, mode === 'fire_gun' ? -0.05 : 0.06, dampFactor);
      rig.torsoGroup.rotation.y = THREE.MathUtils.lerp(rig.torsoGroup.rotation.y, 0.14, dampFactor);
      rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -1.52 + recoil, dampFactor);
      rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, 0.14, dampFactor);
      rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.08 + recoil * 0.4, dampFactor);
      rig.rightElbow.rotation.z = THREE.MathUtils.lerp(rig.rightElbow.rotation.z, 0, dampFactor);
      rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -1.28 + recoil * 0.5, dampFactor);
      rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, -0.28, dampFactor);
      rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.58, dampFactor);
      rig.leftElbow.rotation.z = THREE.MathUtils.lerp(rig.leftElbow.rotation.z, -0.25, dampFactor);
    }
    return;
  }

  if (speedNormalized > 0.06 || mode === 'flee') {
    const effSpeed = mode === 'flee' ? Math.max(1.55, speedNormalized) : speedNormalized;
    const strideFreq = effSpeed > 1.2 ? 11.5 : 8.5;
    const cycle = time * strideFreq + phaseOffset;
    const amp = Math.min(0.68, 0.48 * effSpeed);

    const targetLHip = Math.sin(cycle) * amp;
    const targetRHip = -Math.sin(cycle) * amp;
    const targetLKnee = Math.max(0, -Math.cos(cycle)) * 0.65;
    const targetRKnee = Math.max(0, Math.cos(cycle)) * 0.65;

    rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, targetLHip, dampFactor);
    rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, targetRHip, dampFactor);
    rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, targetLKnee, dampFactor);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, targetRKnee, dampFactor);

    rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -targetLHip * 0.72, dampFactor);
    rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -targetRHip * 0.72, dampFactor);
    rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, 0.06, dampFactor);
    rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, -0.06, dampFactor);
    rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.35, dampFactor);
    rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.35, dampFactor);
    rig.leftElbow.rotation.z = THREE.MathUtils.lerp(rig.leftElbow.rotation.z, 0, dampFactor);
    rig.rightElbow.rotation.z = THREE.MathUtils.lerp(rig.rightElbow.rotation.z, 0, dampFactor);

    rig.hipGroup.position.y = 0.88 + Math.abs(Math.sin(cycle)) * 0.032;
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, mode === 'flee' ? 0.18 : 0.08, dampFactor);
    rig.torsoGroup.rotation.y = THREE.MathUtils.lerp(rig.torsoGroup.rotation.y, 0, dampFactor);
  } else {
    rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, 0, dampFactor);
    rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, 0, dampFactor);
    rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 0, dampFactor);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 0, dampFactor);
    rig.hipGroup.position.y = 0.88 + Math.sin(time * 2.1 + phaseOffset) * 0.008;
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, 0, dampFactor);
    rig.torsoGroup.rotation.y = THREE.MathUtils.lerp(rig.torsoGroup.rotation.y, 0, dampFactor);

    if (mode === 'protest_chant') {
      // Waving placard & shouting slogans rhythmically
      const chant = Math.sin(time * 6.8 + phaseOffset);
      rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -2.05 + chant * 0.45, dampFactor);
      rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.25, dampFactor);
      rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -1.6 - chant * 0.4, dampFactor);
      rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.45, dampFactor);
      rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, 0.08 + chant * 0.05, dampFactor);
    } else if (mode === 'guard') {
      if (rig.gunGroup?.visible && rig.archetype === 'military_soldier') {
        // Hold tactical carbine across chest at low-ready
        rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -0.95, dampFactor);
        rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -0.92, dampFactor);
        rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, 0.12, dampFactor);
        rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, -0.1, dampFactor);
        rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.75, dampFactor);
        rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.72, dampFactor);
        rig.leftElbow.rotation.z = THREE.MathUtils.lerp(rig.leftElbow.rotation.z, -0.45, dampFactor);
        rig.rightElbow.rotation.z = THREE.MathUtils.lerp(rig.rightElbow.rotation.z, 0.55, dampFactor);
      } else if (rig.lathiMesh && rig.lathiMesh.visible) {
        // Hold wooden lathi horizontally across forward chest/barricade level to block crowd without swinging/hitting!
        rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -1.05, dampFactor);
        rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -1.05, dampFactor);
        rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, 0.16, dampFactor);
        rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, -0.16, dampFactor);
        rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.68, dampFactor);
        rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.68, dampFactor);
        rig.leftElbow.rotation.z = THREE.MathUtils.lerp(rig.leftElbow.rotation.z, -0.42, dampFactor);
        rig.rightElbow.rotation.z = THREE.MathUtils.lerp(rig.rightElbow.rotation.z, 0.85, dampFactor);
      } else {
        rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -0.48, dampFactor);
        rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -0.48, dampFactor);
        rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, 0.22, dampFactor);
        rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, -0.22, dampFactor);
        rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -1.05, dampFactor);
        rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -1.05, dampFactor);
        rig.leftElbow.rotation.z = THREE.MathUtils.lerp(rig.leftElbow.rotation.z, -0.78, dampFactor);
        rig.rightElbow.rotation.z = THREE.MathUtils.lerp(rig.rightElbow.rotation.z, 0.78, dampFactor);
      }
    } else {
      rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, 0.04, dampFactor);
      rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, 0.04, dampFactor);
      rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, 0.08, dampFactor);
      rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, -0.08, dampFactor);
      rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.18, dampFactor);
      rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.18, dampFactor);
      rig.leftElbow.rotation.z = THREE.MathUtils.lerp(rig.leftElbow.rotation.z, 0, dampFactor);
      rig.rightElbow.rotation.z = THREE.MathUtils.lerp(rig.rightElbow.rotation.z, 0, dampFactor);
    }

    if (rig.archetype === 'police_officer' || rig.archetype === 'military_soldier') {
      rig.headGroup.rotation.y = Math.sin(time * 0.9 + phaseOffset) * 0.25;
    }
  }
}
