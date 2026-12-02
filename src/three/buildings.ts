import * as THREE from 'three';
import {
  createFacadeTexture,
  createLandmarkSignTexture,
  createPartyBannerTexture,
  createWarRoomScreenTexture,
} from './textures';

export interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface InteractiveZonePoint {
  id: string;
  position: THREE.Vector3;
  radius: number;
  label: string;
  subtitle: string;
  actionType:
    | 'enter_hq'
    | 'exit_hq'
    | 'open_party'
    | 'open_alliance'
    | 'open_campaign'
    | 'open_counting'
    | 'open_government'
    | 'open_bmc'
    | 'open_manifesto';
  roomName?: string;
}

export interface CityBuildResult {
  cityGroup: THREE.Group;
  colliders: BuildingCollider[];
  zones: InteractiveZonePoint[];
  clickableMeshes: THREE.Object3D[];
  partyBannerMat: THREE.MeshStandardMaterial;
  partyTrimMat: THREE.MeshStandardMaterial;
  seaMaterial: THREE.MeshStandardMaterial;
  seaUniforms: { uTime: { value: number } };
}

function addCollider(colliders: BuildingCollider[], cx: number, cz: number, halfW: number, halfD: number) {
  colliders.push({
    minX: cx - halfW,
    maxX: cx + halfW,
    minZ: cz - halfD,
    maxZ: cz + halfD,
  });
}

function createBeaconRing(color: string): THREE.Mesh {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 1.95, 32),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  return ring;
}

