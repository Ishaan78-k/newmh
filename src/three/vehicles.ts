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

function createSideExtrudedBody(
  points: [number, number][],
  width: number,
  bevelSize = 0.055,
  bevelThickness = 0.055
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const innerDepth = Math.max(0.05, width - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -innerDepth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createWheel(tireMat: THREE.Material, rimMat: THREE.Material, hubMat: THREE.Material): THREE.Group {
  const wheel = new THREE.Group();

  // Deep tread rubber tire + rounded sidewall shoulder rings
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.27, 26), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  [-0.125, 0.125].forEach((sx) => {
    const sidewall = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.072, 10, 24), tireMat);
    sidewall.rotation.y = Math.PI / 2;
    sidewall.position.x = sx;
    wheel.add(sidewall);
  });

  // Recessed dark alloy barrel + outer machined rim lip
  const rimBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.285, 0.285, 0.25, 20),
    new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.35, metalness: 0.85 })
  );
  rimBarrel.rotation.z = Math.PI / 2;
  wheel.add(rimBarrel);

  [-0.135, 0.135].forEach((rx) => {
    const rimLip = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.022, 8, 22), rimMat);
    rimLip.rotation.y = Math.PI / 2;
    rimLip.position.x = rx;
    wheel.add(rimLip);
  });

  // Brake rotor disc + red brake caliper visible inside spokes
  const rotor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.18, 16),
    new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.28, metalness: 0.9 })
  );
  rotor.rotation.z = Math.PI / 2;
  wheel.add(rotor);

  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(0.19, 0.11, 0.07),
    new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.32, metalness: 0.35 })
  );
  caliper.position.set(0, 0.13, 0.12);
  wheel.add(caliper);

  // Center hub + 5 sculpted Y-spokes + lug nuts
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.31, 14), hubMat);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.285, 0.036, 0.26), rimMat);
    spoke.rotation.x = angle;
    spoke.position.set(0, Math.cos(angle) * 0.145, Math.sin(angle) * 0.145);
    wheel.add(spoke);

    const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.315, 6), hubMat);
    lug.rotation.z = Math.PI / 2;
    lug.position.set(0, Math.cos(angle + 0.3) * 0.055, Math.sin(angle + 0.3) * 0.055);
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

  // Sculpted Hood (+Z is front) with beveled power-dome bulge & windshield wipers
  const hood = new THREE.Mesh(
    createSideExtrudedBody(
      [
        [0.48, 1.08],
        [1.82, 1.04],
        [1.88, 1.24],
        [1.76, 1.38],
        [0.52, 1.41],
      ],
      bodyWidth - 0.22,
      0.04,
      0.04
    ),
    hoodMat
  );
  hood.castShadow = true;
  bodyPivot.add(hood);

  const hoodBulge = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.46, 0.055, 0.92), trimBlackMat);
  hoodBulge.position.set(0, 1.43, 1.12);
  bodyPivot.add(hoodBulge);

  // Twin windshield wipers
  [-0.36, 0.34].forEach((wx) => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 0.025), trimBlackMat);
    wiper.position.set(wx, 1.44, 0.56);
    wiper.rotation.z = 0.16;
    bodyPivot.add(wiper);
  });

  // 7-Slot Mahindra Thar Front Grille + Lower Skid Plate & Tow Hooks
  const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.56, 0.14), trimBlackMat);
  grilleFrame.position.set(0, 1.05, 1.89);
  bodyPivot.add(grilleFrame);

  for (let s = -3; s <= 3; s++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.16), chromeMat);
    slot.position.set(s * 0.14, 1.04, 1.91);
    bodyPivot.add(slot);
  }

  const skidPlate = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 0.22), chromeMat);
  skidPlate.position.set(0, 0.43, 2.02);
  skidPlate.rotation.x = -0.38;
  bodyPivot.add(skidPlate);

  // Circular Projector Headlights + Halo DRL Rings
  const headlampMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    emissive: '#FEF9C3',
    emissiveIntensity: 1.5,
    roughness: 0.12,
  });
  [-0.74, 0.74].forEach((hx) => {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.1, 18), trimBlackMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(hx, 1.06, 1.88);
    bodyPivot.add(bezel);

    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.015, 8, 20), headlampMat);
    haloRing.position.set(hx, 1.06, 1.945);
    bodyPivot.add(haloRing);

    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.12, 16), headlampMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(hx, 1.06, 1.89);
    bodyPivot.add(lamp);
  });

  // Heavy Off-Road Front & Rear Bumpers + Number Plates + Dual Exhausts + Side Footsteps
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth + 0.12, 0.26, 0.32), trimBlackMat);
  frontBumper.position.set(0, 0.58, 2.02);
  frontBumper.castShadow = true;
  bodyPivot.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth + 0.08, 0.24, 0.26), trimBlackMat);
  rearBumper.position.set(0, 0.58, -2.04);
  rearBumper.castShadow = true;
  bodyPivot.add(rearBumper);

  const plateMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.35 });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.03), plateMat);
  frontPlate.position.set(0, 0.6, 2.18);
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.03), plateMat);
  rearPlate.position.set(-0.56, 0.6, -2.17);
  bodyPivot.add(frontPlate, rearPlate);

  [-0.64, 0.64].forEach((ex) => {
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 10), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(ex, 0.42, -2.14);
    bodyPivot.add(exhaust);
  });

  [-halfCabin - 0.11, halfCabin + 0.11].forEach((rx) => {
    const stepBoard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 1.65), trimBlackMat);
    stepBoard.position.set(rx, 0.48, -0.05);
    bodyPivot.add(stepBoard);
  });

  // Sculpted Curved Matte-Black Wheel Arches (Torus Semi-Arches)
  const fenderX = isPolice ? 0.96 : 1.04;
  [
    [-fenderX, 1.28],
    [fenderX, 1.28],
    [-fenderX, -1.24],
    [fenderX, -1.24],
  ].forEach(([fx, fz]) => {
    const fenderArch = new THREE.Mesh(
      new THREE.TorusGeometry(0.49, 0.095, 8, 16, Math.PI),
      trimBlackMat
    );
    fenderArch.rotation.y = Math.PI / 2;
    fenderArch.position.set(fx, 0.44, fz);
    fenderArch.castShadow = true;
    bodyPivot.add(fenderArch);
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

export type TrafficVehicleKind =
  | 'kaali_peeli'
  | 'auto_rickshaw'
  | 'best_bus'
  | 'press_van'
  | 'civilian_sedan';

export interface HelicopterRig {
  group: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  strobeMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
}

export interface SeaVesselRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  radarPivot?: THREE.Group;
}

export function createVipGarageVehicle(
  pack: VehicleAssetPack,
  variant: 'vip_suv' | 'cm_limo' | 'campaign_rath' | 'armored_apc',
  partyColor = '#F97316',
  isSoftwareGl = false
): VehicleRig {
  if (variant === 'vip_suv') {
    return createMumbaiPoliceThar(pack, 'vip_flagship', partyColor, isSoftwareGl);
  }

  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(variant === 'campaign_rath' ? 3.2 : 2.9, variant === 'campaign_rath' ? 7.0 : 6.0),
    new THREE.MeshBasicMaterial({ map: pack.shadowTex, transparent: true, depthWrite: false, opacity: 0.72 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const chromeMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.2, metalness: 0.9 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#14161A', roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#D1D5DB', roughness: 0.25, metalness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.8 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.28, metalness: 0.82 });
  const glassMat = isSoftwareGl
    ? new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.16, metalness: 0.65, transparent: true, opacity: 0.68 })
    : new THREE.MeshPhysicalMaterial({ color: '#0F172A', roughness: 0.08, metalness: 0.18, transparent: true, opacity: 0.56 });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#FEF9C3',
    emissive: '#FEF08A',
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#DC2626',
    emissive: '#EF4444',
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });

  const flagMat = new THREE.MeshStandardMaterial({ color: partyColor, roughness: 0.5, side: THREE.DoubleSide });
  const redLightMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B',
    emissive: '#F59E0B',
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const blueLightMat = new THREE.MeshStandardMaterial({
    color: '#3B82F6',
    emissive: '#3B82F6',
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });

  const seatedPoliceOccupants: THREE.Group[] = [];
  let seatedVipOccupant: THREE.Group | undefined;
  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  const dummyDoors: VehicleDoorPivots = {
    fl: new THREE.Group(),
    fr: new THREE.Group(),
    rl: new THREE.Group(),
    rr: new THREE.Group(),
  };

  if (variant === 'cm_limo') {
    // Sleek Beveled Extended-Wheelbase CM Armored Luxury Sedan
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: '#0B1120',
      roughness: 0.14,
      metalness: 0.65,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });

    const lowerBodyGeo = createSideExtrudedBody(
      [
        [-2.62, 0.36],
        [2.56, 0.34],
        [2.68, 0.64],
        [2.62, 0.96],
        [1.18, 1.12],
        [-1.95, 1.14],
        [-2.64, 1.02],
        [-2.68, 0.56],
      ],
      2.02,
      0.06,
      0.06
    );
    const lowerBody = new THREE.Mesh(lowerBodyGeo, bodyMat);
    lowerBody.castShadow = true;
    bodyPivot.add(lowerBody);

    const canopyGeo = createSideExtrudedBody(
      [
        [-1.98, 1.08],
        [1.16, 1.08],
        [0.42, 1.68],
        [-1.32, 1.68],
      ],
      1.78,
      0.05,
      0.05
    );
    const cabin = new THREE.Mesh(canopyGeo, glassMat);
    bodyPivot.add(cabin);

    const roofGeo = createSideExtrudedBody(
      [
        [-1.36, 1.66],
        [0.44, 1.66],
        [0.36, 1.75],
        [-1.26, 1.75],
      ],
      1.74,
      0.03,
      0.03
    );
    const roof = new THREE.Mesh(roofGeo, bodyMat);
    roof.castShadow = true;
    bodyPivot.add(roof);

    // Curved wheel-well arch flares + rocker skirts + side mirrors + flush chrome door handles
    [
      [-0.99, 1.68],
      [0.99, 1.68],
      [-0.99, -1.65],
      [0.99, -1.65],
    ].forEach(([fx, fz]) => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.065, 8, 16, Math.PI), bodyMat);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(fx, 0.42, fz);
      bodyPivot.add(arch);
    });

    [-1.02, 1.02].forEach((sx) => {
      const chromeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.05, 4.95), chromeMat);
      chromeTrim.position.set(sx, 1.02, -0.05);
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 2.5), trimMat);
      skirt.position.set(sx, 0.36, 0.02);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.13), bodyMat);
      mirror.position.set(sx * 1.11, 1.18, 0.85);
      const hFront = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.18), chromeMat);
      hFront.position.set(sx * 1.01, 0.94, 0.25);
      const hRear = hFront.clone();
      hRear.position.z = -0.88;
      bodyPivot.add(chromeTrim, skirt, mirror, hFront, hRear);
    });

    // Multi-slat Luxury Vertical-Bar Chrome Grille & Front Air Dam
    const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.44, 0.09), trimMat);
    grilleFrame.position.set(0, 0.74, 2.66);
    bodyPivot.add(grilleFrame);
    for (let g = -5; g <= 5; g++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.38, 0.11), chromeMat);
      bar.position.set(g * 0.095, 0.74, 2.67);
      bodyPivot.add(bar);
    }
    const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.08, 0.18), chromeMat);
    frontSplitter.position.set(0, 0.38, 2.66);
    bodyPivot.add(frontSplitter);

    // Multi-element LED Headlights & Wrap-Around Taillights + Quad Chrome Exhausts
    [-0.76, 0.76].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.07), headlightMat);
      hl.position.set(hx, 0.82, 2.66);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.07), tailMat);
      tl.position.set(hx, 0.86, -2.67);
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 10), chromeMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(hx * 0.85, 0.39, -2.68);
      bodyPivot.add(hl, tl, exhaust);
    });
    const tailLightBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.045, 0.05), tailMat);
    tailLightBar.position.set(0, 0.88, -2.68);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), bodyMat);
    fin.position.set(0, 1.81, -0.95);
    bodyPivot.add(tailLightBar, fin);

    // Bonnet Party Flag + Amber VIP Beacon
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.56, 8), chromeMat);
    mast.position.set(0.82, 1.48, 2.28);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.22), flagMat);
    flag.rotation.y = Math.PI / 2;
    flag.position.set(0.82, 1.66, 2.1);
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.11, 12), redLightMat);
    beacon.position.set(0, 1.82, 0.25);
    bodyPivot.add(mast, flag, beacon);

    // Hinged Side Doors for realistic boarding
    const makeLimoDoor = (x: number, z: number, hingeZ: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.78, hingeZ);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.66, 1.08), bodyMat);
      door.position.set(0, 0, z - hingeZ);
      pivot.add(door);
      bodyPivot.add(pivot);
      return pivot;
    };
    dummyDoors.fl = makeLimoDoor(-1.01, 0.42, 0.96);
    dummyDoors.fr = makeLimoDoor(1.01, 0.42, 0.96);
    dummyDoors.rl = makeLimoDoor(-1.01, -0.72, -0.18);
    dummyDoors.rr = makeLimoDoor(1.01, -0.72, -0.18);

    const driver = createSeatedOccupant('police', '#B87A4B', pack.kurtaTex, pack.uniformTex, true);
    driver.position.set(-0.44, 0.84, 0.32);
    driver.visible = false;
    bodyPivot.add(driver);
    seatedPoliceOccupants.push(driver);

    const vipSeat = createSeatedOccupant('vip_leader', '#D4A373', pack.kurtaTex, pack.uniformTex, false);
    vipSeat.position.set(0.42, 0.85, -0.68);
    vipSeat.visible = false;
    bodyPivot.add(vipSeat);
    seatedVipOccupant = vipSeat;

    const wheelCoords: [number, number, boolean][] = [
      [-0.98, 1.68, true],
      [0.98, 1.68, true],
      [-0.98, -1.65, false],
      [0.98, -1.65, false],
    ];
    wheelCoords.forEach(([wx, wz, isFront]) => {
      const sp = new THREE.Group();
      sp.position.set(wx, 0.42, wz);
      const w = createWheel(tireMat, rimMat, chromeMat);
      sp.add(w);
      group.add(sp);
      wheels.push(w);
      if (isFront) frontSteerPivots.push(sp);
    });
  } else if (variant === 'campaign_rath') {
    // Maharally Open-Top Party Campaign Bus / Rath with sculpted aerodynamic coach fascia
    const busMainMat = new THREE.MeshPhysicalMaterial({
      color: '#F8FAFC',
      roughness: 0.22,
      metalness: 0.16,
      clearcoat: 0.82,
    });
    const rathAccentMat = flagMat;

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.32, 6.2), trimMat);
    chassis.position.set(0, 0.56, 0);
    chassis.castShadow = true;
    bodyPivot.add(chassis);

    const busHullGeo = createSideExtrudedBody(
      [
        [-3.05, 0.68],
        [2.95, 0.65],
        [3.08, 1.25],
        [2.88, 2.38],
        [-3.02, 2.38],
      ],
      2.34,
      0.06,
      0.06
    );
    const lowerBody = new THREE.Mesh(busHullGeo, busMainMat);
    lowerBody.castShadow = true;
    bodyPivot.add(lowerBody);

    // Bold Party-Colored Rally Wraps + Side Window Bays + Mirrors
    [-1.18, 1.18].forEach((sx) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 5.7), rathAccentMat);
      band.position.set(sx, 1.18, 0);
      const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 5.8), goldMat);
      goldTrim.position.set(sx, 1.62, 0);
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, 4.9), glassMat);
      sideGlass.position.set(sx, 1.98, -0.1);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.12), trimMat);
      mirror.position.set(sx * 1.1, 1.9, 2.98);
      bodyPivot.add(band, goldTrim, sideGlass, mirror);
    });

    // Panoramic Sloped Front Windshield + Wipers + Destination LED
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.92, 0.08), glassMat);
    windshield.position.set(0, 1.82, 2.99);
    windshield.rotation.x = -0.16;
    const ledSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.2, 0.06),
      new THREE.MeshBasicMaterial({ color: '#F59E0B' })
    );
    ledSign.position.set(0, 2.32, 2.9);
    bodyPivot.add(windshield, ledSign);

    const chromeBumper = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.22, 0.22), chromeMat);
    chromeBumper.position.set(0, 0.62, 3.08);
    bodyPivot.add(chromeBumper);

    // Upper VIP Open-Air Campaign Deck with Gold Guardrails & Loudhailer Horns
    const deckFloor = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.16, 4.3), goldMat);
    deckFloor.position.set(0, 2.42, -0.45);
    bodyPivot.add(deckFloor);

    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.08), goldMat);
    frontRail.position.set(0, 2.75, 1.65);
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.08), goldMat);
    backRail.position.set(0, 2.75, -2.55);
    [-1.08, 1.08].forEach((rx) => {
      const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 4.2), goldMat);
      sideRail.position.set(rx, 2.75, -0.45);
      bodyPivot.add(sideRail);
    });
    bodyPivot.add(frontRail, backRail);

    [-0.65, 0.65].forEach((mx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 12), chromeMat);
      horn.rotation.x = Math.PI / 2;
      horn.position.set(mx, 2.66, 2.45);
      bodyPivot.add(horn);
    });

    const flagMast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 8), chromeMat);
    flagMast.position.set(0, 3.1, -2.52);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.5), flagMat);
    flag.rotation.y = Math.PI / 2;
    flag.position.set(0, 3.5, -2.95);
    bodyPivot.add(flagMast, flag);

    [-0.82, 0.82].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.06), headlightMat);
      hl.position.set(hx, 0.92, 3.06);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.06), tailMat);
      tl.position.set(hx, 0.98, -3.06);
      bodyPivot.add(hl, tl);
    });

    const driver = createSeatedOccupant('police', '#B87A4B', pack.kurtaTex, pack.uniformTex, true);
    driver.position.set(-0.52, 1.08, 2.1);
    driver.visible = false;
    bodyPivot.add(driver);
    seatedPoliceOccupants.push(driver);

    const vipStand = createSeatedOccupant('vip_leader', '#D4A373', pack.kurtaTex, pack.uniformTex, false);
    vipStand.position.set(0, 2.52, 0.95);
    vipStand.visible = false;
    bodyPivot.add(vipStand);
    seatedVipOccupant = vipStand;

    const wheelCoords: [number, number, boolean][] = [
      [-1.12, 1.95, true],
      [1.12, 1.95, true],
      [-1.12, -1.85, false],
      [1.12, -1.85, false],
    ];
    wheelCoords.forEach(([wx, wz, isFront]) => {
      const sp = new THREE.Group();
      sp.position.set(wx, 0.45, wz);
      const w = createWheel(tireMat, rimMat, chromeMat);
      sp.add(w);
      group.add(sp);
      wheels.push(w);
      if (isFront) frontSteerPivots.push(sp);
    });
  } else {
    // Z+ Bulletproof Armored Command APC with faceted ballistic armor silhouette
    const armorMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.44,
      metalness: 0.52,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.36,
      metalness: 0.72,
    });

    const apcGeo = createSideExtrudedBody(
      [
        [-2.62, 0.62],
        [2.56, 0.62],
        [2.68, 1.15],
        [1.92, 1.62],
        [1.25, 2.28],
        [-2.35, 2.28],
        [-2.64, 1.48],
      ],
      2.32,
      0.05,
      0.05
    );
    const hull = new THREE.Mesh(apcGeo, armorMat);
    hull.castShadow = true;
    bodyPivot.add(hull);

    // Armored Viewport Windshield + Side Observation Slits & Ballistic Armor Skirts
    const visorGlass = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.34, 0.08), glassMat);
    visorGlass.position.set(0, 1.88, 1.62);
    visorGlass.rotation.x = -0.32;
    bodyPivot.add(visorGlass);

    [-1.18, 1.18].forEach((sx) => {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 4.6), steelMat);
      skirt.position.set(sx, 0.92, -0.05);
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.55), glassMat);
      slit.position.set(sx, 1.84, 0.35);
      const slit2 = slit.clone();
      slit2.position.z = -0.95;
      bodyPivot.add(skirt, slit, slit2);
    });

    // Heavy Bullbar + Roof Radar / Beacon Bar + Dual Comms Antennas
    const bullbar = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.62, 0.22), trimMat);
    bullbar.position.set(0, 0.85, 2.7);
    const roofPod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.24, 12), trimMat);
    roofPod.position.set(0, 2.42, -0.2);
    const blueBar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.22), blueLightMat);
    blueBar.position.set(-0.45, 2.38, 0.9);
    const redBar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.22), redLightMat);
    redBar.position.set(0.45, 2.38, 0.9);
    [-0.85, 0.85].forEach((ax) => {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 1.15, 6), trimMat);
      ant.position.set(ax, 2.85, -2.1);
      bodyPivot.add(ant);
    });
    bodyPivot.add(bullbar, roofPod, blueBar, redBar);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 8), chromeMat);
    mast.position.set(0.95, 1.9, 2.15);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.24), flagMat);
    flag.rotation.y = Math.PI / 2;
    flag.position.set(0.95, 2.1, 1.95);
    bodyPivot.add(mast, flag);

    [-0.85, 0.85].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.06), headlightMat);
      hl.position.set(hx, 1.05, 2.68);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.06), tailMat);
      tl.position.set(hx, 1.05, -2.68);
      bodyPivot.add(hl, tl);
    });

    const driver = createSeatedOccupant('police', '#B87A4B', pack.kurtaTex, pack.uniformTex, true);
    driver.position.set(-0.48, 1.25, 0.55);
    driver.visible = false;
    bodyPivot.add(driver);
    seatedPoliceOccupants.push(driver);

    const vipSeat = createSeatedOccupant('vip_leader', '#D4A373', pack.kurtaTex, pack.uniformTex, false);
    vipSeat.position.set(0, 1.25, -0.85);
    vipSeat.visible = false;
    bodyPivot.add(vipSeat);
    seatedVipOccupant = vipSeat;

    const wheelCoords: [number, number, boolean][] = [
      [-1.16, 1.75, true],
      [1.16, 1.75, true],
      [-1.16, -0.45, false],
      [1.16, -0.45, false],
      [-1.16, -1.95, false],
      [1.16, -1.95, false],
    ];
    wheelCoords.forEach(([wx, wz, isFront]) => {
      const sp = new THREE.Group();
      sp.position.set(wx, 0.45, wz);
      const w = createWheel(tireMat, rimMat, chromeMat);
      sp.add(w);
      group.add(sp);
      wheels.push(w);
      if (isFront) frontSteerPivots.push(sp);
    });
  }

  return {
    group,
    bodyPivot,
    wheels,
    frontSteerPivots,
    doorPivots: dummyDoors,
    doorOpenAngle: 0,
    redLightMat,
    blueLightMat,
    flagMat,
    seatedVipOccupant,
    seatedPoliceOccupants,
    isPolice: variant === 'armored_apc',
  };
}

