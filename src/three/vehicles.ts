import * as THREE from 'three';
import { createMumbaiPoliceLiveryTexture, createPoliceHoodTexture } from './textures';

export interface VehicleDoorPivots {
  fl: THREE.Group;
  fr: THREE.Group;
  rl: THREE.Group;
  rr: THREE.Group;
}

export interface VehicleRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  wheels: THREE.Group[]; // [FL, FR, RL, RR]
  frontSteerPivots: THREE.Group[]; // [FL, FR]
  doorPivots: VehicleDoorPivots;
  doorOpenAngle: number;
  redLightMat?: THREE.MeshStandardMaterial;
  blueLightMat?: THREE.MeshStandardMaterial;
  flagMat?: THREE.MeshStandardMaterial;
  hazardStripMat?: THREE.MeshStandardMaterial;
  seatedVipOccupant?: THREE.Group;
  seatedPoliceOccupants: THREE.Group[];
  isPolice: boolean;
  turretGroup?: THREE.Group;
  waterJetGroup?: THREE.Group;
  rearDoors?: { left: THREE.Group; right: THREE.Group };
  rearDoorOpenAngle?: number;
}

export interface VehicleAssetPack {
  liveryTex: THREE.CanvasTexture;
  hoodTex: THREE.CanvasTexture;
  kurtaTex: THREE.CanvasTexture;
  uniformTex: THREE.CanvasTexture;
  shadowTex: THREE.Texture;
}

export function createVehicleAssetPack(
  maxAniso: number,
  shadowTex: THREE.Texture,
  kurtaTex: THREE.CanvasTexture,
  uniformTex: THREE.CanvasTexture
): VehicleAssetPack {
  return {
    liveryTex: createMumbaiPoliceLiveryTexture(maxAniso),
    hoodTex: createPoliceHoodTexture(maxAniso),
    kurtaTex,
    uniformTex,
    shadowTex,
  };
}

function createWheel(tireMat: THREE.Material, rimMat: THREE.Material, hubMat: THREE.Material): THREE.Group {
  const wheel = new THREE.Group();

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 22), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.295, 16), rimMat);
  rim.rotation.z = Math.PI / 2;
  wheel.add(rim);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.315, 12), hubMat);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(new THREE.BoxGeometry(0.305, 0.045, 0.045), hubMat);
    lug.position.set(0, Math.cos(angle) * 0.17, Math.sin(angle) * 0.17);
    wheel.add(lug);
  }

  return wheel;
}

function createSeatedOccupant(
  role: 'police' | 'vip_leader',
  skinColor: string,
  kurtaTex: THREE.Texture,
  uniformTex: THREE.Texture,
  isDriver = false
): THREE.Group {
  const occ = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.68, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#18181B', roughness: 0.85 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: '#111318', roughness: 0.35, metalness: 0.15 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.25, metalness: 0.85 });
  const silverMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.2, metalness: 0.9 });

  const shirtMat =
    role === 'vip_leader'
      ? new THREE.MeshStandardMaterial({ map: kurtaTex, color: '#FFFFFF', roughness: 0.82 })
      : new THREE.MeshStandardMaterial({ map: uniformTex, color: '#FFFFFF', roughness: 0.68 });

  // Seated hips & bent thighs on cushion
  const lap = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.12, 0.34),
    role === 'vip_leader'
      ? new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.75 })
      : new THREE.MeshStandardMaterial({ color: '#0F131C', roughness: 0.72 })
  );
  lap.position.set(0, 0.06, 0.08);
  occ.add(lap);

  // Upper torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.44, 14), shirtMat);
  torso.scale.set(1.12, 1, 0.78);
  torso.position.set(0, 0.32, -0.02);
  occ.add(torso);

  if (role === 'police') {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, 0.02), leatherMat);
    tie.position.set(0, 0.33, 0.13);
    occ.add(tie);

    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.015, 8), silverMat);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.09, 0.4, 0.13);
    occ.add(badge);
  }

  // Arms (driver reaches forward to steering wheel; passengers rest/guard forward)
  [-0.21, 0.21].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.24, 5, 8), role === 'vip_leader' ? shirtMat : skinMat);
    arm.position.set(ax, 0.34, isDriver ? 0.18 : 0.08);
    arm.rotation.x = isDriver ? -1.05 : -0.55;
    occ.add(arm);
  });

  // Neck + Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.08, 10), skinMat);
  neck.position.set(0, 0.57, -0.01);
  occ.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), skinMat);
  head.scale.set(0.92, 1.06, 0.96);
  head.position.set(0, 0.69, 0);
  occ.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
    hairMat
  );
  hair.position.set(0, 0.7, -0.01);
  hair.rotation.x = -0.25;
  occ.add(hair);

  if (role === 'vip_leader') {
    // Mustache & glasses matching Main Leader
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.014, 0.02), hairMat);
    stache.position.set(0, 0.65, 0.12);
    occ.add(stache);

    const frameMat = new THREE.MeshStandardMaterial({ color: '#1F2937', metalness: 0.85, roughness: 0.2 });
    const glasses = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.014), frameMat);
    glasses.position.set(0, 0.71, 0.125);
    occ.add(glasses);
  } else {
    // Police Officer Peaked Cap with Gold Crest
    const capCrown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.148, 0.122, 0.08, 14),
      new THREE.MeshStandardMaterial({ color: '#0F131C', roughness: 0.7 })
    );
    capCrown.position.set(0, 0.81, 0.01);
    occ.add(capCrown);

    const capBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.012, 12, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      leatherMat
    );
    capBrim.position.set(0, 0.755, 0.045);
    capBrim.rotation.x = 0.2;
    occ.add(capBrim);

    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), brassMat);
    crest.position.set(0, 0.81, 0.13);
    occ.add(crest);
  }

  return occ;
}