export function buildMumbaiCivicDistrict(
  maxAniso: number,
  partyShortName: string,
  partyFullName: string,
  primaryColor: string,
  secondaryColor: string,
  pavementTex: THREE.CanvasTexture,
  asphaltTex: THREE.CanvasTexture
): CityBuildResult {
  const cityGroup = new THREE.Group();
  const colliders: BuildingCollider[] = [];
  const zones: InteractiveZonePoint[] = [];
  const clickableMeshes: THREE.Object3D[] = [];

  // 1. Continuous Ground & Coastal Marine Drive Base
  const groundMat = new THREE.MeshStandardMaterial({
    map: pavementTex,
    color: '#D6D1C7',
    roughness: 0.88,
    metalness: 0.04,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  cityGroup.add(ground);

  // Arabian Sea to the West (x < -46)
  const seaUniforms = { uTime: { value: 0 } };
  const seaMat = new THREE.MeshStandardMaterial({
    color: '#0D4F6B',
    roughness: 0.22,
    metalness: 0.65,
  });
  seaMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = seaUniforms.uTime;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nuniform float uTime;'
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       transformed.z += sin(transformed.x * 0.22 + uTime * 1.4) * 0.22 + cos(transformed.y * 0.18 + uTime * 1.1) * 0.18;`
    );
  };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(240, 360, 48, 48), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-165, -0.35, 0);
  sea.receiveShadow = true;
  cityGroup.add(sea);

  // Marine Drive Curved-Feel Promenade Wall & Tetrapods
  const promenadeMat = new THREE.MeshStandardMaterial({ color: '#A8A29E', roughness: 0.78, metalness: 0.05 });
  const seaWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.35, 220), promenadeMat);
  seaWall.position.set(-45, 0.55, 0);
  seaWall.castShadow = true;
  seaWall.receiveShadow = true;
  cityGroup.add(seaWall);
  addCollider(colliders, -45, 0, 2.2, 110);

  // Marine Drive Boulevard & Cross Streets (elevated y=0.025 to prevent z-fighting)
  const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.82, metalness: 0.06 });
  const makeRoad = (x: number, z: number, w: number, d: number, rotY = 0) => {
    const texClone = asphaltTex.clone();
    texClone.needsUpdate = true;
    texClone.repeat.set(1, Math.max(1, Math.round(d / 16)));
    const m = new THREE.MeshStandardMaterial({ map: texClone, roughness: 0.82, metalness: 0.06 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = rotY;
    mesh.position.set(x, 0.025, z);
    mesh.receiveShadow = true;
    cityGroup.add(mesh);
  };
  void roadMat;

  // Main North-South Marine Drive & Civic Avenue
  makeRoad(-34, 0, 11, 200);
  makeRoad(0, 0, 10, 170);
  makeRoad(38, 0, 10, 170);
  // East-West Cross Streets
  makeRoad(10, -34, 96, 10, Math.PI / 2);
  makeRoad(10, 26, 96, 10, Math.PI / 2);

  // =========================================================
  // 2. VIDHAN BHAVAN (Maharashtra Assembly) at (x: -17, z: -18)
  // =========================================================
  const vidhan = new THREE.Group();
  vidhan.position.set(-17, 0, -18);
  const marbleMat = new THREE.MeshStandardMaterial({ color: '#F1EFEA', roughness: 0.45, metalness: 0.08 });
  const sandstoneTrim = new THREE.MeshStandardMaterial({ color: '#C29B61', roughness: 0.65, metalness: 0.1 });
  const domeMat = new THREE.MeshStandardMaterial({ color: '#E2DDD3', roughness: 0.35, metalness: 0.15 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.25, metalness: 0.85 });

  const vbPlinth = new THREE.Mesh(new THREE.BoxGeometry(20, 1.4, 16), sandstoneTrim);
  vbPlinth.position.y = 0.7;
  vbPlinth.castShadow = true;
  vbPlinth.receiveShadow = true;
  vidhan.add(vbPlinth);

  const vbFacadeTex = createFacadeTexture('#F3EFE6', '#1E3A5F', '#D4CBB8', 4, 8, maxAniso);
  const vbWingMat = new THREE.MeshStandardMaterial({ map: vbFacadeTex, roughness: 0.55, metalness: 0.06 });
  const vbMain = new THREE.Mesh(new THREE.BoxGeometry(17, 7.5, 13), vbWingMat);
  vbMain.position.y = 5.15;
  vbMain.castShadow = true;
  vidhan.add(vbMain);

  // Cylindrical Assembly Chamber & Grand Dome
  const vbDrum = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.5, 3.2, 24), marbleMat);
  vbDrum.position.y = 10.4;
  vbDrum.castShadow = true;
  vidhan.add(vbDrum);

  const vbDome = new THREE.Mesh(new THREE.SphereGeometry(5.0, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), domeMat);
  vbDome.position.y = 11.9;
  vbDome.castShadow = true;
  vidhan.add(vbDome);

  const vbSpire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 12), goldMat);
  vbSpire.position.y = 17.8;
  vidhan.add(vbSpire);

  // Portico Columns
  for (let i = -3; i <= 3; i++) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 7.2, 12), marbleMat);
    col.position.set(i * 2.1, 4.9, 7.1);
    col.castShadow = true;
    vidhan.add(col);
  }
  const vbSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 2.1),
    new THREE.MeshBasicMaterial({ map: createLandmarkSignTexture('VIDHAN BHAVAN', 'Maharashtra Legislature · Floor Test', '#F59E0B', maxAniso) })
  );
  vbSign.position.set(0, 9.6, 6.6);
  vidhan.add(vbSign);

  const vbBeacon = createBeaconRing('#F59E0B');
  vbBeacon.position.set(0, 0.06, 9.6);
  vidhan.add(vbBeacon);
  vidhan.userData.interactiveZoneId = 'zone_vidhan';
  clickableMeshes.push(vbMain, vbDome, vbBeacon);

  cityGroup.add(vidhan);
  addCollider(colliders, -17, -18, 10.2, 8.2);
  zones.push({
    id: 'zone_vidhan',
    position: new THREE.Vector3(-17, 0, -8.4),
    radius: 4.5,
    label: 'Vidhan Bhavan',
    subtitle: 'Enter Assembly Hall (CM, Floor Test & Cabinet)',
    actionType: 'open_government',
  });

  // =========================================================
  // 3. MANTRALAYA (State Secretariat) at (x: -17, z: 8)
  // =========================================================
  const mantralaya = new THREE.Group();
  mantralaya.position.set(-17, 0, 8);
  const manTex = createFacadeTexture('#D6D3CD', '#1E293B', '#94A3B8', 6, 8, maxAniso);
  const manBody = new THREE.Mesh(
    new THREE.BoxGeometry(18, 12.5, 11),
    new THREE.MeshStandardMaterial({ map: manTex, roughness: 0.6, metalness: 0.12 })
  );
  manBody.position.y = 6.25;
  manBody.castShadow = true;
  mantralaya.add(manBody);

  // Horizontal modernist canopies
  for (let y = 3; y <= 11; y += 2.6) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.35, 11.6), marbleMat);
    fin.position.y = y;
    mantralaya.add(fin);
  }
  const manCanopy = new THREE.Mesh(new THREE.BoxGeometry(7, 0.5, 3.6), sandstoneTrim);
  manCanopy.position.set(0, 3.2, 6.8);
  mantralaya.add(manCanopy);

  const manSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 2.1),
    new THREE.MeshBasicMaterial({ map: createLandmarkSignTexture('MANTRALAYA', 'State Secretariat & Ministries', '#0EA5E9', maxAniso) })
  );
  manSign.position.set(0, 5.2, 5.65);
  mantralaya.add(manSign);

  const manBeacon = createBeaconRing('#0EA5E9');
  manBeacon.position.set(0, 0.06, 8.2);
  mantralaya.add(manBeacon);
  clickableMeshes.push(manBody, manBeacon);
  cityGroup.add(mantralaya);
  addCollider(colliders, -17, 8, 9.4, 6);
  zones.push({
    id: 'zone_mantralaya',
    position: new THREE.Vector3(-17, 0, 16.2),
    radius: 4.2,
    label: 'Mantralaya Secretariat',
    subtitle: 'Manage Ministries, Budgets & Manifesto Policy',
    actionType: 'open_manifesto',
  });

  // =========================================================
  // 4. PARTY HEADQUARTERS (Dynamic Colors + Enterable!) at (x: 18, z: -16)
  // =========================================================
  const partyHq = new THREE.Group();
  partyHq.position.set(18, 0, -16);
  const partyTrimMat = new THREE.MeshStandardMaterial({ color: primaryColor, roughness: 0.42, metalness: 0.25 });
  const hqGlassMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.18, metalness: 0.72 });
  const hqStoneMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.55, metalness: 0.08 });

  const hqPlinth = new THREE.Mesh(new THREE.BoxGeometry(17, 0.9, 14), hqStoneMat);
  hqPlinth.position.y = 0.45;
  hqPlinth.receiveShadow = true;
  partyHq.add(hqPlinth);

  const hqFacade = createFacadeTexture('#F8FAFC', '#0F172A', primaryColor, 4, 6, maxAniso);
  const hqBody = new THREE.Mesh(
    new THREE.BoxGeometry(15, 9.2, 11.5),
    new THREE.MeshStandardMaterial({ map: hqFacade, roughness: 0.5, metalness: 0.12 })
  );
  hqBody.position.y = 5.5;
  hqBody.castShadow = true;
  partyHq.add(hqBody);

  // Party Colored Crown & Portico
  const hqCrown = new THREE.Mesh(new THREE.BoxGeometry(15.6, 1.1, 12.1), partyTrimMat);
  hqCrown.position.y = 10.4;
  partyHq.add(hqCrown);

  const hqDoors = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 0.3), hqGlassMat);
  hqDoors.position.set(0, 2.5, 5.85);
  partyHq.add(hqDoors);

  const partyBannerTex = createPartyBannerTexture(partyShortName, partyFullName, primaryColor, secondaryColor, maxAniso);
  const partyBannerMat = new THREE.MeshStandardMaterial({ map: partyBannerTex, roughness: 0.35, metalness: 0.1 });
  const hqBanner = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 3.1), partyBannerMat);
  hqBanner.position.set(0, 7.6, 5.82);
  partyHq.add(hqBanner);

  const hqBeacon = createBeaconRing('#10B981');
  hqBeacon.position.set(0, 0.06, 8.8);
  partyHq.add(hqBeacon);
  clickableMeshes.push(hqBody, hqDoors, hqBeacon);
  cityGroup.add(partyHq);
  addCollider(colliders, 18, -16, 8.2, 6.4);
  zones.push({
    id: 'zone_party_hq',
    position: new THREE.Vector3(18, 0, -7.2),
    radius: 4.4,
    label: `${partyShortName} Headquarters`,
    subtitle: 'Enter 3D Party HQ Interior (War Room, Office & Leaders)',
    actionType: 'enter_hq',
  });

  // =========================================================
  // 5. BMC HEADQUARTERS (Heritage Clock Tower) at (x: 18, z: 10)
  // =========================================================
  const bmc = new THREE.Group();
  bmc.position.set(18, 0, 10);
  const heritageStone = new THREE.MeshStandardMaterial({ color: '#C9A87C', roughness: 0.72, metalness: 0.06 });
  const heritageDark = new THREE.MeshStandardMaterial({ color: '#7C5E3C', roughness: 0.65, metalness: 0.08 });
  const bmcFacade = createFacadeTexture('#D2B48C', '#292524', '#85603F', 4, 7, maxAniso);

  const bmcBase = new THREE.Mesh(
    new THREE.BoxGeometry(17, 7.8, 12),
    new THREE.MeshStandardMaterial({ map: bmcFacade, roughness: 0.7, metalness: 0.06 })
  );
  bmcBase.position.y = 3.9;
  bmcBase.castShadow = true;
  bmc.add(bmcBase);

  // Central Clock Tower
  const bmcTower = new THREE.Mesh(new THREE.BoxGeometry(4.4, 15.5, 4.4), heritageStone);
  bmcTower.position.set(0, 7.75, 2.2);
  bmcTower.castShadow = true;
  bmc.add(bmcTower);

  const bmcDome = new THREE.Mesh(new THREE.SphereGeometry(2.3, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), heritageDark);
  bmcDome.position.set(0, 15.4, 2.2);
  bmc.add(bmcDome);

  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 20),
    new THREE.MeshBasicMaterial({ color: '#FEF3C7' })
  );
  clockFace.position.set(0, 13.2, 4.45);
  bmc.add(clockFace);

  // Corner turrets
  [-7.2, 7.2].forEach((tx) => {
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.35, 10.5, 12), heritageStone);
    turret.position.set(tx, 5.25, 5.2);
    turret.castShadow = true;
    bmc.add(turret);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.2, 12), heritageDark);
    cap.position.set(tx, 11.4, 5.2);
    bmc.add(cap);
  });

  const bmcSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 2.0),
    new THREE.MeshBasicMaterial({ map: createLandmarkSignTexture('BMC HEADQUARTERS', 'Mumbai Civic Wards & Mayor Election', '#EC4899', maxAniso) })
  );
  bmcSign.position.set(0, 5.6, 6.15);
  bmc.add(bmcSign);

  const bmcBeacon = createBeaconRing('#EC4899');
  bmcBeacon.position.set(0, 0.06, 8.8);
  bmc.add(bmcBeacon);
  clickableMeshes.push(bmcBase, bmcTower, bmcBeacon);
  cityGroup.add(bmc);
  addCollider(colliders, 18, 10, 8.8, 6.4);
  zones.push({
    id: 'zone_bmc',
    position: new THREE.Vector3(18, 0, 18.8),
    radius: 4.4,
    label: 'BMC Headquarters',
    subtitle: 'Manage Mumbai Wards, Mayor Vote & Standing Committee',
    actionType: 'open_bmc',
  });

  // =========================================================
  // 6. CSMT-INSPIRED RAILWAY STATION EXTERIOR at (x: 56, z: -12)
  // =========================================================
  const station = new THREE.Group();
  station.position.set(56, 0, -12);
  const stFacade = createFacadeTexture('#C79C72', '#1C1917', '#78350F', 3, 9, maxAniso);
  const stBody = new THREE.Mesh(
    new THREE.BoxGeometry(16, 9, 26),
    new THREE.MeshStandardMaterial({ map: stFacade, roughness: 0.72, metalness: 0.08 })
  );
  stBody.position.y = 4.5;
  stBody.castShadow = true;
  station.add(stBody);

  const stDome = new THREE.Mesh(new THREE.SphereGeometry(4.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), heritageDark);
  stDome.position.y = 9.2;
  station.add(stDome);

  const stSign = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 2.2),
    new THREE.MeshBasicMaterial({ map: createLandmarkSignTexture('MUMBAI CENTRAL TERMINUS', 'Commuter Hub & Public Outreach', '#14B8A6', maxAniso) })
  );
  stSign.rotation.y = -Math.PI / 2;
  stSign.position.set(-8.15, 6.2, 0);
  station.add(stSign);
  cityGroup.add(station);
  addCollider(colliders, 56, -12, 8.5, 13.5);

  // =========================================================
  // 7. AZAD MAIDAN PUBLIC MEETING & RALLY GROUND at (x: 20, z: 46)
  // =========================================================
  const maidan = new THREE.Group();
  maidan.position.set(20, 0, 46);
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 26),
    new THREE.MeshStandardMaterial({ color: '#3F7D44', roughness: 0.92, metalness: 0.02 })
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = 0.03;
  lawn.receiveShadow = true;
  maidan.add(lawn);

  // Rally Stage
  const stage = new THREE.Mesh(new THREE.BoxGeometry(12, 1.4, 6), new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6 }));
  stage.position.set(0, 0.7, -8);
  stage.castShadow = true;
  maidan.add(stage);

  const backdrop = new THREE.Mesh(new THREE.BoxGeometry(11.6, 4.2, 0.4), partyTrimMat);
  backdrop.position.set(0, 3.5, -10.8);
  maidan.add(backdrop);

  const lectern = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 0.8), sandstoneTrim);
  lectern.position.set(0, 2.05, -6);
  maidan.add(lectern);

  const maidanBeacon = createBeaconRing('#F97316');
  maidanBeacon.position.set(0, 0.07, -1.5);
  maidan.add(maidanBeacon);
  clickableMeshes.push(stage, backdrop, maidanBeacon);
  cityGroup.add(maidan);
  addCollider(colliders, 20, 38, 6.2, 3.2);
  zones.push({
    id: 'zone_maidan',
    position: new THREE.Vector3(20, 0, 44.5),
    radius: 5.0,
    label: 'Azad Maidan Rally Ground',
    subtitle: 'Launch Rallies, Speeches & Live Election Broadcast',
    actionType: 'open_campaign',
  });

  // =========================================================
  // 8. COMMERCIAL & RESIDENTIAL CITY BLOCKS + HORIZON SKYLINE
  // =========================================================
  const blockSpecs = [
    { x: 56, z: 20, w: 14, h: 16, d: 14, base: '#CBD5E1', win: '#1E293B' },
    { x: 56, z: 44, w: 14, h: 12, d: 16, base: '#E2E8F0', win: '#334155' },
    { x: -17, z: 46, w: 16, h: 11, d: 14, base: '#D6D3D1', win: '#1E293B' },
    { x: -17, z: -48, w: 18, h: 15, d: 14, base: '#CBD5E1', win: '#0F172A' },
    { x: 18, z: -48, w: 16, h: 19, d: 14, base: '#94A3B8', win: '#0F172A' },
    { x: 56, z: -48, w: 16, h: 22, d: 14, base: '#CBD5E1', win: '#1E293B' },
    // Distant background skyline
    { x: 92, z: -40, w: 18, h: 32, d: 18, base: '#64748B', win: '#0F172A' },
    { x: 92, z: 0, w: 18, h: 26, d: 20, base: '#475569', win: '#0F172A' },
    { x: 92, z: 42, w: 18, h: 28, d: 18, base: '#64748B', win: '#0F172A' },
    { x: 12, z: 86, w: 24, h: 24, d: 16, base: '#475569', win: '#0F172A' },
    { x: 50, z: 86, w: 22, h: 30, d: 16, base: '#64748B', win: '#0F172A' },
    { x: 12, z: -86, w: 22, h: 26, d: 16, base: '#475569', win: '#0F172A' },
  ];

  blockSpecs.forEach((b) => {
    const tex = createFacadeTexture(b.base, b.win, '#64748B', Math.max(3, Math.round(b.h / 3)), 5, maxAniso);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(b.w, b.h, b.d),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, metalness: 0.1 })
    );
    mesh.position.set(b.x, b.h / 2, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    cityGroup.add(mesh);
    if (Math.abs(b.x) < 75 && Math.abs(b.z) < 70) {
      addCollider(colliders, b.x, b.z, b.w / 2 + 0.4, b.d / 2 + 0.4);
    }
  });

  // =========================================================
  // 9. INSTANCED PALM TREES & STREET LAMPS (Performance-Safe)
  // =========================================================
  const treeCoords: [number, number][] = [];
  for (let z = -70; z <= 70; z += 14) {
    treeCoords.push([-41, z]); // Marine Drive palms
    if (Math.abs(z) > 10) treeCoords.push([-6, z]);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 4.8, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6B4F35', roughness: 0.9 });
  const crownGeo = new THREE.ConeGeometry(2.2, 1.8, 7);
  const crownMat = new THREE.MeshStandardMaterial({ color: '#2E6F40', roughness: 0.8 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();

  treeCoords.forEach(([tx, tz], i) => {
    const scale = 0.88 + ((i * 19) % 25) / 100;
    dummy.position.set(tx, 2.4 * scale, tz);
    dummy.scale.set(scale, scale, scale);
    dummy.rotation.y = i * 0.8;
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 5.1 * scale, tz);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
    cColor.setHSL(0.35 + ((i % 5) - 2) * 0.015, 0.45, 0.3 + (i % 3) * 0.03);
    crowns.setColorAt(i, cColor);
  });
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  trunks.castShadow = true;
  crowns.castShadow = true;
  cityGroup.add(trunks, crowns);

  // Street Lamps
  const lampCoords: [number, number][] = [];
  for (let z = -60; z <= 60; z += 20) {
    lampCoords.push([-28, z], [5.5, z], [32, z]);
  }
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.11, 4.5, 8);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1E293B', metalness: 0.7, roughness: 0.3 });
  const bulbGeo = new THREE.SphereGeometry(0.24, 8, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#FDE68A' });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCoords.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCoords.length);
  lampCoords.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 2.25, lz);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, 4.65, lz);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
  });
  poles.computeBoundingSphere();
  bulbs.computeBoundingSphere();
  cityGroup.add(poles, bulbs);

  return {
    cityGroup,
    colliders,
    zones,
    clickableMeshes,
    partyBannerMat,
    partyTrimMat,
    seaMaterial: seaMat,
    seaUniforms,
  };
}

export interface HqInteriorBuildResult {
  hqGroup: THREE.Group;
  colliders: BuildingCollider[];
  zones: InteractiveZonePoint[];
  clickableMeshes: THREE.Object3D[];
}

export function buildPartyHqInterior(
  maxAniso: number,
  primaryColor: string,
  partyShortName: string
): HqInteriorBuildResult {
  const hqGroup = new THREE.Group();
  const colliders: BuildingCollider[] = [];
  const zones: InteractiveZonePoint[] = [];
  const clickableMeshes: THREE.Object3D[] = [];

  // Marble Lobby Floor (40m x 30m)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 32),
    new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.35, metalness: 0.1 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  hqGroup.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.7, metalness: 0.05 });
  const accentMat = new THREE.MeshStandardMaterial({ color: primaryColor, roughness: 0.45, metalness: 0.2 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.55, metalness: 0.08 });
  const glassWallMat = new THREE.MeshStandardMaterial({
    color: '#93C5FD',
    roughness: 0.15,
    metalness: 0.3,
    transparent: true,
    opacity: 0.32,
  });

  // Outer perimeter walls
  const addWall = (x: number, z: number, w: number, h: number, d: number, mat = wallMat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, h / 2, z);
    m.receiveShadow = true;
    m.castShadow = true;
    hqGroup.add(m);
    addCollider(colliders, x, z, w / 2, d / 2);
    return m;
  };

  addWall(0, -16, 42, 4.5, 0.6); // North
  addWall(-21, 0, 0.6, 4.5, 32); // West
  addWall(21, 0, 0.6, 4.5, 32); // East
  addWall(-11, 16, 20, 4.5, 0.6); // South-West
  addWall(11, 16, 20, 4.5, 0.6); // South-East (Center gap at x=0, z=16 is Exit Door!)

  // Glass partition dividers creating 6 distinct rooms with wide open walkways
  addWall(-7, -8, 0.25, 3.6, 12, glassWallMat);
  addWall(7, -8, 0.25, 3.6, 12, glassWallMat);
  addWall(-7, 7, 0.25, 3.6, 10, glassWallMat);
  addWall(7, 7, 0.25, 3.6, 10, glassWallMat);

  // Room 1: Party President Office (Top-Left: -14, -10)
  const presDesk = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.9, 2.0), woodMat);
  presDesk.position.set(-14, 0.45, -11.5);
  presDesk.castShadow = true;
  hqGroup.add(presDesk);
  const presBeacon = createBeaconRing('#F59E0B');
  presBeacon.position.set(-14, 0.04, -8.5);
  hqGroup.add(presBeacon);
  clickableMeshes.push(presDesk, presBeacon);
  zones.push({
    id: 'hq_president_office',
    position: new THREE.Vector3(-14, 0, -8.5),
    radius: 3.2,
    label: `${partyShortName} President Office`,
    subtitle: 'Appoint State/District Leaders, Party Meetings & Custom Politicians',
    actionType: 'open_party',
    roomName: 'Party President Office',
  });

  // Room 2: Election War Room (Top-Center: 0, -10)
  const warScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(9.5, 3.4),
    new THREE.MeshBasicMaterial({ map: createWarRoomScreenTexture(maxAniso) })
  );
  warScreen.position.set(0, 2.3, -15.5);
  hqGroup.add(warScreen);
  const warTable = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.9, 16), accentMat);
  warTable.position.set(0, 0.45, -10);
  hqGroup.add(warTable);
  const warBeacon = createBeaconRing('#EF4444');
  warBeacon.position.set(0, 0.04, -6.5);
  hqGroup.add(warBeacon);
  clickableMeshes.push(warScreen, warTable, warBeacon);
  zones.push({
    id: 'hq_war_room',
    position: new THREE.Vector3(0, 0, -6.5),
    radius: 3.4,
    label: 'Election War Room',
    subtitle: '288 Assembly / 48 Lok Sabha / BMC Live Counting Broadcast',
    actionType: 'open_counting',
    roomName: 'Election War Room',
  });

  // Room 3: Conference & Alliance Room (Top-Right: 14, -10)
  const confTable = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.85, 24), woodMat);
  confTable.scale.set(1.5, 1, 0.85);
  confTable.position.set(14, 0.42, -10.5);
  hqGroup.add(confTable);
  const confBeacon = createBeaconRing('#3B82F6');
  confBeacon.position.set(14, 0.04, -7.2);
  hqGroup.add(confBeacon);
  clickableMeshes.push(confTable, confBeacon);
  zones.push({
    id: 'hq_conference_room',
    position: new THREE.Vector3(14, 0, -7.2),
    radius: 3.2,
    label: 'Alliance Conference Room',
    subtitle: 'Negotiate Seat-Sharing, CM/DyCM & Coalition Agreements',
    actionType: 'open_alliance',
    roomName: 'Conference Room',
  });

  // Room 4: Candidate Selection Room (Bottom-Left: -14, 8)
  const candTable = new THREE.Mesh(new THREE.BoxGeometry(5, 0.85, 2.2), woodMat);
  candTable.position.set(-14, 0.42, 8);
  hqGroup.add(candTable);
  const candBeacon = createBeaconRing('#10B981');
  candBeacon.position.set(-14, 0.04, 5.2);
  hqGroup.add(candBeacon);
  clickableMeshes.push(candTable, candBeacon);
  zones.push({
    id: 'hq_candidate_room',
    position: new THREE.Vector3(-14, 0, 5.2),
    radius: 3.2,
    label: 'Candidate Selection Room',
    subtitle: 'Distribute Tickets, Inspect Rebels & Launch Campaigns',
    actionType: 'open_campaign',
    roomName: 'Candidate Selection Room',
  });

  // Room 5: Media & Manifesto Room (Bottom-Right: 14, 8)
  const mediaPodium = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 1.2), accentMat);
  mediaPodium.position.set(14, 0.65, 9.5);
  hqGroup.add(mediaPodium);
  const mediaBeacon = createBeaconRing('#A855F7');
  mediaBeacon.position.set(14, 0.04, 6.2);
  hqGroup.add(mediaBeacon);
  clickableMeshes.push(mediaPodium, mediaBeacon);
  zones.push({
    id: 'hq_media_room',
    position: new THREE.Vector3(14, 0, 6.2),
    radius: 3.2,
    label: 'Media & Manifesto Studio',
    subtitle: 'Publish Sankalp Patra, Newsroom & Relationship Matrix',
    actionType: 'open_manifesto',
    roomName: 'Media Room',
  });

  // Exit Door back to Mumbai Civic District (Bottom-Center: 0, 14.5)
  const exitBeacon = createBeaconRing('#22C55E');
  exitBeacon.position.set(0, 0.05, 14.2);
  hqGroup.add(exitBeacon);
  clickableMeshes.push(exitBeacon);
  zones.push({
    id: 'hq_exit_door',
    position: new THREE.Vector3(0, 0, 14.2),
    radius: 3.2,
    label: 'Exit to Mumbai City',
    subtitle: 'Step outside onto Marine Drive & Vidhan Bhavan Plaza',
    actionType: 'exit_hq',
    roomName: 'Main Foyer & Worker Hall',
  });

  return { hqGroup, colliders, zones, clickableMeshes };
}