export function createMumbaiTrafficVehicle(
  pack: VehicleAssetPack,
  kind: TrafficVehicleKind,
  bodyHex = '#1D4ED8',
  bestBusTex?: THREE.CanvasTexture,
  pressVanTex?: THREE.CanvasTexture
): VehicleRig {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const tireMat = new THREE.MeshStandardMaterial({ color: '#17191C', roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.3, metalness: 0.8 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.22, metalness: 0.88 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.14, metalness: 0.65 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.34, metalness: 0.12 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#FEF9C3',
    emissive: '#FDE047',
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#DC2626',
    emissive: '#EF4444',
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(kind === 'auto_rickshaw' ? 1.85 : 2.65, kind === 'best_bus' ? 6.8 : kind === 'auto_rickshaw' ? 2.8 : 4.5),
    new THREE.MeshBasicMaterial({ map: pack.shadowTex, transparent: true, depthWrite: false, opacity: 0.65 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  if (kind === 'kaali_peeli') {
    const blackBody = new THREE.MeshPhysicalMaterial({
      color: '#111827',
      roughness: 0.2,
      metalness: 0.45,
      clearcoat: 0.85,
    });
    const hullGeo = createSideExtrudedBody(
      [
        [-2.04, 0.34],
        [2.02, 0.34],
        [2.06, 0.72],
        [1.94, 0.92],
        [0.98, 0.96],
        [-1.65, 0.96],
        [-2.04, 0.84],
      ],
      1.74,
      0.05,
      0.05
    );
    const hull = new THREE.Mesh(hullGeo, blackBody);
    hull.castShadow = true;

    const cabinGeo = createSideExtrudedBody(
      [
        [-1.42, 0.92],
        [0.96, 0.92],
        [0.44, 1.44],
        [-0.95, 1.44],
      ],
      1.54,
      0.04,
      0.04
    );
    const cabin = new THREE.Mesh(cabinGeo, glassMat);
    const yellowRoof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.11, 1.45), yellowMat);
    yellowRoof.position.set(0, 1.46, -0.24);
    const taxiSign = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.2), headlightMat);
    taxiSign.position.set(0, 1.58, 0.08);
    const hoodYellow = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.05, 0.92), yellowMat);
    hoodYellow.position.set(0, 0.95, 1.44);
    const frontBump = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 0.16), chromeMat);
    frontBump.position.set(0, 0.42, 2.08);
    const rearBump = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 0.16), chromeMat);
    rearBump.position.set(0, 0.42, -2.08);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.24, 0.06), chromeMat);
    grille.position.set(0, 0.68, 2.06);
    bodyPivot.add(hull, cabin, yellowRoof, taxiSign, hoodYellow, frontBump, rearBump, grille);

    [-0.88, 0.88].forEach((mx) => {
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.1), blackBody);
      mir.position.set(mx, 1.04, 0.68);
      bodyPivot.add(mir);
    });

    [-0.62, 0.62].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12), headlightMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(hx, 0.68, 2.06);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), tailMat);
      tl.position.set(hx, 0.68, -2.06);
      bodyPivot.add(hl, tl);
    });

    const wheelCoords: [number, number, boolean][] = [
      [-0.86, 1.32, true],
      [0.86, 1.32, true],
      [-0.86, -1.28, false],
      [0.86, -1.28, false],
    ];
    wheelCoords.forEach(([wx, wz, isFront]) => {
      const sp = new THREE.Group();
      sp.position.set(wx, 0.38, wz);
      const w = createWheel(tireMat, rimMat, chromeMat);
      w.scale.set(0.88, 0.88, 0.88);
      sp.add(w);
      group.add(sp);
      wheels.push(w);
      if (isFront) frontSteerPivots.push(sp);
    });
  } else if (kind === 'auto_rickshaw') {
    const rickBlack = new THREE.MeshPhysicalMaterial({
      color: '#18181B',
      roughness: 0.34,
      metalness: 0.32,
      clearcoat: 0.65,
    });
    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.64, 2.15), rickBlack);
    tub.position.set(0, 0.6, -0.05);
    tub.castShadow = true;

    const canopyGeo = createSideExtrudedBody(
      [
        [-1.12, 0.92],
        [0.72, 0.92],
        [0.58, 1.68],
        [-0.98, 1.66],
      ],
      1.36,
      0.04,
      0.04
    );
    const canopy = new THREE.Mesh(canopyGeo, yellowMat);
    canopy.castShadow = true;

    const cowlGeo = createSideExtrudedBody(
      [
        [0.65, 0.42],
        [1.22, 0.48],
        [1.26, 0.88],
        [0.82, 1.18],
        [0.58, 1.15],
      ],
      1.04,
      0.05,
      0.05
    );
    const frontShield = new THREE.Mesh(cowlGeo, rickBlack);
    const yellowTrim = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 0.08), yellowMat);
    yellowTrim.position.set(0, 0.64, 1.24);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.46, 0.06), glassMat);
    glass.position.set(0, 1.38, 0.72);
    glass.rotation.x = -0.22;
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.75, 8), chromeMat);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 1.06, 0.84);
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.84, 1.27);
    const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.06), tailMat);
    tlL.position.set(-0.48, 0.68, -1.14);
    const tlR = tlL.clone();
    tlR.position.x = 0.48;
    bodyPivot.add(tub, canopy, frontShield, yellowTrim, glass, handleBar, hl, tlL, tlR);

    const wheelCoords: [number, number, boolean][] = [
      [0, 0.98, true],
      [-0.68, -0.78, false],
      [0.68, -0.78, false],
    ];
    wheelCoords.forEach(([wx, wz, isFront]) => {
      const sp = new THREE.Group();
      sp.position.set(wx, 0.3, wz);
      const w = createWheel(tireMat, rimMat, chromeMat);
      w.scale.set(0.68, 0.68, 0.68);
      sp.add(w);
      group.add(sp);
      wheels.push(w);
      if (isFront) frontSteerPivots.push(sp);
    });
  } else if (kind === 'best_bus') {
    const redMat = new THREE.MeshPhysicalMaterial({
      color: '#DC2626',
      roughness: 0.24,
      metalness: 0.18,
      clearcoat: 0.8,
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.42 });
    const busGeo = createSideExtrudedBody(
      [
        [-3.08, 0.48],
        [3.04, 0.46],
        [3.12, 1.2],
        [2.98, 3.45],
        [-3.08, 3.45],
      ],
      2.3,
      0.06,
      0.06
    );
    const busBody = new THREE.Mesh(busGeo, redMat);
    busBody.castShadow = true;
    const deckBand = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.18, 6.18), whiteMat);
    deckBand.position.set(0, 1.98, 0);
    const lowerWin = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.66, 5.4), glassMat);
    lowerWin.position.set(0, 1.48, 0.1);
    const upperWin = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.68, 5.4), glassMat);
    upperWin.position.set(0, 2.66, 0.1);
    const frontBump = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.24, 0.16), trimMat);
    frontBump.position.set(0, 0.56, 3.12);
    const routeBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 0.36),
      bestBusTex
        ? new THREE.MeshBasicMaterial({ map: bestBusTex })
        : new THREE.MeshBasicMaterial({ color: '#FACC15' })
    );
    routeBoard.position.set(0, 3.22, 3.06);
    bodyPivot.add(busBody, deckBand, lowerWin, upperWin, frontBump, routeBoard);

    [-0.82, 0.82].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.06), headlightMat);
      hl.position.set(hx, 0.82, 3.12);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.06), tailMat);
      tl.position.set(hx, 0.88, -3.12);
      bodyPivot.add(hl, tl);
    });

    const wheelCoords: [number, number, boolean][] = [
      [-1.08, 1.92, true],
      [1.08, 1.92, true],
      [-1.08, -1.85, false],
      [1.08, -1.85, false],
    ];
    wheelCoords.forEach(([wx, wz, isFront]) => {
      const sp = new THREE.Group();
      sp.position.set(wx, 0.46, wz);
      const w = createWheel(tireMat, rimMat, chromeMat);
      sp.add(w);
      group.add(sp);
      wheels.push(w);
      if (isFront) frontSteerPivots.push(sp);
    });
  } else if (kind === 'press_van') {
    const vanMat = pressVanTex
      ? new THREE.MeshPhysicalMaterial({ map: pressVanTex, roughness: 0.3, metalness: 0.16, clearcoat: 0.65 })
      : new THREE.MeshPhysicalMaterial({ color: '#F8FAFC', roughness: 0.3, clearcoat: 0.65 });
    const vanGeo = createSideExtrudedBody(
      [
        [-2.38, 0.44],
        [2.12, 0.42],
        [2.28, 0.98],
        [1.76, 1.98],
        [-2.35, 2.02],
      ],
      2.0,
      0.05,
      0.05
    );
    const vanBox = new THREE.Mesh(vanGeo, vanMat);
    vanBox.castShadow = true;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.65, 0.08), glassMat);
    windshield.position.set(0, 1.48, 2.04);
    windshield.rotation.x = -0.32;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.65, 8), chromeMat);
    mast.position.set(0, 2.38, -0.8);
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.26, 14, 1, true), chromeMat);
    dish.rotation.x = Math.PI * 0.72;
    dish.position.set(0, 2.75, -0.75);
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.12, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: '#EF4444', emissive: '#EF4444', emissiveIntensity: 1.4 })
    );
    beacon.position.set(0, 2.12, 1.2);
    bodyPivot.add(vanBox, windshield, mast, dish, beacon);

    [-0.72, 0.72].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.06), headlightMat);
      hl.position.set(hx, 0.78, 2.26);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.06), tailMat);
      tl.position.set(hx, 0.82, -2.4);
      bodyPivot.add(hl, tl);
    });

    const wheelCoords: [number, number, boolean][] = [
      [-0.96, 1.45, true],
      [0.96, 1.45, true],
      [-0.96, -1.42, false],
      [0.96, -1.42, false],
    ];
    wheelCoords.forEach(([wx, wz, isFront]) => {
      const sp = new THREE.Group();
      sp.position.set(wx, 0.4, wz);
      const w = createWheel(tireMat, rimMat, chromeMat);
      w.scale.set(0.92, 0.92, 0.92);
      sp.add(w);
      group.add(sp);
      wheels.push(w);
      if (isFront) frontSteerPivots.push(sp);
    });
  } else {
    // Sculpted Modern Civilian Mumbai Sedan
    const paintMat = new THREE.MeshPhysicalMaterial({
      color: bodyHex,
      roughness: 0.18,
      metalness: 0.52,
      clearcoat: 0.95,
      clearcoatRoughness: 0.07,
    });
    const sedanGeo = createSideExtrudedBody(
      [
        [-2.12, 0.34],
        [2.08, 0.32],
        [2.16, 0.62],
        [2.05, 0.88],
        [0.95, 0.98],
        [-1.65, 0.98],
        [-2.12, 0.88],
      ],
      1.82,
      0.055,
      0.055
    );
    const hull = new THREE.Mesh(sedanGeo, paintMat);
    hull.castShadow = true;

    const cabinGeo = createSideExtrudedBody(
      [
        [-1.48, 0.94],
        [0.96, 0.94],
        [0.34, 1.44],
        [-0.98, 1.44],
      ],
      1.58,
      0.04,
      0.04
    );
    const cabin = new THREE.Mesh(cabinGeo, glassMat);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 1.35), paintMat);
    roof.position.set(0, 1.45, -0.3);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.24, 0.06), trimMat);
    grille.position.set(0, 0.64, 2.15);
    const frontLip = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.08, 0.12), trimMat);
    frontLip.position.set(0, 0.36, 2.14);
    bodyPivot.add(hull, cabin, roof, grille, frontLip);

    [-0.92, 0.92].forEach((mx) => {
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.1), paintMat);
      mir.position.set(mx, 1.04, 0.68);
      bodyPivot.add(mir);
    });

    [-0.65, 0.65].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.06), headlightMat);
      hl.position.set(hx, 0.68, 2.14);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.06), tailMat);
      tl.position.set(hx, 0.72, -2.14);
      bodyPivot.add(hl, tl);
    });

    const wheelCoords: [number, number, boolean][] = [
      [-0.88, 1.35, true],
      [0.88, 1.35, true],
      [-0.88, -1.32, false],
      [0.88, -1.32, false],
    ];
    wheelCoords.forEach(([wx, wz, isFront]) => {
      const sp = new THREE.Group();
      sp.position.set(wx, 0.38, wz);
      const w = createWheel(tireMat, rimMat, chromeMat);
      w.scale.set(0.88, 0.88, 0.88);
      sp.add(w);
      group.add(sp);
      wheels.push(w);
      if (isFront) frontSteerPivots.push(sp);
    });
  }

  return {
    group,
    bodyPivot,
    wheels,
    frontSteerPivots,
    doorPivots: {
      fl: new THREE.Group(),
      fr: new THREE.Group(),
      rl: new THREE.Group(),
      rr: new THREE.Group(),
    },
    doorOpenAngle: 0,
    seatedPoliceOccupants: [],
    isPolice: false,
  };
}