export function createMumbaiPoliceThar(
  pack: VehicleAssetPack,
  variant: 'police' | 'vip_flagship' | 'military',
  partyColor = '#F97316',
  isSoftwareGl = false
): VehicleRig {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const isPolice = variant === 'police';
  const isMilitary = variant === 'military';
  const bodyWidth = isPolice ? 1.92 : isMilitary ? 2.18 : 2.12;
  const halfCabin = isPolice ? 0.88 : isMilitary ? 1.0 : 0.98;

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(isPolice ? 2.7 : 2.95, 5.0),
    new THREE.MeshBasicMaterial({ map: pack.shadowTex, transparent: true, depthWrite: false, opacity: 0.72 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  // Materials
  const bodyMat = isPolice
    ? new THREE.MeshPhysicalMaterial({
        map: pack.liveryTex,
        roughness: 0.26,
        metalness: 0.15,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      })
    : isMilitary
    ? new THREE.MeshStandardMaterial({
        color: '#3F4F33',
        roughness: 0.72,
        metalness: 0.18,
      })
    : new THREE.MeshPhysicalMaterial({
        color: '#111827',
        roughness: 0.18,
        metalness: 0.45,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });

  const hoodMat = isPolice
    ? new THREE.MeshPhysicalMaterial({
        map: pack.hoodTex,
        roughness: 0.28,
        metalness: 0.15,
        clearcoat: 0.8,
        clearcoatRoughness: 0.14,
      })
    : bodyMat;

  const whiteRoofMat = isMilitary
    ? new THREE.MeshStandardMaterial({ color: '#313E27', roughness: 0.78, metalness: 0.12 })
    : new THREE.MeshPhysicalMaterial({
        color: isPolice ? '#F8FAFC' : '#0F172A',
        roughness: 0.3,
        metalness: 0.12,
        clearcoat: 0.7,
      });

  const hardTopMat = new THREE.MeshStandardMaterial({
    color: isMilitary ? '#2B3623' : '#1F242B',
    roughness: 0.82,
    metalness: 0.06,
  });
  const trimBlackMat = new THREE.MeshStandardMaterial({ color: '#181B20', roughness: 0.85, metalness: 0.08 });
  const interiorSeatMat = new THREE.MeshStandardMaterial({ color: isPolice ? '#27272A' : '#3F2E21', roughness: 0.75 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.16, metalness: 0.92 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#17191C', roughness: 0.9, metalness: 0.04 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: isPolice ? '#CBD5E1' : '#94A3B8',
    roughness: 0.22,
    metalness: 0.85,
  });

  // Clear realistic tinted glass (lightweight standard material for military/softwareGL)
  const glassMat =
    isMilitary || isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: isMilitary ? '#475569' : '#BAE6FD',
          roughness: 0.14,
          metalness: 0.15,
          transparent: true,
          opacity: isMilitary ? 0.55 : 0.34,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#BAE6FD',
          roughness: 0.08,
          metalness: 0.12,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
          side: THREE.DoubleSide,
        });

  // Lower chassis underbody
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.14, 0.24, 4.1), trimBlackMat);
  chassis.position.set(0, 0.46, 0);
  chassis.castShadow = true;
  bodyPivot.add(chassis);

  // Main Lower Body Walls around Open Cabin (leaving upper cabin clear for transparent windows!)
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth, 0.78, 1.48), bodyMat);
  engineBlock.position.set(0, 0.92, 1.15);
  engineBlock.castShadow = true;
  bodyPivot.add(engineBlock);

  // Left & Right Articulated Front + Rear Doors & Quarter Panels (carrying Mumbai Police livery)
  const makeDoor = (sx: number, hingeZ: number, depth: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.92, hingeZ);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, depth), bodyMat);
    panel.position.set(0, 0, -depth / 2);
    panel.castShadow = true;
    panel.receiveShadow = true;
    pivot.add(panel);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.14), chromeMat);
    handle.position.set(0, 0.24, -depth + 0.16);
    pivot.add(handle);
    bodyPivot.add(pivot);
    return pivot;
  };

  const doorPivots: VehicleDoorPivots = {
    fl: makeDoor(-halfCabin, 0.42, 0.94),
    fr: makeDoor(halfCabin, 0.42, 0.94),
    rl: makeDoor(-halfCabin, -0.54, 0.88),
    rr: makeDoor(halfCabin, -0.54, 0.88),
  };

  [-halfCabin, halfCabin].forEach((sx) => {
    const rearQuarter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, 0.58), bodyMat);
    rearQuarter.position.set(sx, 0.92, -1.72);
    rearQuarter.castShadow = true;
    rearQuarter.receiveShadow = true;
    bodyPivot.add(rearQuarter);
  });

  const hazardStripMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B',
    emissive: '#EF4444',
    emissiveIntensity: 0,
    roughness: 0.35,
  });
  const hazardBump = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.08), hazardStripMat);
  hazardBump.position.set(0, 0.74, 2.08);
  bodyPivot.add(hazardBump);

  // Rear Tailgate Lower Panel
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth, 0.78, 0.14), bodyMat);
  rearWall.position.set(0, 0.92, -1.94);
  rearWall.castShadow = true;
  bodyPivot.add(rearWall);

  // Cabin Floor + Dashboard + Steering Wheel + Interior Seats
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.2, 0.08, 2.45), trimBlackMat);
  cabinFloor.position.set(0, 0.88, -0.7);
  bodyPivot.add(cabinFloor);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.24, 0.36, 0.34), trimBlackMat);
  dash.position.set(0, 1.15, 0.35);
  bodyPivot.add(dash);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 18), trimBlackMat);
  steeringWheel.position.set(isPolice ? -0.42 : -0.48, 1.32, 0.2);
  steeringWheel.rotation.x = 0.45;
  bodyPivot.add(steeringWheel);

  // Front Seats (2) + Rear Bench Seat
  [-0.44, 0.44].forEach((sx) => {
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.12), interiorSeatMat);
    backrest.position.set(sx, 1.24, -0.16);
    backrest.rotation.x = -0.12;
    bodyPivot.add(backrest);
  });
  const rearBench = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.32, 0.48, 0.16), interiorSeatMat);
  rearBench.position.set(0, 1.24, -1.24);
  rearBench.rotation.x = -0.1;
  bodyPivot.add(rearBench);

  // Sculpted Hood (+Z is front)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.24, 0.32, 1.38), hoodMat);
  hood.position.set(0, 1.26, 1.18);
  hood.castShadow = true;
  bodyPivot.add(hood);

  // 7-Slot Mahindra Thar Front Grille
  const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.56, 0.14), trimBlackMat);
  grilleFrame.position.set(0, 1.05, 1.89);
  bodyPivot.add(grilleFrame);

  for (let s = -3; s <= 3; s++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.16), chromeMat);
    slot.position.set(s * 0.14, 1.04, 1.91);
    bodyPivot.add(slot);
  }

  // Circular Headlights
  const headlampMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    emissive: '#FEF9C3',
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });
  [-0.72, 0.72].forEach((hx) => {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 16), trimBlackMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(hx, 1.06, 1.88);
    bodyPivot.add(bezel);

    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.12, 16), headlampMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(hx, 1.06, 1.89);
    bodyPivot.add(lamp);
  });

  // Heavy Off-Road Front & Rear Bumpers
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth + 0.12, 0.28, 0.34), trimBlackMat);
  frontBumper.position.set(0, 0.58, 2.02);
  frontBumper.castShadow = true;
  bodyPivot.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth + 0.08, 0.26, 0.28), trimBlackMat);
  rearBumper.position.set(0, 0.58, -2.04);
  rearBumper.castShadow = true;
  bodyPivot.add(rearBumper);

  // Flared Matte-Black Wheel Arches
  const fenderX = isPolice ? 0.98 : 1.06;
  [
    [-fenderX, 1.28],
    [fenderX, 1.28],
    [-fenderX, -1.24],
    [fenderX, -1.24],
  ].forEach(([fx, fz]) => {
    const fender = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.96), trimBlackMat);
    fender.position.set(fx, 0.92, fz);
    fender.castShadow = true;
    bodyPivot.add(fender);
  });

  // Open-Window Greenhouse Frame (A-pillars, B-pillars, C-pillars, Roof, Clear Glass)
  [-halfCabin, halfCabin].forEach((px) => {
    // A-pillar (slanted windshield pillar)
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.76, 0.12), whiteRoofMat);
    aPillar.position.set(px, 1.65, 0.45);
    aPillar.rotation.x = -0.22;
    bodyPivot.add(aPillar);

    // B-pillar (middle door post)
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.74, 0.14), hardTopMat);
    bPillar.position.set(px, 1.66, -0.52);
    bodyPivot.add(bPillar);

    // C-pillar (rear corner post)
    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.74, 0.18), hardTopMat);
    cPillar.position.set(px, 1.66, -1.86);
    bodyPivot.add(cPillar);

    // Upper side roof rail
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 2.38), hardTopMat);
    sideRail.position.set(px, 1.98, -0.74);
    bodyPivot.add(sideRail);

    // Front Side Window Glass
    const frontSideGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.56), glassMat);
    frontSideGlass.rotation.y = px > 0 ? Math.PI / 2 : -Math.PI / 2;
    frontSideGlass.position.set(px, 1.63, -0.02);
    bodyPivot.add(frontSideGlass);

    // Rear Side Window Glass
    const rearSideGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.56), glassMat);
    rearSideGlass.rotation.y = px > 0 ? Math.PI / 2 : -Math.PI / 2;
    rearSideGlass.position.set(px, 1.63, -1.18);
    bodyPivot.add(rearSideGlass);

    // Side wing mirror
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.12), trimBlackMat);
    mirror.position.set(px * 1.15, 1.42, 0.44);
    bodyPivot.add(mirror);
  });

  // Top Windshield Header + Transparent Windshield Glass
  const windshieldHeader = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.12, 0.12, 0.14), whiteRoofMat);
  windshieldHeader.position.set(0, 1.98, 0.36);
  bodyPivot.add(windshieldHeader);

  const windshieldGlass = new THREE.Mesh(new THREE.PlaneGeometry(bodyWidth - 0.3, 0.62), glassMat);
  windshieldGlass.position.set(0, 1.64, 0.46);
  windshieldGlass.rotation.x = -0.22;
  bodyPivot.add(windshieldGlass);

  // Rear Window Glass
  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(bodyWidth - 0.34, 0.54), glassMat);
  rearGlass.position.set(0, 1.64, -1.92);
  bodyPivot.add(rearGlass);

  // Full Roof Panel (Front white/black cap + Rear hardtop roof)
  const frontRoof = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.12, 0.09, 1.02), whiteRoofMat);
  frontRoof.position.set(0, 2.02, -0.08);
  frontRoof.castShadow = true;
  bodyPivot.add(frontRoof);

  const rearRoof = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.12, 0.09, 1.44), hardTopMat);
  rearRoof.position.set(0, 2.02, -1.26);
  rearRoof.castShadow = true;
  bodyPivot.add(rearRoof);

  // Tailgate Mounted Full-Size Spare Wheel
  const spareWheel = createWheel(tireMat, rimMat, chromeMat);
  spareWheel.rotation.y = Math.PI / 2;
  spareWheel.scale.setScalar(0.92);
  spareWheel.position.set(0, 1.05, -2.14);
  bodyPivot.add(spareWheel);

  // Taillights
  const tailMat = new THREE.MeshStandardMaterial({ color: '#DC2626', emissive: '#EF4444', emissiveIntensity: 0.9 });
  [-(halfCabin - 0.08), halfCabin - 0.08].forEach((tx) => {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.08), tailMat);
    tail.position.set(tx, 1.0, -2.01);
    bodyPivot.add(tail);
  });

  // ==========================================================
  // SEATED OCCUPANTS INSIDE CABIN (Visible through clear glass!)
  // ==========================================================
  const seatedPoliceOccupants: THREE.Group[] = [];
  let seatedVipOccupant: THREE.Group | undefined;

  if (isPolice) {
    // 4 Mumbai Police Officers permanently crewed inside each Police SUV
    const policeSeats: [number, number, boolean][] = [
      [-0.42, 0.02, true],
      [0.42, 0.02, false],
      [-0.42, -0.95, false],
      [0.42, -0.95, false],
    ];
    policeSeats.forEach(([sx, sz, isDriver], idx) => {
      const pOcc = createSeatedOccupant(
        'police',
        idx % 2 === 0 ? '#B87A4B' : '#C68B59',
        pack.kurtaTex,
        pack.uniformTex,
        isDriver
      );
      pOcc.position.set(sx, 0.98, sz);
      bodyPivot.add(pOcc);
      seatedPoliceOccupants.push(pOcc);
    });
  } else if (!isMilitary) {
    // VIP Flagship SUV: 4 Police Officers inside + Center Executive VIP Seat for Main Leader!
    const vipPoliceSeats: [number, number, boolean][] = [
      [-0.48, 0.02, true], // Front Left Police Driver
      [0.48, 0.02, false], // Front Right Police Commander
      [-0.56, -0.96, false], // Rear Left Police Guard
      [0.56, -0.96, false], // Rear Right Police Guard
    ];
    vipPoliceSeats.forEach(([sx, sz, isDriver], idx) => {
      const pOcc = createSeatedOccupant(
        'police',
        idx % 2 === 0 ? '#B87A4B' : '#C68B59',
        pack.kurtaTex,
        pack.uniformTex,
        isDriver
      );
      pOcc.position.set(sx, 0.98, sz);
      pOcc.visible = false; // Visible when officers smoothly enter the car!
      bodyPivot.add(pOcc);
      seatedPoliceOccupants.push(pOcc);
    });

    const vipSeat = createSeatedOccupant('vip_leader', '#D4A373', pack.kurtaTex, pack.uniformTex, false);
    vipSeat.position.set(0, 1.01, -0.94);
    vipSeat.visible = false; // Visible when Main Leader enters & sits!
    bodyPivot.add(vipSeat);
    seatedVipOccupant = vipSeat;
  }

  // Roof Police Siren Lightbar OR VIP Party Flag
  let redLightMat: THREE.MeshStandardMaterial | undefined;
  let blueLightMat: THREE.MeshStandardMaterial | undefined;
  let flagMat: THREE.MeshStandardMaterial | undefined;

  if (isPolice) {
    redLightMat = new THREE.MeshStandardMaterial({
      color: '#EF4444',
      emissive: '#EF4444',
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });
    blueLightMat = new THREE.MeshStandardMaterial({
      color: '#3B82F6',
      emissive: '#3B82F6',
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });
    const centerBarMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', emissive: '#FFFFFF', emissiveIntensity: 0.5 });

    const leftPod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.22), blueLightMat);
    leftPod.position.set(-0.42, 2.13, 0.12);
    const midPod = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.13, 0.22), centerBarMat);
    midPod.position.set(0, 2.13, 0.12);
    const rightPod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.22), redLightMat);
    rightPod.position.set(0.42, 2.13, 0.12);
    bodyPivot.add(leftPod, midPod, rightPod);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.11, 0.04),
      new THREE.MeshBasicMaterial({ color: '#DC2626' })
    );
    visor.position.set(0, 1.9, 0.4);
    bodyPivot.add(visor);
  } else if (isMilitary) {
    redLightMat = new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      emissive: '#F59E0B',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const milBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 12), redLightMat);
    milBeacon.position.set(0, 2.14, 0.18);
    bodyPivot.add(milBeacon);

    const armyStar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.13, 0.04), new THREE.MeshBasicMaterial({ color: '#FDE047' }));
    armyStar.position.set(0, 1.9, 0.4);
    bodyPivot.add(armyStar);
  } else {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.62, 8), chromeMat);
    mast.position.set(0.84, 1.62, 1.62);
    bodyPivot.add(mast);

    flagMat = new THREE.MeshStandardMaterial({ color: partyColor, roughness: 0.55, side: THREE.DoubleSide });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.22), flagMat);
    flag.rotation.y = Math.PI / 2;
    flag.position.set(0.84, 1.82, 1.44);
    bodyPivot.add(flag);

    redLightMat = new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      emissive: '#F59E0B',
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const vipBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 12), redLightMat);
    vipBeacon.position.set(0, 2.13, 0.2);
    bodyPivot.add(vipBeacon);
  }

  // 4 Articulated Wheels
  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const wheelX = isPolice ? 0.95 : 1.03;
  const wheelCoords: [number, number, boolean][] = [
    [-wheelX, 1.28, true],
    [wheelX, 1.28, true],
    [-wheelX, -1.24, false],
    [wheelX, -1.24, false],
  ];

  wheelCoords.forEach(([wx, wz, isFront]) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, 0.42, wz);
    const w = createWheel(tireMat, rimMat, chromeMat);
    steerPivot.add(w);
    group.add(steerPivot);
    wheels.push(w);
    if (isFront) frontSteerPivots.push(steerPivot);
  });

  return {
    group,
    bodyPivot,
    wheels,
    frontSteerPivots,
    doorPivots,
    doorOpenAngle: 0,
    redLightMat,
    blueLightMat,
    flagMat,
    hazardStripMat,
    seatedVipOccupant,
    seatedPoliceOccupants,
    isPolice,
  };
}