export function createMumbaiSeaVessel(variant: 'ferry' | 'coast_guard'): SeaVesselRig {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const isFerry = variant === 'ferry';
  const hullMat = new THREE.MeshStandardMaterial({
    color: isFerry ? '#F8FAFC' : '#475569',
    roughness: 0.42,
    metalness: 0.22,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: isFerry ? '#0284C7' : '#EA580C',
    roughness: 0.38,
  });
  const cabinMat = new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.14, metalness: 0.75 });
  const wakeMat = new THREE.MeshBasicMaterial({ color: '#E0F2FE', transparent: true, opacity: 0.45 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.6, 13.5), hullMat);
  hull.position.set(0, 0.4, 0);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(2.3, 4.0, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1.35, 1, 0.55);
  bow.position.set(0, 0.45, 8.2);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.42, 13.2), stripeMat);
  stripe.position.set(0, 0.95, 0);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.8, 7.8), cabinMat);
  cabin.position.set(0, 2.0, -0.5);
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.65, 7.2), glassMat);
  winBand.position.set(0, 2.18, -0.4);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 3.2), cabinMat);
  bridge.position.set(0, 3.45, 0.8);
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 7.0), wakeMat);
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0, 0.05, -9.2);

  bodyPivot.add(hull, bow, stripe, cabin, winBand, bridge, wake);

  let radarPivot: THREE.Group | undefined;
  if (!isFerry) {
    radarPivot = new THREE.Group();
    radarPivot.position.set(0, 4.35, 0.8);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.65, 8), hullMat);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.16), stripeMat);
    bar.position.y = 0.35;
    radarPivot.add(mast, bar);
    bodyPivot.add(radarPivot);
  }

  return { group, bodyPivot, radarPivot };
}

export function createMumbaiHelicopter(partyColor = '#F97316'): HelicopterRig {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: '#F8FAFC',
    roughness: 0.22,
    metalness: 0.25,
    clearcoat: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: partyColor,
    roughness: 0.35,
    metalness: 0.22,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.38, metalness: 0.78 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0F172A',
    roughness: 0.1,
    metalness: 0.65,
    transparent: true,
    opacity: 0.75,
  });
  const strobeMat = new THREE.MeshStandardMaterial({
    color: '#EF4444',
    emissive: '#EF4444',
    emissiveIntensity: 1.8,
  });

  // Fuselage Cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.55, 4.2), bodyMat);
  cabin.position.set(0, 1.35, 0.4);
  cabin.castShadow = true;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.08, 14, 12), glassMat);
  nose.scale.set(0.95, 0.75, 1.2);
  nose.position.set(0, 1.32, 2.35);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.35, 4.1), accentMat);
  stripe.position.set(0, 1.05, 0.4);
  const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 4.6), bodyMat);
  tailBoom.position.set(0, 1.52, -3.5);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.35, 0.85), accentMat);
  tailFin.position.set(0, 2.1, -5.5);
  tailFin.rotation.x = -0.25;
  group.add(cabin, nose, stripe, tailBoom, tailFin);

  // Landing Skids
  [-1.05, 1.05].forEach((sx) => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 8), metalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, 0.1, 0.4);
    const strutF = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.9, 6), metalMat);
    strutF.position.set(sx * 0.85, 0.48, 1.4);
    strutF.rotation.z = sx > 0 ? 0.3 : -0.3;
    const strutR = strutF.clone();
    strutR.position.z = -0.6;
    group.add(skid, strutF, strutR);
  });

  // Strobe Nav Beacon
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), strobeMat);
  beacon.position.set(0, 2.75, -5.6);
  group.add(beacon);

  // 4-Blade Main Rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 2.45, 0.4);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.45, 10), metalMat);
  mainRotor.add(hub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 4.6), metalMat);
    blade.rotation.y = (i / 4) * Math.PI * 2;
    blade.position.set(Math.sin(blade.rotation.y) * 2.3, 0.12, Math.cos(blade.rotation.y) * 2.3);
    mainRotor.add(blade);
  }
  group.add(mainRotor);

  // Tail Rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.22, 2.2, -5.55);
  for (let i = 0; i < 2; i++) {
    const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.35, 0.16), metalMat);
    tBlade.rotation.x = i * (Math.PI / 2);
    tailRotor.add(tBlade);
  }
  group.add(tailRotor);

  return { group, mainRotor, tailRotor, strobeMat, accentMat };
}