export function setVehicleDoorsOpen(rig: VehicleRig, targetAngleRad: number, dt: number): void {
  rig.doorOpenAngle = THREE.MathUtils.damp(rig.doorOpenAngle, targetAngleRad, 10, dt);
  rig.doorPivots.fl.rotation.y = rig.doorOpenAngle;
  rig.doorPivots.rl.rotation.y = rig.doorOpenAngle;
  rig.doorPivots.fr.rotation.y = -rig.doorOpenAngle;
  rig.doorPivots.rr.rotation.y = -rig.doorOpenAngle;
}

export function applyVehicleDamageState(rig: VehicleRig, vehicleHealth: number, elapsed: number): void {
  if (!rig.hazardStripMat) return;
  if (vehicleHealth < 70) {
    const flash = Math.sin(elapsed * 9) > 0 ? (vehicleHealth < 35 ? 2.4 : 1.1) : 0.15;
    rig.hazardStripMat.emissiveIntensity = flash;
  } else {
    rig.hazardStripMat.emissiveIntensity = 0;
  }
}

export function animateVehicleRig(
  rig: VehicleRig,
  speed: number,
  steerAngle: number,
  dt: number,
  elapsed: number,
  sirenActive = true
): void {
  const wheelSpin = (speed / 0.42) * dt;
  for (const w of rig.wheels) {
    w.rotation.x += wheelSpin;
  }
  for (const fp of rig.frontSteerPivots) {
    fp.rotation.y = THREE.MathUtils.damp(fp.rotation.y, steerAngle, 12, dt);
  }

  const targetRoll = -steerAngle * Math.min(1, Math.abs(speed) / 14) * 0.14;
  const targetPitch = -Math.min(0.04, Math.abs(speed) * 0.0018);
  rig.bodyPivot.rotation.z = THREE.MathUtils.damp(rig.bodyPivot.rotation.z, targetRoll, 8, dt);
  rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, targetPitch, 8, dt);
  rig.bodyPivot.position.y = Math.sin(elapsed * 18) * Math.min(0.012, Math.abs(speed) * 0.0008);

  if (rig.isPolice && rig.redLightMat && rig.blueLightMat) {
    if (sirenActive) {
      const pulse = Math.sin(elapsed * 14);
      rig.redLightMat.emissiveIntensity = pulse > 0 ? 3.2 : 0.25;
      rig.blueLightMat.emissiveIntensity = pulse <= 0 ? 3.2 : 0.25;
    } else {
      rig.redLightMat.emissiveIntensity = 0.25;
      rig.blueLightMat.emissiveIntensity = 0.25;
    }
  }
}

export function createSpecialEmergencyVehicle(
  pack: VehicleAssetPack,
  variant: 'water_cannon' | 'ambulance'
): VehicleRig {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const isWater = variant === 'water_cannon';

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.1, 6.2),
    new THREE.MeshBasicMaterial({ map: pack.shadowTex, transparent: true, depthWrite: false, opacity: 0.72 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const mainMat = new THREE.MeshPhysicalMaterial({
    color: isWater ? '#1D4ED8' : '#F8FAFC',
    roughness: 0.26,
    metalness: isWater ? 0.28 : 0.08,
    clearcoat: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: isWater ? '#FACC15' : '#EA580C',
    roughness: 0.45,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.82 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.2, metalness: 0.9 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#17191C', roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.25, metalness: 0.85 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0F172A',
    roughness: 0.08,
    transparent: true,
    opacity: 0.65,
  });

  // Heavy Van/Truck Chassis
  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.26, 5.2), trimMat);
  floor.position.set(0, 0.56, 0);
  floor.castShadow = true;
  bodyPivot.add(floor);

  // Front Cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.48, 1.65), mainMat);
  cab.position.set(0, 1.4, 1.68);
  cab.castShadow = true;
  bodyPivot.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.68, 0.08), glassMat);
  windshield.position.set(0, 1.66, 2.5);
  windshield.rotation.x = -0.14;
  bodyPivot.add(windshield);

  // Rear Box / Water Tank or Medical Cabin
  const rearBox = new THREE.Mesh(new THREE.BoxGeometry(2.24, 1.68, 3.25), mainMat);
  rearBox.position.set(0, 1.52, -0.78);
  rearBox.castShadow = true;
  bodyPivot.add(rearBox);

  // Side Stripes
  [-1.13, 1.13].forEach((sx) => {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 4.9), accentMat);
    stripe.position.set(sx, 1.12, 0.05);
    bodyPivot.add(stripe);
  });

  // Flashing Red & Blue Emergency Light Bar on Roof
  const redLightMat = new THREE.MeshStandardMaterial({
    color: '#EF4444',
    emissive: '#EF4444',
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  const blueLightMat = new THREE.MeshStandardMaterial({
    color: '#3B82F6',
    emissive: '#3B82F6',
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  const lightBase = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.08, 0.28), trimMat);
  lightBase.position.set(0, 2.2, 1.65);
  const redBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.22), redLightMat);
  redBeacon.position.set(-0.34, 2.28, 1.65);
  const blueBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.22), blueLightMat);
  blueBeacon.position.set(0.34, 2.28, 1.65);
  bodyPivot.add(lightBase, redBeacon, blueBeacon);

  let turretGroup: THREE.Group | undefined;
  let waterJetGroup: THREE.Group | undefined;
  let rearDoors: { left: THREE.Group; right: THREE.Group } | undefined;

  if (isWater) {
    // Protective Front Mesh Bullbar
    const bullBar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 0.12), trimMat);
    bullBar.position.set(0, 0.92, 2.62);
    bodyPivot.add(bullBar);

    // Roof Rotating Varun Water Cannon Turret
    turretGroup = new THREE.Group();
    turretGroup.position.set(0, 2.42, 0.45);
    const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.24, 14), trimMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.15, 12), chromeMat);
    barrel.rotation.x = Math.PI / 2 - 0.12;
    barrel.position.set(0, 0.22, 0.52);
    turretGroup.add(turretBase, barrel);

    // Dual Animated High-Pressure Water Jet Streams extending forward
    waterJetGroup = new THREE.Group();
    waterJetGroup.position.set(0, 0.3, 1.1);
    const jetMat = new THREE.MeshBasicMaterial({
      color: '#BAE6FD',
      transparent: true,
      opacity: 0.68,
    });
    const coreStream = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.38, 10.5, 12, 1, true), jetMat);
    coreStream.rotation.x = Math.PI / 2 + 0.08;
    coreStream.position.set(0, -0.35, 5.2);

    const mistCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 1.15, 11.2, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: '#E0F2FE', transparent: true, opacity: 0.32 })
    );
    mistCone.rotation.x = Math.PI / 2 + 0.1;
    mistCone.position.set(0, -0.45, 5.6);

    waterJetGroup.add(coreStream, mistCone);
    waterJetGroup.visible = false;
    turretGroup.add(waterJetGroup);
    bodyPivot.add(turretGroup);
  } else {
    // 108 Ambulance Red Cross Emblems on sides & rear
    const crossMat = new THREE.MeshBasicMaterial({ color: '#DC2626' });
    [-1.14, 1.14].forEach((sx) => {
      const cV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.62, 0.18), crossMat);
      const cH = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.62), crossMat);
      cV.position.set(sx, 1.65, -0.65);
      cH.position.set(sx, 1.65, -0.65);
      bodyPivot.add(cV, cH);
    });

    // Hinged Rear Double Doors for Paramedics & Stretcher Loading
    const leftRear = new THREE.Group();
    leftRear.position.set(-1.08, 1.48, -2.42);
    const leftDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.56, 0.09), mainMat);
    leftDoorMesh.position.set(0.53, 0, 0);
    leftRear.add(leftDoorMesh);

    const rightRear = new THREE.Group();
    rightRear.position.set(1.08, 1.48, -2.42);
    const rightDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.56, 0.09), mainMat);
    rightDoorMesh.position.set(-0.53, 0, 0);
    rightRear.add(rightDoorMesh);

    bodyPivot.add(leftRear, rightRear);
    rearDoors = { left: leftRear, right: rightRear };
  }

  // Wheels + Dummy Door Pivots (compatible with VehicleRig)
  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const wheelCoords: [number, number, boolean][] = [
    [-1.06, 1.65, true],
    [1.06, 1.65, true],
    [-1.06, -1.45, false],
    [1.06, -1.45, false],
  ];
  wheelCoords.forEach(([wx, wz, isFront]) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, 0.42, wz);
    const w = createWheel(tireMat, rimMat, chromeMat);
    steerPivot.add(w);
    group.add(steerPivot);
    wheels.push(w);
    if (isFront) frontSteerPivots.push(steerPivot);
  });

  const dummyDoors: VehicleDoorPivots = {
    fl: new THREE.Group(),
    fr: new THREE.Group(),
    rl: new THREE.Group(),
    rr: new THREE.Group(),
  };

  return {
    group,
    bodyPivot,
    wheels,
    frontSteerPivots,
    doorPivots: dummyDoors,
    doorOpenAngle: 0,
    redLightMat,
    blueLightMat,
    seatedPoliceOccupants: [],
    isPolice: true,
    turretGroup,
    waterJetGroup,
    rearDoors,
    rearDoorOpenAngle: 0,
  };
}

export function setSpecialRearDoorsOpen(rig: VehicleRig, targetAngleRad: number, dt: number): void {
  if (!rig.rearDoors) return;
  rig.rearDoorOpenAngle = THREE.MathUtils.damp(rig.rearDoorOpenAngle ?? 0, targetAngleRad, 8, dt);
  rig.rearDoors.left.rotation.y = -rig.rearDoorOpenAngle;
  rig.rearDoors.right.rotation.y = rig.rearDoorOpenAngle;
}

