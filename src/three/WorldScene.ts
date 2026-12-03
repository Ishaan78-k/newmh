import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildLivingBungalowInterior,
  buildMumbaiCivicDistrict,
  buildPartyHqInterior,
  BuildingCollider,
  InfraNodePair,
  InteractiveZonePoint,
} from './buildings';
import {
  animateHumanRig,
  CharacterMaterialCache,
  createCharacterMaterialCache,
  createHumanCharacter,
  HumanActionMode,
  HumanRig,
} from './characters';
import {
  createAsphaltTexture,
  createContactShadowTexture,
  createKhadiLinenTexture,
  createPartyBannerTexture,
  createPavementTexture,
  createPoliceUniformTexture,
} from './textures';
import { animateVehicleRig, createMumbaiPoliceThar, createVehicleAssetPack, VehicleRig } from './vehicles';
import {
  ActiveProtestState,
  CriminalOffenseType,
  InfrastructureProject,
  InfrastructureProjectId,
  InteractiveTargetInfo,
  ProtestLocationId,
  WorldZone,
} from '../types/game';

interface NpcActor {
  id: string;
  name: string;
  role: string;
  zone: WorldZone;
  rig: HumanRig;
  position: THREE.Vector3;
  phase: number;
  actionType: InteractiveTargetInfo['actionType'];
  guardStance?: boolean;
}

interface ConvoyCarState {
  rig: VehicleRig;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  steer: number;
  slotOffset: number; // negative = behind player, positive = ahead of player
  loopProgress: number;
}

interface SecurityOfficerActor {
  rig: HumanRig;
  position: THREE.Vector3;
  yaw: number;
  angleOffset: number;
  ringRadius: number;
  phase: number;
  speedNorm: number;
}

interface ProtesterActor {
  rig: HumanRig;
  position: THREE.Vector3;
  homeOffset: THREE.Vector3;
  surroundOffset: THREE.Vector3;
  fleeDir: THREE.Vector3;
  surroundFleeDir: THREE.Vector3;
  yaw: number;
  phase: number;
  speedNorm: number;
  stubbornFighter: boolean;
  knockedDownTimer: number;
}

interface RiotPoliceActor {
  rig: HumanRig;
  position: THREE.Vector3;
  cordonOffset: THREE.Vector3;
  carRingOffset: THREE.Vector3;
  yaw: number;
  phase: number;
  speedNorm: number;
  targetIdx: number;
}

interface MilitaryVehicleActor {
  rig: VehicleRig;
  position: THREE.Vector3;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  yaw: number;
}

interface MilitarySoldierActor {
  rig: HumanRig;
  position: THREE.Vector3;
  yaw: number;
  phase: number;
  speedNorm: number;
  ringAngle: number;
  startOffset: THREE.Vector3;
}

interface CivilianPedestrianActor {
  rig: HumanRig;
  position: THREE.Vector3;
  waypoints: THREE.Vector3[];
  waypointIdx: number;
  yaw: number;
  walkSpeed: number;
  phase: number;
  speedNorm: number;
  knockedDownTimer: number;
}

export interface WorldCallbacks {
  onNearestTargetChange: (target: InteractiveTargetInfo | null) => void;
  onTriggerInteraction: (target: InteractiveTargetInfo) => void;
  onVehicleStateChange?: (inVehicle: boolean, convoyActive: boolean, transitionMode?: 'entering' | 'exiting' | null) => void;
  onProtestDispersed?: () => void;
  onCriminalOffense?: (
    offenseType: CriminalOffenseType,
    title: string,
    description: string,
    location: ProtestLocationId
  ) => void;
  onCriminalProtestEscalated?: () => void;
  onSummonedLeaderArrived?: (leaderName: string) => void;
  onWebGLContextError: (msg: string) => void;
}

// Pre-allocated math helpers outside render loop (zero GC)
const _moveDir = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _mouseNdc = new THREE.Vector2();
const _targetPos = new THREE.Vector3();
const _deltaVec = new THREE.Vector3();
const _doorPos = new THREE.Vector3();

const PROTEST_ANCHORS: Record<ProtestLocationId, THREE.Vector3> = {
  vidhan_bhavan: new THREE.Vector3(-17, 0, -4.8),
  mantralaya: new THREE.Vector3(-17, 0, 17.8),
  bmc: new THREE.Vector3(18, 0, 17.5),
  party_hq: new THREE.Vector3(18, 0, -5.0),
};

const TRAIL_CAPACITY = 240;

function smoothstep01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

export class MumbaiWorldEngine {
  private container: HTMLElement;
  private callbacks: WorldCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  private cityGroup!: THREE.Group;
  private hqGroup!: THREE.Group;
  private bungalowGroup!: THREE.Group;
  private cityColliders: BuildingCollider[] = [];
  private hqColliders: BuildingCollider[] = [];
  private bungalowColliders: BuildingCollider[] = [];
  private cityZones: InteractiveZonePoint[] = [];
  private hqZones: InteractiveZonePoint[] = [];
  private bungalowZones: InteractiveZonePoint[] = [];
  private clickableMeshes: THREE.Object3D[] = [];

  private partyBannerMat!: THREE.MeshStandardMaterial;
  private partyTrimMat!: THREE.MeshStandardMaterial;
  private seaUniforms!: { uTime: { value: number } };
  private infrastructureNodes!: Record<InfrastructureProjectId, InfraNodePair>;
  private metroTrainGroup!: THREE.Group;
  private metroCompleted = false;
  private maxAniso = 4;

  private currentZone: WorldZone = 'mumbai_city';
  private titlePanMode = true;
  private paused = false;

  // Player Main Character (AAA Olive Kurta Leader)
  private playerRig!: HumanRig;
  private playerPos = new THREE.Vector3(0, 0, 12);
  private playerYaw = Math.PI;
  private npcs: NpcActor[] = [];

  // VIP Flagship Vehicle & 12-Car Mumbai Police Convoy (6 ahead + 6 behind)
  private vipVehicle!: VehicleRig;
  private vipPos = new THREE.Vector3(-34, 0, 14);
  private vipYaw = 0;
  private vipSpeed = 0;
  private vipSteer = 0;
  private inVehicle = false;
  private vehiclePhase: 'walking' | 'entering' | 'driving' | 'exiting' = 'walking';
  private transitionProgress = 0;
  private enterStartPos = new THREE.Vector3();
  private enterExitTargetPos = new THREE.Vector3();
  private officerStartPositions: THREE.Vector3[] = [];
  private convoyActive = true; // 12 Police Thars (6 before + 6 after)
  private convoyCars: ConvoyCarState[] = [];
  private parkedPatrolCars: VehicleRig[] = [];

  // Breadcrumb trail for smooth rear convoy following
  private trailPositions: THREE.Vector3[] = [];
  private trailYaws: number[] = [];

  // 8-Officer Police Security Escort Squad (gathers around player on car exit)
  private escortSquad: SecurityOfficerActor[] = [];

  // Protest Crowd (100 max), Riot Lathi Police Squad (12), & Military Protection Convoy (2 Armored Vehicles + 12 Soldiers)
  private protesters: ProtesterActor[] = [];
  private riotPolice: RiotPoliceActor[] = [];
  private militaryVehicles: MilitaryVehicleActor[] = [];
  private militarySoldiers: MilitarySoldierActor[] = [];
  private activeProtest: ActiveProtestState | null = null;
  private protestCenter = new THREE.Vector3(-17, 0, -4.8);
  private protestOrderTimer = 0;
  private protestDispersedNotified = false;
  private criminalProtestTimer = 0;
  private criminalEscalatedNotified = false;

  // Player Combat & Accident Cooldown
  private playerStrikeTimer = 0;
  private criminalHitCooldown = 0;

  // Shared material cache across characters so 100+ protesters & soldiers compile instantly on mobile GPUs
  private charMatCache: CharacterMaterialCache = createCharacterMaterialCache();

  // Normal Mumbai Pedestrians (Men, Women, and Children)
  private pedestrians: CivilianPedestrianActor[] = [];

  // Summoned Party Leader Car Arrival & Meeting Actor
  private visitingLeaderCar!: VehicleRig;
  private visitingLeaderRig!: HumanRig;
  private visitingLeaderState: 'idle' | 'driving_in' | 'walking_to_player' | 'waiting_to_talk' | 'walking_to_car' | 'driving_out' = 'idle';
  private visitingLeaderName = '';
  private visitingLeaderZone: WorldZone = 'mumbai_city';
  private visitingCarStart = new THREE.Vector3();
  private visitingCarPos = new THREE.Vector3();
  private visitingCarTarget = new THREE.Vector3();
  private visitingCarYaw = 0;
  private visitingCarProgress = 0;
  private visitingActorPos = new THREE.Vector3();
  private visitingActorYaw = 0;
  private visitingPhase = 0;
  private visitingArrivedNotified = false;

  // Camera orbit follow state (supports desktop mouse drag + mobile multi-touch slide & pinch)
  private camYaw = 0;
  private camPitch = 0.36;
  private camDist = 14;
  private targetCamDist = 14;
  private isDragging = false;
  private dragMoved = false;
  private activePointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private canvasPointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;

  // Input state (Keyboard + Mobile Virtual Touch Joystick)
  private keys: Record<string, boolean> = {};
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprint = false;
  private justPressedInteract = false;
  private justPressedVehicleToggle = false;
  private lastNearestId: string | null = null;
  private raycaster = new THREE.Raycaster();

  constructor(container: HTMLElement, callbacks: WorldCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.init();
  }

  private detectSoftwareGl(): boolean {
    try {
      const testCanvas = document.createElement('canvas');
      const gl = testCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private init(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.callbacks.onWebGLContextError('WebGL initialization failed on this browser.');
      return;
    }

    const isCoarsePointer =
      typeof window !== 'undefined' &&
      (Boolean(window.matchMedia?.('(pointer: coarse)').matches) || 'ontouchstart' in window);

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isCoarsePointer ? 1.5 : 2)
    );
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.callbacks.onWebGLContextError('3D graphics context paused. Restoring display...');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.callbacks.onWebGLContextError('');
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Ignore recompile errors on restore
      }
    });

    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color('#C7DCF0');
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2('#C7DCF0', 0.0048);

    const aspect = (this.container.clientWidth || window.innerWidth) / Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(52, aspect, 0.25, 380);

    // Mandatory studio environment map via PMREMGenerator + RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Warm/Cool 3-Point Outdoor Lighting Rig (<= 3 shadow casters)
    const hemi = new THREE.HemisphereLight('#BDE0FE', '#6B5B45', 0.88);
    hemi.position.set(0, 60, 0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF1D6', 1.8);
    sun.position.set(55, 78, 45);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 210;
    const d = 72;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight('#93C5FD', 0.45);
    rim.position.set(-50, 30, -45);
    this.scene.add(rim);

    // Procedural Textures
    const asphaltTex = createAsphaltTexture(this.maxAniso);
    const pavementTex = createPavementTexture(this.maxAniso);
    const shadowTex = createContactShadowTexture();
    const kurtaTex = createKhadiLinenTexture(this.maxAniso);
    const uniformTex = createPoliceUniformTexture(this.maxAniso);
    const vehiclePack = createVehicleAssetPack(this.maxAniso, shadowTex, kurtaTex, uniformTex);

    const city = buildMumbaiCivicDistrict(
      this.maxAniso,
      'MJP',
      'Maharashtra Political Party',
      '#F97316',
      '#0F172A',
      pavementTex,
      asphaltTex
    );
    this.cityGroup = city.cityGroup;
    this.cityColliders = city.colliders;
    this.cityZones = city.zones;
    this.partyBannerMat = city.partyBannerMat;
    this.partyTrimMat = city.partyTrimMat;
    this.seaUniforms = city.seaUniforms;
    this.infrastructureNodes = city.infrastructureNodes;
    this.metroTrainGroup = city.metroTrainGroup;
    this.scene.add(this.cityGroup);

    const hq = buildPartyHqInterior(this.maxAniso, '#F97316', 'MJP');
    this.hqGroup = hq.hqGroup;
    this.hqColliders = hq.colliders;
    this.hqZones = hq.zones;
    this.hqGroup.visible = false;
    this.scene.add(this.hqGroup);

    const bungalow = buildLivingBungalowInterior(this.maxAniso, '#F97316', 'MJP');
    this.bungalowGroup = bungalow.bungalowGroup;
    this.bungalowColliders = bungalow.colliders;
    this.bungalowZones = bungalow.zones;
    this.bungalowGroup.visible = false;
    this.scene.add(this.bungalowGroup);

    this.clickableMeshes = [...city.clickableMeshes, ...hq.clickableMeshes, ...bungalow.clickableMeshes];

    // Summoned Visiting Leader Car & 3D Character (hidden until player calls a party leader)
    this.visitingLeaderCar = createMumbaiPoliceThar(vehiclePack, 'vip_flagship', '#F97316', this.isSoftwareGl);
    this.visitingLeaderCar.group.visible = false;
    if (this.visitingLeaderCar.seatedVipOccupant) this.visitingLeaderCar.seatedVipOccupant.visible = true;
    this.cityGroup.add(this.visitingLeaderCar.group);

    this.visitingLeaderRig = createHumanCharacter({
      archetype: 'politician',
      shirtColor: '#F8FAFC',
      jacketColor: '#1E293B',
      trouserColor: '#F8FAFC',
      skinColor: '#D4A373',
      scarfColor: '#F97316',
      hasGlasses: true,
      scale: 1.12,
      shadowTexture: shadowTex,
    });
    this.visitingLeaderRig.group.visible = false;
    this.scene.add(this.visitingLeaderRig.group);
    this.clickableMeshes.push(this.visitingLeaderRig.group);

    // Main Player Character (AAA Olive Khadi Kurta + White Pyjama + Sandals + Glasses + Mustache)
    this.playerRig = createHumanCharacter({
      archetype: 'main_leader',
      shirtColor: '#877B5B',
      jacketColor: '#877B5B',
      trouserColor: '#F8FAFC',
      skinColor: '#D4A373',
      hasGlasses: true,
      hasMustache: true,
      kurtaTexture: kurtaTex,
      scale: 1.15,
      shadowTexture: shadowTex,
    });
    this.playerPos.set(-30, 0, 14); // Start near Marine Drive & Vidhan Bhavan beside VIP Convoy
    this.playerRig.group.position.copy(this.playerPos);
    this.scene.add(this.playerRig.group);

    // Initialize Player Flagship VIP SUV + 12 Mumbai Police Thar Escort SUVs (6 before + 6 after!)
    this.initConvoyAndPatrolVehicles(vehiclePack);

    // Initialize 8-Officer Police Security Escort Squad (Image 2 AAA model)
    this.initPoliceEscortSquad(uniformTex, shadowTex);

    // Initialize 100 Protesters + 12 Wooden-Lathi Riot Police Squad + Military Protection Convoy
    this.initProtestAndRiotActors(vehiclePack, uniformTex, shadowTex);

    // Populate Landmark Police Guards (outside BMC, Vidhan Bhavan, Mantralaya, Party HQ) + Political NPCs
    this.spawnWorldNpcsAndGuards(shadowTex, uniformTex);

    // Populate Normal Mumbai Pedestrians (Men, Women & Children)
    this.spawnCivilianPedestrians(shadowTex);

    // Seed initial breadcrumb trail behind VIP SUV
    for (let i = 0; i < TRAIL_CAPACITY; i++) {
      this.trailPositions.push(new THREE.Vector3(this.vipPos.x, 0, this.vipPos.z - i * 0.45));
      this.trailYaws.push(this.vipYaw);
    }

    if (!this.isSoftwareGl) {
      // Temporarily show one representative of each hidden riot/military actor so Three.js pre-compiles shaders upfront
      const sampleProtester = this.protesters[0]?.rig.group;
      const sampleRiot = this.riotPolice[0]?.rig.group;
      const sampleSoldier = this.militarySoldiers[0]?.rig.group;
      const sampleMilVeh = this.militaryVehicles[0]?.rig.group;
      const hiddenSamples = [sampleProtester, sampleRiot, sampleSoldier, sampleMilVeh].filter(Boolean) as THREE.Group[];
      hiddenSamples.forEach((g) => {
        g.visible = true;
      });
      try {
        this.renderer.compile(this.scene, this.camera);
      } finally {
        hiddenSamples.forEach((g) => {
          g.visible = false;
        });
      }
    }

    this.bindEvents();
    this.startLoop();
  }

  private initConvoyAndPatrolVehicles(pack: ReturnType<typeof createVehicleAssetPack>): void {
    // 1. Player Drivable Flagship VIP SUV (with 4 Police Interior Slots + VIP Executive Seat)
    this.vipVehicle = createMumbaiPoliceThar(pack, 'vip_flagship', '#F97316', this.isSoftwareGl);
    this.vipVehicle.group.position.copy(this.vipPos);
    this.vipVehicle.group.rotation.y = this.vipYaw;
    this.cityGroup.add(this.vipVehicle.group);
    this.clickableMeshes.push(this.vipVehicle.group);

    // 2. 12 Escort Mumbai Police Mahindra Thar SUVs (6 leading ahead + 6 trailing behind = 13-car VIP motorcade!)
    const offsets = [6, 5, 4, 3, 2, 1, -1, -2, -3, -4, -5, -6];
    offsets.forEach((slotOffset) => {
      const rig = createMumbaiPoliceThar(pack, 'police', '#F97316', this.isSoftwareGl);
      const pos = new THREE.Vector3(this.vipPos.x, 0, this.vipPos.z + slotOffset * 6.4);
      rig.group.position.copy(pos);
      this.cityGroup.add(rig.group);
      this.convoyCars.push({
        rig,
        position: pos,
        yaw: 0,
        speed: 0,
        steer: 0,
        slotOffset,
        loopProgress: 0,
      });
    });

    // 3. Parked Mumbai Police Thar Patrol SUVs stationed outside BMC, Vidhan Bhavan, Mantralaya & Party HQ
    const patrolSpots: [number, number, number][] = [
      [-26.5, -10.5, Math.PI * 0.15], // Outside Vidhan Bhavan (Assembly / Parliament)
      [27.5, 18.5, -Math.PI * 0.25], // Outside BMC Headquarters
      [-26.5, 16.5, Math.PI * 0.35], // Outside Mantralaya
      [27.5, -8.0, -Math.PI * 0.3], // Outside Party HQ
    ];

    patrolSpots.forEach(([px, pz, pyaw]) => {
      const patrol = createMumbaiPoliceThar(pack, 'police', '#F97316', this.isSoftwareGl);
      patrol.group.position.set(px, 0, pz);
      patrol.group.rotation.y = pyaw;
      this.cityGroup.add(patrol.group);
      this.parkedPatrolCars.push(patrol);
    });
  }

  private initPoliceEscortSquad(uniformTex: THREE.Texture, shadowTex: THREE.Texture): void {
    // 8 Mumbai Police Officers who gather in formation around the player when exiting the vehicle
    const count = 8;
    for (let i = 0; i < count; i++) {
      const rig = createHumanCharacter({
        archetype: 'police_officer',
        shirtColor: '#141923',
        jacketColor: '#141923',
        trouserColor: '#0F131C',
        skinColor: i % 2 === 0 ? '#B87A4B' : '#C68B59',
        uniformTexture: uniformTex,
        scale: 1.16,
        shadowTexture: shadowTex,
      });
      const angle = (i / count) * Math.PI * 2;
      const ringRadius = 3.1;
      const pos = new THREE.Vector3(
        this.playerPos.x + Math.cos(angle) * ringRadius,
        0,
        this.playerPos.z + Math.sin(angle) * ringRadius
      );
      rig.group.position.copy(pos);
      this.cityGroup.add(rig.group);
      this.escortSquad.push({
        rig,
        position: pos,
        yaw: angle + Math.PI / 2,
        angleOffset: angle,
        ringRadius,
        phase: i * 0.9,
        speedNorm: 0,
      });
      this.officerStartPositions.push(pos.clone());
    }
  }

  private initProtestAndRiotActors(
    vehiclePack: ReturnType<typeof createVehicleAssetPack>,
    uniformTex: THREE.Texture,
    shadowTex: THREE.Texture
  ): void {
    const shirtPalette = ['#E2E8F0', '#FDE047', '#F97316', '#38BDF8', '#CBD5E1', '#FCA5A5'];
    const bandPalette = ['#EF4444', '#F59E0B', '#DC2626', '#EA580C'];

    // Concentric 360-degree rings for 100 protesters swarming around the VIP car
    const ringCounts = [18, 24, 28, 30]; // 18 + 24 + 28 + 30 = 100 protesters
    const ringRadii = [5.1, 7.2, 9.6, 12.2];
    const ringAssignments: { r: number; theta: number }[] = [];
    for (let rIdx = 0; rIdx < ringCounts.length; rIdx++) {
      const cnt = ringCounts[rIdx];
      const baseR = ringRadii[rIdx];
      for (let k = 0; k < cnt; k++) {
        const angle = (k / cnt) * Math.PI * 2 + rIdx * 0.27;
        const jitterR = baseR + ((k % 3) - 1) * 0.42;
        ringAssignments.push({ r: jitterR, theta: angle });
      }
    }

    for (let i = 0; i < 100; i++) {
      const rig = createHumanCharacter({
        archetype: 'protester',
        shirtColor: shirtPalette[i % shirtPalette.length],
        jacketColor: '#334155',
        trouserColor: i % 2 === 0 ? '#1E293B' : '#334155',
        skinColor: i % 3 === 0 ? '#C68B59' : '#D4A373',
        scarfColor: bandPalette[i % bandPalette.length],
        hasPlacard: i % 3 === 0 || i < 8,
        scale: 1.05 + (i % 3) * 0.03,
        disableCastShadow: i >= 8,
        materialCache: this.charMatCache,
        shadowTexture: shadowTex,
      });
      rig.group.visible = false;
      this.cityGroup.add(rig.group);

      const col = (i % 6) - 2.5;
      const row = Math.floor(i / 6);
      const angle = (i / 100) * Math.PI * 1.4 - Math.PI * 0.2;
      const ring = ringAssignments[i];
      const sx = Math.cos(ring.theta) * ring.r;
      const sz = Math.sin(ring.theta) * ring.r;

      this.protesters.push({
        rig,
        position: new THREE.Vector3(),
        homeOffset: new THREE.Vector3(col * 1.55 + (row % 2) * 0.5, 0, 2.3 + row * 1.6),
        surroundOffset: new THREE.Vector3(sx, 0, sz),
        fleeDir: new THREE.Vector3(Math.cos(angle), 0, Math.abs(Math.sin(angle)) + 0.55).normalize(),
        surroundFleeDir: new THREE.Vector3(Math.cos(ring.theta), 0, Math.sin(ring.theta)).normalize(),
        yaw: Math.PI,
        phase: i * 0.43,
        speedNorm: 0,
        stubbornFighter: i < 14,
        knockedDownTimer: 0,
      });
    }

    // 12 Riot / Protection Police Officers armed with wooden lathis
    for (let i = 0; i < 12; i++) {
      const rig = createHumanCharacter({
        archetype: 'police_officer',
        shirtColor: '#141923',
        jacketColor: '#141923',
        trouserColor: '#0F131C',
        skinColor: i % 2 === 0 ? '#B87A4B' : '#C68B59',
        hasHeldLathi: true,
        uniformTexture: uniformTex,
        scale: 1.15,
        disableCastShadow: i >= 4,
        materialCache: this.charMatCache,
        shadowTexture: shadowTex,
      });
      rig.group.visible = false;
      this.cityGroup.add(rig.group);

      const col = i - 5.5;
      const carAngle = (i / 12) * Math.PI * 2;
      const carRadius = 3.15;
      this.riotPolice.push({
        rig,
        position: new THREE.Vector3(),
        cordonOffset: new THREE.Vector3(col * 1.12, 0, 0.55),
        carRingOffset: new THREE.Vector3(Math.cos(carAngle) * carRadius, 0, Math.sin(carAngle) * carRadius),
        yaw: 0,
        phase: i * 0.55,
        speedNorm: 0,
        targetIdx: i * 8,
      });
    }

    // 2 Military Armored Protection Vehicles + 12 Olive-Camo Soldiers
    for (let v = 0; v < 2; v++) {
      const rig = createMumbaiPoliceThar(vehiclePack, 'military', '#3F4F33', this.isSoftwareGl);
      rig.group.visible = false;
      this.cityGroup.add(rig.group);
      this.militaryVehicles.push({
        rig,
        position: new THREE.Vector3(),
        startPos: new THREE.Vector3(),
        targetPos: new THREE.Vector3(),
        yaw: 0,
      });
    }

    for (let s = 0; s < 12; s++) {
      const rig = createHumanCharacter({
        archetype: 'military_soldier',
        shirtColor: '#4B5D3F',
        jacketColor: '#37462E',
        trouserColor: '#3A4A30',
        skinColor: s % 2 === 0 ? '#B87A4B' : '#C68B59',
        scale: 1.16,
        disableCastShadow: true,
        materialCache: this.charMatCache,
        shadowTexture: shadowTex,
      });
      rig.group.visible = false;
      this.cityGroup.add(rig.group);
      const rAngle = (s / 12) * Math.PI * 2 + 0.14;
      this.militarySoldiers.push({
        rig,
        position: new THREE.Vector3(),
        yaw: 0,
        phase: s * 0.5,
        speedNorm: 0,
        ringAngle: rAngle,
        startOffset: new THREE.Vector3(Math.cos(rAngle) * 16.5, 0, Math.sin(rAngle) * 16.5),
      });
    }
  }

  private spawnWorldNpcsAndGuards(shadowTex: THREE.Texture, uniformTex: THREE.Texture): void {
    const npcSpecs: {
      id: string;
      name: string;
      role: string;
      zone: WorldZone;
      x: number;
      z: number;
      yaw: number;
      jacket: string;
      scarf?: string;
      archetype?: 'politician' | 'police_officer';
      actionType: InteractiveTargetInfo['actionType'];
    }[] = [
      // Political NPCs
      { id: 'npc_spokesperson', name: 'Senior Party Strategist', role: 'Ticket & Campaign Briefing', zone: 'mumbai_city', x: 13.5, z: -5.5, yaw: 0.4, jacket: '#334155', scarf: '#F97316', actionType: 'open_campaign' },
      { id: 'npc_alliance_envoy', name: 'Coalition Envoy', role: 'Pre-Election Alliance Talks', zone: 'mumbai_city', x: -11, z: -6.5, yaw: -0.3, jacket: '#1E3A8A', scarf: '#0EA5E9', actionType: 'open_alliance' },
      { id: 'npc_reporter', name: 'Broadcast Anchor', role: 'Live Election Desk', zone: 'mumbai_city', x: 14, z: 36, yaw: 0.2, jacket: '#7F1D1D', actionType: 'open_counting' },
      { id: 'npc_bmc_clerk', name: 'BMC Corporator Whip', role: 'Mumbai Civic Wards Briefing', zone: 'mumbai_city', x: 13.5, z: 19.5, yaw: 0.1, jacket: '#831843', actionType: 'open_bmc' },
      { id: 'npc_rally_1', name: 'Karyakarta Coordinator', role: 'Azad Maidan Rally', zone: 'mumbai_city', x: 16, z: 42, yaw: 0, jacket: '#475569', scarf: '#F97316', actionType: 'open_campaign' },
      { id: 'npc_rally_2', name: 'Youth Wing Organizer', role: 'Azad Maidan Rally', zone: 'mumbai_city', x: 24, z: 43, yaw: -0.3, jacket: '#334155', scarf: '#F97316', actionType: 'open_party' },

      // Stationed Police Security Guards outside Vidhan Bhavan (Assembly/Parliament), BMC HQ, Mantralaya & Party HQ!
      { id: 'guard_vidhan_l', name: 'Vidhan Bhavan Security Officer', role: 'Legislature Perimeter Security', zone: 'mumbai_city', x: -21.5, z: -9.5, yaw: 0.2, jacket: '#141923', archetype: 'police_officer', actionType: 'open_government' },
      { id: 'guard_vidhan_r', name: 'Vidhan Bhavan Security Officer', role: 'Legislature Perimeter Security', zone: 'mumbai_city', x: -12.5, z: -9.5, yaw: -0.2, jacket: '#141923', archetype: 'police_officer', actionType: 'open_government' },
      { id: 'guard_bmc_l', name: 'BMC Security Inspector', role: 'BMC Headquarters Guard', zone: 'mumbai_city', x: 14.0, z: 17.5, yaw: 0.15, jacket: '#141923', archetype: 'police_officer', actionType: 'open_bmc' },
      { id: 'guard_bmc_r', name: 'BMC Security Inspector', role: 'BMC Headquarters Guard', zone: 'mumbai_city', x: 22.0, z: 17.5, yaw: -0.15, jacket: '#141923', archetype: 'police_officer', actionType: 'open_bmc' },
      { id: 'guard_mantralaya_l', name: 'Mantralaya Security Guard', role: 'Secretariat Security Post', zone: 'mumbai_city', x: -21.5, z: 15.2, yaw: 0.1, jacket: '#141923', archetype: 'police_officer', actionType: 'open_manifesto' },
      { id: 'guard_mantralaya_r', name: 'Mantralaya Security Guard', role: 'Secretariat Security Post', zone: 'mumbai_city', x: -12.5, z: 15.2, yaw: -0.1, jacket: '#141923', archetype: 'police_officer', actionType: 'open_manifesto' },
      { id: 'guard_hq_l', name: 'VIP Security Guard', role: 'Party HQ Gate Security', zone: 'mumbai_city', x: 14.2, z: -8.8, yaw: 0.15, jacket: '#141923', archetype: 'police_officer', actionType: 'enter_hq' },
      { id: 'guard_hq_r', name: 'VIP Security Guard', role: 'Party HQ Gate Security', zone: 'mumbai_city', x: 21.8, z: -8.8, yaw: -0.15, jacket: '#141923', archetype: 'police_officer', actionType: 'enter_hq' },

      // Stationed Bungalow Entrance Security Guards outside (-20.5, 39.2)
      { id: 'guard_bungalow_l', name: 'Bungalow Security Guard', role: 'Official Residence Gate', zone: 'mumbai_city', x: -23.5, z: 38.2, yaw: 0.2, jacket: '#141923', archetype: 'police_officer', actionType: 'enter_bungalow' },
      { id: 'guard_bungalow_r', name: 'Bungalow Security Guard', role: 'Official Residence Gate', zone: 'mumbai_city', x: -17.0, z: 38.2, yaw: -0.2, jacket: '#141923', archetype: 'police_officer', actionType: 'enter_bungalow' },

      // Living Bungalow Interior Aide
      { id: 'npc_bungalow_aide', name: 'Residence Protocol Officer', role: 'Bungalow Staff & Visitor Coordination', zone: 'living_bungalow_interior', x: 3.4, z: 10.5, yaw: -0.5, jacket: '#1E293B', scarf: '#F59E0B', actionType: 'open_comms' },

      // Party HQ Interior NPCs
      { id: 'npc_hq_gen_sec', name: 'General Secretary', role: 'Party Organization & Appointments', zone: 'party_hq_interior', x: -11, z: -9.5, yaw: 0.5, jacket: '#1E293B', scarf: '#F97316', actionType: 'open_party' },
      { id: 'npc_hq_war_analyst', name: 'War Room Data Chief', role: '288 Assembly / 48 LS / BMC Projections', zone: 'party_hq_interior', x: 2.5, z: -8.5, yaw: -0.4, jacket: '#0F172A', actionType: 'open_counting' },
      { id: 'npc_hq_worker_lead', name: 'Booth Worker Coordinator', role: 'Statewide Volunteer Mobilization', zone: 'party_hq_interior', x: 0, z: 6.5, yaw: 0, jacket: '#334155', scarf: '#F97316', actionType: 'open_campaign' },
    ];

    npcSpecs.forEach((spec, i) => {
      const isPolice = spec.archetype === 'police_officer';
      const rig = createHumanCharacter({
        archetype: spec.archetype || 'politician',
        shirtColor: '#F8FAFC',
        jacketColor: spec.jacket,
        trouserColor: '#1E293B',
        skinColor: isPolice ? '#B87A4B' : i % 2 === 0 ? '#D4A373' : '#C68B59',
        scarfColor: spec.scarf,
        hasCap: !isPolice && i % 3 === 0,
        uniformTexture: isPolice ? uniformTex : undefined,
        scale: isPolice ? 1.15 : 1.08,
        shadowTexture: shadowTex,
      });
      rig.group.position.set(spec.x, 0, spec.z);
      rig.group.rotation.y = spec.yaw;
      rig.group.userData.npcId = spec.id;
      if (spec.zone === 'mumbai_city') {
        this.cityGroup.add(rig.group);
      } else if (spec.zone === 'living_bungalow_interior') {
        this.bungalowGroup.add(rig.group);
      } else {
        this.hqGroup.add(rig.group);
      }
      this.clickableMeshes.push(rig.group);

      this.npcs.push({
        id: spec.id,
        name: spec.name,
        role: spec.role,
        zone: spec.zone,
        rig,
        position: rig.group.position,
        phase: i * 1.3,
        actionType: spec.actionType,
        guardStance: isPolice,
      });
    });
  }

  private spawnCivilianPedestrians(shadowTex: THREE.Texture): void {
    const routes: THREE.Vector3[][] = [
      // 0: Marine Drive Promenade North-South Walkway
      [
        new THREE.Vector3(-41.8, 0, -44),
        new THREE.Vector3(-40.6, 0, 0),
        new THREE.Vector3(-41.8, 0, 44),
        new THREE.Vector3(-40.2, 0, 0),
      ],
      // 1: Vidhan Bhavan - Mantralaya East Sidewalk
      [
        new THREE.Vector3(-6.4, 0, -24),
        new THREE.Vector3(-6.4, 0, 20),
        new THREE.Vector3(-8.0, 0, 20),
        new THREE.Vector3(-8.0, 0, -24),
      ],
      // 2: Central Civic Avenue East Sidewalk
      [
        new THREE.Vector3(6.8, 0, -22),
        new THREE.Vector3(6.8, 0, 20),
        new THREE.Vector3(8.5, 0, 20),
        new THREE.Vector3(8.5, 0, -22),
      ],
      // 3: Azad Maidan Family Park Path
      [
        new THREE.Vector3(11, 0, 33),
        new THREE.Vector3(28, 0, 33),
        new THREE.Vector3(28, 0, 47),
        new THREE.Vector3(11, 0, 47),
      ],
      // 4: BMC & Civic Plaza Promenade
      [
        new THREE.Vector3(11, 0, 20.6),
        new THREE.Vector3(28, 0, 20.6),
        new THREE.Vector3(28, 0, 22.0),
        new THREE.Vector3(11, 0, 22.0),
      ],
    ];

    const specs: Array<{
      kind: 'civilian_man' | 'civilian_woman' | 'civilian_child';
      shirt: string;
      jacket: string;
      trouser: string;
      scarf?: string;
      skin: string;
      routeIdx: number;
      startFraction: number;
      offsetX: number;
      speed: number;
    }> = [
      // 8 Men
      { kind: 'civilian_man', shirt: '#E2E8F0', jacket: '#1E293B', trouser: '#0F172A', skin: '#C68B59', routeIdx: 0, startFraction: 0.1, offsetX: -0.4, speed: 2.3 },
      { kind: 'civilian_man', shirt: '#38BDF8', jacket: '#334155', trouser: '#1E293B', skin: '#D4A373', routeIdx: 1, startFraction: 0.25, offsetX: 0.3, speed: 2.5 },
      { kind: 'civilian_man', shirt: '#10B981', jacket: '#475569', trouser: '#334155', skin: '#B87A4B', routeIdx: 2, startFraction: 0.45, offsetX: -0.3, speed: 2.4 },
      { kind: 'civilian_man', shirt: '#F8FAFC', jacket: '#78350F', trouser: '#1E293B', skin: '#D4A373', routeIdx: 3, startFraction: 0.15, offsetX: 0.5, speed: 2.1 },
      { kind: 'civilian_man', shirt: '#F59E0B', jacket: '#1E293B', trouser: '#0F172A', skin: '#C68B59', routeIdx: 4, startFraction: 0.35, offsetX: 0, speed: 2.35 },
      { kind: 'civilian_man', shirt: '#94A3B8', jacket: '#0F172A', trouser: '#1E293B', skin: '#B87A4B', routeIdx: 0, startFraction: 0.65, offsetX: 0.5, speed: 2.45 },
      { kind: 'civilian_man', shirt: '#FB923C', jacket: '#334155', trouser: '#1E293B', skin: '#D4A373', routeIdx: 2, startFraction: 0.8, offsetX: 0.4, speed: 2.2 },
      { kind: 'civilian_man', shirt: '#60A5FA', jacket: '#1E293B', trouser: '#334155', skin: '#C68B59', routeIdx: 1, startFraction: 0.72, offsetX: -0.3, speed: 2.5 },
      // 8 Women (varied colorful sarees & kurtis)
      { kind: 'civilian_woman', shirt: '#EC4899', jacket: '#FDE047', trouser: '#EC4899', scarf: '#FDE047', skin: '#D4A373', routeIdx: 0, startFraction: 0.3, offsetX: 0.35, speed: 2.1 },
      { kind: 'civilian_woman', shirt: '#F97316', jacket: '#7C2D12', trouser: '#F97316', scarf: '#FEF08A', skin: '#C68B59', routeIdx: 3, startFraction: 0.4, offsetX: -0.4, speed: 2.0 },
      { kind: 'civilian_woman', shirt: '#8B5CF6', jacket: '#F472B6', trouser: '#8B5CF6', scarf: '#FBCFE8', skin: '#D4A373', routeIdx: 1, startFraction: 0.5, offsetX: 0.4, speed: 2.15 },
      { kind: 'civilian_woman', shirt: '#14B8A6', jacket: '#F59E0B', trouser: '#14B8A6', scarf: '#FEF3C7', skin: '#B87A4B', routeIdx: 4, startFraction: 0.12, offsetX: 0.3, speed: 2.05 },
      { kind: 'civilian_woman', shirt: '#E11D48', jacket: '#FBBF24', trouser: '#E11D48', scarf: '#FDE68A', skin: '#D4A373', routeIdx: 2, startFraction: 0.2, offsetX: 0.2, speed: 2.2 },
      { kind: 'civilian_woman', shirt: '#0EA5E9', jacket: '#F8FAFC', trouser: '#0EA5E9', scarf: '#E0F2FE', skin: '#C68B59', routeIdx: 0, startFraction: 0.85, offsetX: -0.25, speed: 2.1 },
      { kind: 'civilian_woman', shirt: '#10B981', jacket: '#F97316', trouser: '#10B981', scarf: '#FED7AA', skin: '#D4A373', routeIdx: 3, startFraction: 0.78, offsetX: 0.2, speed: 2.05 },
      { kind: 'civilian_woman', shirt: '#D946EF', jacket: '#FACC15', trouser: '#D946EF', scarf: '#FEF08A', skin: '#B87A4B', routeIdx: 4, startFraction: 0.68, offsetX: -0.3, speed: 2.15 },
      // 6 Children (strolling in Azad Maidan & beside parents on promenade)
      { kind: 'civilian_child', shirt: '#FBBF24', jacket: '#2563EB', trouser: '#1E3A8A', skin: '#D4A373', routeIdx: 3, startFraction: 0.43, offsetX: 0.45, speed: 2.05 },
      { kind: 'civilian_child', shirt: '#38BDF8', jacket: '#EF4444', trouser: '#1E293B', skin: '#C68B59', routeIdx: 3, startFraction: 0.18, offsetX: -0.35, speed: 2.15 },
      { kind: 'civilian_child', shirt: '#FB7185', jacket: '#F59E0B', trouser: '#334155', skin: '#D4A373', routeIdx: 0, startFraction: 0.32, offsetX: -0.4, speed: 2.1 },
      { kind: 'civilian_child', shirt: '#34D399', jacket: '#7C3AED', trouser: '#0F172A', skin: '#B87A4B', routeIdx: 0, startFraction: 0.87, offsetX: 0.4, speed: 2.12 },
      { kind: 'civilian_child', shirt: '#A78BFA', jacket: '#EC4899', trouser: '#1E293B', skin: '#D4A373', routeIdx: 4, startFraction: 0.15, offsetX: -0.35, speed: 2.08 },
      { kind: 'civilian_child', shirt: '#F97316', jacket: '#0EA5E9', trouser: '#1E293B', skin: '#C68B59', routeIdx: 3, startFraction: 0.81, offsetX: -0.4, speed: 2.08 },
    ];

    specs.forEach((sp, idx) => {
      const rig = createHumanCharacter({
        archetype: sp.kind,
        shirtColor: sp.shirt,
        jacketColor: sp.jacket,
        trouserColor: sp.trouser,
        skinColor: sp.skin,
        scarfColor: sp.scarf,
        scale: sp.kind === 'civilian_child' ? 0.68 : sp.kind === 'civilian_woman' ? 1.03 : 1.08,
        shadowTexture: shadowTex,
      });

      const baseRoute = routes[sp.routeIdx];
      const waypoints = baseRoute.map((pt) => new THREE.Vector3(pt.x + sp.offsetX, 0, pt.z));
      const startSeg = Math.floor(sp.startFraction * waypoints.length) % waypoints.length;
      const nextSeg = (startSeg + 1) % waypoints.length;
      const frac = (sp.startFraction * waypoints.length) % 1;
      const pos = new THREE.Vector3().lerpVectors(waypoints[startSeg], waypoints[nextSeg], frac);

      rig.group.position.copy(pos);
      this.cityGroup.add(rig.group);

      this.pedestrians.push({
        rig,
        position: pos,
        waypoints,
        waypointIdx: nextSeg,
        yaw: 0,
        walkSpeed: sp.speed,
        phase: idx * 0.9,
        speedNorm: 0.7,
        knockedDownTimer: 0,
      });
    });
  }

  public updatePartyBranding(shortName: string, fullName: string, primaryColor: string, secondaryColor: string): void {
    if (this.partyTrimMat) {
      this.partyTrimMat.color.set(primaryColor);
    }
    if (this.vipVehicle?.flagMat) {
      this.vipVehicle.flagMat.color.set(primaryColor);
    }
    if (this.playerRig?.scarfMesh) {
      (this.playerRig.scarfMesh.material as THREE.MeshStandardMaterial).color.set(primaryColor);
    }
    if (this.partyBannerMat) {
      const oldMap = this.partyBannerMat.map;
      this.partyBannerMat.map = createPartyBannerTexture(shortName, fullName, primaryColor, secondaryColor, this.maxAniso);
      this.partyBannerMat.needsUpdate = true;
      oldMap?.dispose();
    }
  }

  public setConvoyActive(active: boolean): void {
    this.convoyActive = active;
    for (const car of this.convoyCars) {
      car.rig.group.visible = active;
    }
    this.callbacks.onVehicleStateChange?.(
      this.inVehicle,
      this.convoyActive,
      this.vehiclePhase === 'entering' || this.vehiclePhase === 'exiting' ? this.vehiclePhase : null
    );
  }

  public toggleVehicleMode(): void {
    if (this.currentZone !== 'mumbai_city') {
      this.setWorldZone('mumbai_city');
    }

    if (this.vehiclePhase === 'walking') {
      // Begin smooth boarding transition into VIP SUV (player + 4 police officers enter inside!)
      const distToCar = this.playerPos.distanceTo(this.vipPos);
      if (distToCar > 16) {
        const approachX = this.vipPos.x - Math.cos(this.vipYaw) * 3.4;
        const approachZ = this.vipPos.z + Math.sin(this.vipYaw) * 3.4;
        const resolved = this.resolveCollisions(approachX, approachZ, 0.7);
        this.playerPos.set(resolved.x, 0, resolved.z);
        this.playerRig.group.position.copy(this.playerPos);
        this.escortSquad.forEach((officer) => {
          officer.rig.group.visible = true;
          officer.position.set(
            this.playerPos.x + Math.cos(officer.angleOffset) * officer.ringRadius,
            0,
            this.playerPos.z + Math.sin(officer.angleOffset) * officer.ringRadius
          );
          officer.rig.group.position.copy(officer.position);
        });
      }

      this.enterStartPos.copy(this.playerPos);
      this.escortSquad.forEach((officer, i) => {
        this.officerStartPositions[i].copy(officer.position);
      });
      this.vehiclePhase = 'entering';
      this.transitionProgress = 0;
      this.targetCamDist = 19.5;
      this.callbacks.onVehicleStateChange?.(false, this.convoyActive, 'entering');
    } else if (this.vehiclePhase === 'driving' || this.vehiclePhase === 'entering') {
      // Remain seated inside the VIP SUV whenever 100 protesters are actively blocking the vehicle!
      if (
        this.activeProtest?.active &&
        this.activeProtest?.surroundCar &&
        !this.protestDispersedNotified
      ) {
        return;
      }
      // Begin smooth disembark transition: car stops, VIP + 4 Police step out cleanly into security ring!
      this.inVehicle = false;
      this.vipSpeed = 0;
      this.vipSteer = 0;
      if (this.vipVehicle.seatedVipOccupant) this.vipVehicle.seatedVipOccupant.visible = false;
      this.vipVehicle.seatedPoliceOccupants.forEach((occ) => {
        occ.visible = false;
      });

      const doorX = this.vipPos.x - Math.cos(this.vipYaw) * 1.1;
      const doorZ = this.vipPos.z + Math.sin(this.vipYaw) * 1.1;
      this.enterStartPos.set(doorX, 0.42, doorZ);

      const exitX = this.vipPos.x - Math.cos(this.vipYaw) * 2.55;
      const exitZ = this.vipPos.z + Math.sin(this.vipYaw) * 2.55;
      const resolved = this.resolveCollisions(exitX, exitZ, 0.7);
      this.enterExitTargetPos.set(resolved.x, 0, resolved.z);

      this.playerPos.copy(this.enterStartPos);
      this.playerYaw = this.vipYaw - Math.PI / 2;
      this.playerRig.group.visible = true;
      this.playerRig.group.position.copy(this.playerPos);

      // Position the 8 police officers right beside VIP SUV & escort doors so they smoothly walk into guard formation
      this.escortSquad.forEach((officer, idx) => {
        officer.rig.group.visible = true;
        const side = idx % 2 === 0 ? -1.45 : 1.45;
        const foreAft = idx < 4 ? (idx < 2 ? 0.25 : -0.85) : idx < 6 ? 6.4 : -6.4;
        const ox = this.vipPos.x + Math.cos(this.vipYaw) * side + Math.sin(this.vipYaw) * foreAft;
        const oz = this.vipPos.z - Math.sin(this.vipYaw) * side + Math.cos(this.vipYaw) * foreAft;
        officer.position.set(ox, 0, oz);
        this.officerStartPositions[idx].copy(officer.position);
        officer.rig.group.position.copy(officer.position);
      });

      this.vehiclePhase = 'exiting';
      this.transitionProgress = 0;
      this.targetCamDist = 13;
      this.callbacks.onVehicleStateChange?.(false, this.convoyActive, 'exiting');
    }
  }

  public setTitlePanMode(enabled: boolean): void {
    this.titlePanMode = enabled;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) this.keys = {};
  }

  public setTouchMoveInput(x: number, y: number, sprint = false): void {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
    this.touchSprint = sprint;
  }

  public summonPartyLeader(leaderName: string, partyColor = '#F97316'): void {
    this.visitingLeaderName = leaderName;
    this.visitingLeaderZone = this.currentZone;
    this.visitingArrivedNotified = false;
    if (this.visitingLeaderCar.flagMat) {
      this.visitingLeaderCar.flagMat.color.set(partyColor);
    }
    if (this.visitingLeaderRig.scarfMesh) {
      (this.visitingLeaderRig.scarfMesh.material as THREE.MeshStandardMaterial).color.set(partyColor);
    }

    if (this.currentZone === 'mumbai_city') {
      // Find clean arrival parking spot near player
      const rawStopX = this.playerPos.x - 4.5;
      const rawStopZ = this.playerPos.z + 2.5;
      const resolvedStop = this.resolveCollisions(rawStopX, rawStopZ, 1.5);
      this.visitingCarTarget.set(resolvedStop.x, 0, resolvedStop.z);

      const startZ = this.visitingCarTarget.z < 0 ? this.visitingCarTarget.z - 26 : this.visitingCarTarget.z + 26;
      this.visitingCarStart.set(this.visitingCarTarget.x, 0, THREE.MathUtils.clamp(startZ, -60, 60));
      this.visitingCarPos.copy(this.visitingCarStart);
      this.visitingCarYaw = Math.atan2(
        this.visitingCarTarget.x - this.visitingCarStart.x,
        this.visitingCarTarget.z - this.visitingCarStart.z
      );
      this.visitingCarProgress = 0;

      this.visitingLeaderCar.group.position.copy(this.visitingCarPos);
      this.visitingLeaderCar.group.rotation.y = this.visitingCarYaw;
      this.visitingLeaderCar.group.visible = true;
      if (this.visitingLeaderCar.seatedVipOccupant) this.visitingLeaderCar.seatedVipOccupant.visible = true;
      this.visitingLeaderRig.group.visible = false;
      this.visitingLeaderState = 'driving_in';
    } else {
      // Player is inside Living Bungalow or Party HQ: car parked outside and leader enters through Foyer!
      this.visitingLeaderCar.group.visible = false;
      this.visitingActorPos.set(0, 0, 12.2);
      this.visitingActorYaw = Math.PI;
      this.visitingLeaderRig.group.position.copy(this.visitingActorPos);
      this.visitingLeaderRig.group.rotation.y = this.visitingActorYaw;
      this.visitingLeaderRig.group.visible = true;
      this.visitingLeaderState = 'walking_to_player';
    }
  }

  public dismissSummonedLeader(): void {
    if (this.visitingLeaderState === 'idle') return;
    if (this.visitingLeaderZone === 'mumbai_city' && this.currentZone === 'mumbai_city') {
      this.visitingLeaderState = 'walking_to_car';
    } else {
      this.visitingLeaderState = 'idle';
      this.visitingLeaderRig.group.visible = false;
      this.visitingLeaderCar.group.visible = false;
    }
  }

  public setWorldZone(zone: WorldZone): void {
    const prevZone = this.currentZone;
    if (prevZone === zone) return;
    if (zone !== 'mumbai_city' && (this.inVehicle || this.vehiclePhase !== 'walking')) {
      this.inVehicle = false;
      this.vehiclePhase = 'walking';
      this.vipSpeed = 0;
      this.playerRig.group.visible = true;
      if (this.vipVehicle.seatedVipOccupant) this.vipVehicle.seatedVipOccupant.visible = false;
      this.vipVehicle.seatedPoliceOccupants.forEach((occ) => (occ.visible = false));
      this.callbacks.onVehicleStateChange?.(false, this.convoyActive, null);
    }

    // Clear active summoned visitor cleanly if changing zones
    if (this.visitingLeaderState !== 'idle') {
      this.visitingLeaderState = 'idle';
      this.visitingLeaderRig.group.visible = false;
      this.visitingLeaderCar.group.visible = false;
    }

    this.currentZone = zone;
    this.cityGroup.visible = zone === 'mumbai_city';
    this.hqGroup.visible = zone === 'party_hq_interior';
    this.bungalowGroup.visible = zone === 'living_bungalow_interior';

    if (zone === 'party_hq_interior') {
      this.playerPos.set(0, 0, 11.5);
      this.playerYaw = Math.PI;
      this.scene.background = new THREE.Color('#0F172A');
      this.scene.fog = new THREE.FogExp2('#0F172A', 0.008);
      this.targetCamDist = 12;
      this.camDist = 12;
    } else if (zone === 'living_bungalow_interior') {
      this.playerPos.set(0, 0, 10.5);
      this.playerYaw = Math.PI;
      this.scene.background = new THREE.Color('#E8DCCB');
      this.scene.fog = new THREE.FogExp2('#E8DCCB', 0.005);
      this.targetCamDist = 11.5;
      this.camDist = 11.5;
    } else {
      if (prevZone === 'living_bungalow_interior') {
        this.playerPos.set(-20.5, 0, 36.8);
        this.playerYaw = Math.PI;
      } else {
        this.playerPos.set(18, 0, -5.5);
        this.playerYaw = 0;
      }
      this.scene.background = new THREE.Color('#C7DCF0');
      this.scene.fog = new THREE.FogExp2('#C7DCF0', 0.0048);
      this.targetCamDist = 14;
      this.camDist = 14;
    }
    this.playerRig.group.position.copy(this.playerPos);
    this.lastNearestId = null;
    this.callbacks.onNearestTargetChange(null);
  }

  public teleportToLandmark(zoneId: string): void {
    const cityTarget = this.cityZones.find((z) => z.id === zoneId);
    if (cityTarget) {
      if (this.currentZone !== 'mumbai_city') this.setWorldZone('mumbai_city');
      if (this.inVehicle || this.vehiclePhase !== 'walking') {
        this.inVehicle = false;
        this.vehiclePhase = 'walking';
        this.vipSpeed = 0;
        this.vipSteer = 0;
        this.playerRig.group.visible = true;
        if (this.vipVehicle.seatedVipOccupant) this.vipVehicle.seatedVipOccupant.visible = false;
        this.vipVehicle.seatedPoliceOccupants.forEach((occ) => (occ.visible = false));
        this.targetCamDist = 14;
        this.camDist = 14;
        this.callbacks.onVehicleStateChange?.(false, this.convoyActive, null);
      }
      this.playerPos.copy(cityTarget.position);
      this.playerPos.z += zoneId === 'zone_living_bungalow' ? -2.2 : 1.2;
      this.playerPos.y = 0;
      this.playerRig.group.position.copy(this.playerPos);
      this.escortSquad.forEach((officer) => {
        officer.rig.group.visible = true;
        officer.position.set(
          this.playerPos.x + Math.cos(officer.angleOffset) * (officer.ringRadius + 1.4),
          0,
          this.playerPos.z + Math.sin(officer.angleOffset) * (officer.ringRadius + 1.4)
        );
        officer.rig.group.position.copy(officer.position);
      });
      return;
    }
    const hqTarget = this.hqZones.find((z) => z.id === zoneId);
    if (hqTarget) {
      if (this.currentZone !== 'party_hq_interior') this.setWorldZone('party_hq_interior');
      this.playerPos.copy(hqTarget.position);
      this.playerRig.group.position.copy(this.playerPos);
      return;
    }
    const bungTarget = this.bungalowZones.find((z) => z.id === zoneId);
    if (bungTarget) {
      if (this.currentZone !== 'living_bungalow_interior') this.setWorldZone('living_bungalow_interior');
      this.playerPos.copy(bungTarget.position);
      this.playerRig.group.position.copy(this.playerPos);
    }
  }

  public syncProtestState(protest: ActiveProtestState | null): void {
    const prev = this.activeProtest;
    const wasActive = Boolean(prev?.active);
    const prevOrder = prev?.currentOrder ?? 'none';
    const prevPolice = Boolean(prev?.policeCalled);
    const prevMilitary = Boolean(prev?.militaryCalled);
    const prevLoc = prev?.location;
    const prevSurround = Boolean(prev?.surroundCar);

    this.activeProtest = protest ? { ...protest } : null;

    if (!protest || !protest.active) {
      for (const p of this.protesters) p.rig.group.visible = false;
      for (const r of this.riotPolice) r.rig.group.visible = false;
      for (const mv of this.militaryVehicles) mv.rig.group.visible = false;
      for (const ms of this.militarySoldiers) ms.rig.group.visible = false;
      if (this.inVehicle && this.vehiclePhase === 'driving') {
        this.vipVehicle.seatedPoliceOccupants.forEach((occ) => (occ.visible = true));
      }
      this.protestOrderTimer = 0;
      this.protestDispersedNotified = false;
      this.criminalProtestTimer = 0;
      this.criminalEscalatedNotified = false;
      return;
    }

    const surroundCar = Boolean(protest.surroundCar);
    if (surroundCar) {
      this.protestCenter.copy(this.vipPos);
    } else {
      this.protestCenter.copy(PROTEST_ANCHORS[protest.location] || PROTEST_ANCHORS.vidhan_bhavan);
    }

    const visibleCrowdLimit = Math.min(this.protesters.length, protest.crowdCount || (surroundCar ? 100 : 16));

    if (
      !wasActive ||
      prevLoc !== protest.location ||
      prevSurround !== surroundCar ||
      Boolean(prev?.againstPlayer) !== Boolean(protest.againstPlayer)
    ) {
      this.protestOrderTimer = 0;
      this.protestDispersedNotified = false;
      this.criminalProtestTimer = 0;
      this.criminalEscalatedNotified = false;
      this.protesters.forEach((p, idx) => {
        if (idx >= visibleCrowdLimit) {
          p.rig.group.visible = false;
          return;
        }
        const off = surroundCar ? p.surroundOffset : p.homeOffset;
        p.position.copy(this.protestCenter).add(off);
        p.yaw = surroundCar
          ? Math.atan2(this.protestCenter.x - p.position.x, this.protestCenter.z - p.position.z)
          : Math.PI;
        p.speedNorm = 0;
        p.knockedDownTimer = 0;
        p.rig.group.position.copy(p.position);
        p.rig.group.rotation.y = p.yaw;
        p.rig.group.visible = true;
      });
    }

    if (
      protest.policeCalled &&
      (!prevPolice || !wasActive || prevLoc !== protest.location || prevSurround !== surroundCar)
    ) {
      // Police inside the VIP car immediately step out around the car to protect the leader!
      if (surroundCar) {
        this.vipVehicle.seatedPoliceOccupants.forEach((occ) => (occ.visible = false));
      }
      this.riotPolice.forEach((r, idx) => {
        if (surroundCar) {
          // First 4 officers step straight out of the 4 car doors, others reinforce the ring
          const doorSide = idx % 2 === 0 ? -1.4 : 1.4;
          const doorZ = idx < 2 ? 0.25 : -0.9;
          if (idx < 4) {
            r.position.set(
              this.vipPos.x + Math.cos(this.vipYaw) * doorSide + Math.sin(this.vipYaw) * doorZ,
              0,
              this.vipPos.z - Math.sin(this.vipYaw) * doorSide + Math.cos(this.vipYaw) * doorZ
            );
          } else {
            r.position.copy(this.protestCenter).add(r.carRingOffset).multiplyScalar(1);
          }
          r.yaw = Math.atan2(r.carRingOffset.x, r.carRingOffset.z);
        } else {
          const flank = idx % 2 === 0 ? -9.5 : 9.5;
          r.position.set(this.protestCenter.x + flank, 0, this.protestCenter.z - 1.8 + (idx % 3) * 0.9);
          r.yaw = idx % 2 === 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        r.rig.group.position.copy(r.position);
        r.rig.group.rotation.y = r.yaw;
        r.rig.group.visible = true;
      });
    } else if (!protest.policeCalled) {
      for (const r of this.riotPolice) r.rig.group.visible = false;
    }

    const militaryActive = Boolean(protest.militaryCalled || protest.currentOrder === 'military_protection');
    if (militaryActive && (!prevMilitary || !wasActive || prevOrder !== 'military_protection')) {
      // Spawn 2 Armored Military Protection Vehicles on clear boulevard flanks around the protest
      const sideAngles = surroundCar
        ? [this.vipYaw + 0.35, this.vipYaw - 0.35 + Math.PI]
        : [Math.PI * 0.5, -Math.PI * 0.5];
      this.militaryVehicles.forEach((mv, vIdx) => {
        const ang = sideAngles[vIdx % sideAngles.length];
        const rawStart = this.resolveCollisions(
          this.protestCenter.x + Math.sin(ang) * 24,
          this.protestCenter.z + Math.cos(ang) * 24,
          2.1
        );
        const rawTarget = this.resolveCollisions(
          this.protestCenter.x + Math.sin(ang) * 13.5,
          this.protestCenter.z + Math.cos(ang) * 13.5,
          2.1
        );
        mv.startPos.set(rawStart.x, 0, rawStart.z);
        mv.targetPos.set(rawTarget.x, 0, rawTarget.z);
        mv.position.copy(mv.startPos);
        mv.yaw = Math.atan2(mv.targetPos.x - mv.startPos.x, mv.targetPos.z - mv.startPos.z);
        mv.rig.group.position.copy(mv.position);
        mv.rig.group.rotation.y = mv.yaw;
        mv.rig.group.visible = true;
      });

      this.militarySoldiers.forEach((ms) => {
        const safeSoldier = this.resolveCollisions(
          this.protestCenter.x + ms.startOffset.x,
          this.protestCenter.z + ms.startOffset.z,
          0.55
        );
        ms.position.set(safeSoldier.x, 0, safeSoldier.z);
        ms.yaw = Math.atan2(this.protestCenter.x - ms.position.x, this.protestCenter.z - ms.position.z);
        ms.rig.group.position.copy(ms.position);
        ms.rig.group.rotation.y = ms.yaw;
        ms.rig.group.visible = true;
      });
    } else if (!militaryActive) {
      for (const mv of this.militaryVehicles) mv.rig.group.visible = false;
      for (const ms of this.militarySoldiers) ms.rig.group.visible = false;
    }

    if (protest.currentOrder !== prevOrder) {
      this.protestOrderTimer = 0;
      this.protestDispersedNotified = false;
    }
  }

  public syncInfrastructureProjects(projects: InfrastructureProject[] | undefined): void {
    if (!this.infrastructureNodes || !projects) return;
    for (const proj of projects) {
      const node = this.infrastructureNodes[proj.id];
      if (!node) continue;
      node.status = proj.status;
      node.construction.visible = proj.status === 'under_construction';
      node.completed.visible = proj.status === 'completed';
      if (proj.id === 'metro_corridor') {
        this.metroCompleted = proj.status === 'completed';
      }
    }
  }

  private clampCameraClearOfBuildings(pos: THREE.Vector3): void {
    if (this.currentZone !== 'mumbai_city') return;
    const pad = 2.0;
    for (const c of this.cityColliders) {
      if (pos.x > c.minX - pad && pos.x < c.maxX + pad && pos.z > c.minZ - pad && pos.z < c.maxZ + pad && pos.y < 18) {
        pos.y = 18.5;
      }
    }
    pos.y = Math.max(2.6, pos.y);
  }

  public focusOnCarProtest(): void {
    if (this.currentZone !== 'mumbai_city') {
      this.setWorldZone('mumbai_city');
    } else {
      this.scene.background = new THREE.Color('#C7DCF0');
      this.scene.fog = new THREE.FogExp2('#C7DCF0', 0.0048);
    }
    // Keep VIP car safely parked on clear Civic Boulevard road & keep leader seated inside
    const safeCar = this.resolveCollisions(this.vipPos.x, this.vipPos.z, 2.2);
    this.vipPos.set(safeCar.x, 0, safeCar.z);
    this.vipSpeed = 0;
    this.vipSteer = 0;
    this.inVehicle = true;
    this.vehiclePhase = 'driving';
    this.playerPos.copy(this.vipPos);
    this.playerRig.group.visible = false;
    if (this.vipVehicle.seatedVipOccupant) this.vipVehicle.seatedVipOccupant.visible = true;
    // All police inside the car step out around the vehicle to form the defensive lathi ring
    this.vipVehicle.seatedPoliceOccupants.forEach((occ) => (occ.visible = false));
    this.escortSquad.forEach((o) => (o.rig.group.visible = false));

    this.vipVehicle.group.position.copy(this.vipPos);
    this.vipVehicle.group.rotation.y = this.vipYaw;
    this.protestCenter.copy(this.vipPos);

    this.callbacks.onVehicleStateChange?.(true, this.convoyActive, null);

    this.camYaw = this.vipYaw + 0.55;
    this.camPitch = 0.56;
    this.targetCamDist = 22;
    this.camDist = 22;
    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const vertDist = Math.sin(this.camPitch) * this.camDist + 2.4;
    this.camera.position.set(
      this.vipPos.x + Math.sin(this.camYaw) * horizDist,
      this.vipPos.y + vertDist,
      this.vipPos.z + Math.cos(this.camYaw) * horizDist
    );
    this.clampCameraClearOfBuildings(this.camera.position);
    this.camera.lookAt(this.vipPos.x, this.vipPos.y + 1.4, this.vipPos.z);
  }

  public focusOnProtest(location: ProtestLocationId): void {
    if (this.activeProtest?.surroundCar) {
      this.focusOnCarProtest();
      return;
    }
    if (this.currentZone !== 'mumbai_city') {
      this.setWorldZone('mumbai_city');
    } else {
      this.scene.background = new THREE.Color('#C7DCF0');
      this.scene.fog = new THREE.FogExp2('#C7DCF0', 0.0048);
    }
    const anchor = PROTEST_ANCHORS[location] || PROTEST_ANCHORS.vidhan_bhavan;
    this.teleportToLandmark(
      location === 'vidhan_bhavan'
        ? 'zone_vidhan'
        : location === 'mantralaya'
        ? 'zone_mantralaya'
        : location === 'bmc'
        ? 'zone_bmc'
        : 'zone_party_hq'
    );
    this.playerPos.set(anchor.x + 6.5, 0, anchor.z - 1.2);
    this.playerYaw = -Math.PI * 0.7;
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerYaw;
    this.camYaw = 0.45;
    this.camPitch = 0.46;
    this.targetCamDist = 18;
    this.camDist = 18;

    // Snap camera immediately so switching from Party HQ interior never crosses the dark void
    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const vertDist = Math.sin(this.camPitch) * this.camDist + 1.7;
    this.camera.position.set(
      this.playerPos.x + Math.sin(this.camYaw) * horizDist,
      this.playerPos.y + vertDist,
      this.playerPos.z + Math.cos(this.camYaw) * horizDist
    );
    this.clampCameraClearOfBuildings(this.camera.position);
    this.camera.lookAt(this.playerPos.x, this.playerPos.y + 1.55, this.playerPos.z);
  }

  private getNearestProtestLocation(pos: THREE.Vector3): ProtestLocationId {
    let best: ProtestLocationId = 'vidhan_bhavan';
    let bestDist = Infinity;
    (Object.entries(PROTEST_ANCHORS) as [ProtestLocationId, THREE.Vector3][]).forEach(([id, anchor]) => {
      const d = pos.distanceToSquared(anchor);
      if (d < bestDist) {
        bestDist = d;
        best = id;
      }
    });
    return best;
  }

  public triggerPlayerFightStrike(): void {
    if (this.paused || this.titlePanMode || this.currentZone !== 'mumbai_city' || this.vehiclePhase !== 'walking') {
      return;
    }
    this.playerStrikeTimer = 0.52;

    if (this.criminalHitCooldown > 0) return;

    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);

    // Check pedestrians within punch reach (2.4m)
    for (const ped of this.pedestrians) {
      if (ped.knockedDownTimer > 0) continue;
      const dx = ped.position.x - this.playerPos.x;
      const dz = ped.position.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      const dot = dist > 0.01 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      if (dist < 2.4 && dot > 0.1) {
        ped.knockedDownTimer = 5.5;
        ped.speedNorm = 0;
        this.criminalHitCooldown = 2.5;
        const loc = this.getNearestProtestLocation(this.playerPos);
        this.callbacks.onCriminalOffense?.(
          'street_assault',
          'Public Street Assault by Party Chief!',
          'You physically struck a Mumbai citizen in public! Eyewitnesses recorded the fight.',
          loc
        );
        return;
      }
    }

    // Also allow striking political NPCs nearby
    for (const npc of this.npcs) {
      if (npc.zone !== 'mumbai_city') continue;
      const dist = this.playerPos.distanceTo(npc.position);
      if (dist < 2.3) {
        this.criminalHitCooldown = 2.5;
        const loc = this.getNearestProtestLocation(this.playerPos);
        this.callbacks.onCriminalOffense?.(
          'street_assault',
          `Public Altercation With ${npc.name}!`,
          `You initiated a physical fight with ${npc.name} outside a public civic building.`,
          loc
        );
        return;
      }
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('click', this.onCanvasClick);
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    this.keys[e.code] = true;
    if (e.code === 'KeyE' && !e.repeat) {
      this.justPressedInteract = true;
    }
    if (e.code === 'KeyF' && !e.repeat) {
      this.justPressedVehicleToggle = true;
    }
    if (e.code === 'KeyQ' && !e.repeat) {
      this.triggerPlayerFightStrike();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private onBlur = (): void => {
    this.keys = {};
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprint = false;
    this.isDragging = false;
    this.activePointerId = null;
    this.canvasPointers.clear();
    this.lastPinchDist = null;
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.canvasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }

    if (this.canvasPointers.size === 2) {
      const pts = Array.from(this.canvasPointers.values());
      this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      this.dragMoved = true;
      return;
    }

    if (this.activePointerId === null) {
      this.activePointerId = e.pointerId;
      this.isDragging = true;
      this.dragMoved = false;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.canvasPointers.has(e.pointerId)) return;
    this.canvasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.titlePanMode || this.paused) return;

    if (this.canvasPointers.size >= 2) {
      const pts = Array.from(this.canvasPointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.lastPinchDist !== null) {
        const delta = dist - this.lastPinchDist;
        this.targetCamDist = THREE.MathUtils.clamp(this.targetCamDist - delta * 0.045, 7, 40);
      }
      this.lastPinchDist = dist;
      this.dragMoved = true;
      return;
    }

    if (!this.isDragging || this.activePointerId !== e.pointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) this.dragMoved = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const yawSens = e.pointerType === 'touch' ? 0.0088 : 0.006;
    const pitchSens = e.pointerType === 'touch' ? 0.0062 : 0.0045;
    this.camYaw -= dx * yawSens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * pitchSens, 0.14, 1.15);
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.canvasPointers.delete(e.pointerId);
    if (this.canvasPointers.size < 2) {
      this.lastPinchDist = null;
    }
    if (this.activePointerId === e.pointerId || e.type === 'pointercancel') {
      const nextEntry = this.canvasPointers.entries().next();
      if (!nextEntry.done) {
        const [nextId, pt] = nextEntry.value;
        this.activePointerId = nextId;
        this.lastPointerX = pt.x;
        this.lastPointerY = pt.y;
        this.isDragging = true;
      } else {
        this.activePointerId = null;
        this.isDragging = false;
      }
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.titlePanMode || this.paused) return;
    this.targetCamDist = THREE.MathUtils.clamp(this.targetCamDist + e.deltaY * 0.012, 7, 40);
  };

  private onCanvasClick = (e: MouseEvent): void => {
    if (this.dragMoved || this.titlePanMode || this.paused) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_mouseNdc, this.camera);
    const activeRoots =
      this.currentZone === 'mumbai_city'
        ? this.cityZones
        : this.currentZone === 'living_bungalow_interior'
        ? this.bungalowZones
        : this.hqZones;
    const hits = this.raycaster.intersectObjects(this.clickableMeshes, true);
    if (hits.length > 0) {
      const hitPoint = hits[0].point;

      // Click Summoned Visiting Leader directly to talk!
      if (
        (this.visitingLeaderState === 'waiting_to_talk' || this.visitingLeaderState === 'walking_to_player') &&
        this.visitingActorPos.distanceTo(hitPoint) < 2.6
      ) {
        this.callbacks.onTriggerInteraction({
          id: 'visiting_party_leader',
          label: `Talk with ${this.visitingLeaderName}`,
          subtitle: 'Discuss Party Loyalty, District Demands & Unity',
          actionType: 'talk_visiting_leader',
        });
        return;
      }

      // Click VIP Flagship SUV to enter/exit directly
      if (this.currentZone === 'mumbai_city' && this.vipPos.distanceTo(hitPoint) < 3.2) {
        this.toggleVehicleMode();
        return;
      }

      let bestDist = Infinity;
      let bestTarget: InteractiveTargetInfo | null = null;

      for (const z of activeRoots) {
        const d = z.position.distanceTo(hitPoint);
        if (d < 16 && d < bestDist) {
          bestDist = d;
          bestTarget = {
            id: z.id,
            label: z.label,
            subtitle: z.subtitle,
            actionType: z.actionType,
            roomName: z.roomName,
          };
        }
      }
      for (const n of this.npcs) {
        if (n.zone !== this.currentZone) continue;
        const d = n.position.distanceTo(hitPoint);
        if (d < 4 && d < bestDist) {
          bestDist = d;
          bestTarget = {
            id: n.id,
            label: n.name,
            subtitle: n.role,
            actionType: n.actionType,
            npcId: n.id,
          };
        }
      }
      if (bestTarget) {
        this.callbacks.onTriggerInteraction(bestTarget);
      }
    }
  };

  private resolveCollisions(nx: number, nz: number, r = 0.65): { x: number; z: number } {
    const colliders =
      this.currentZone === 'mumbai_city'
        ? this.cityColliders
        : this.currentZone === 'living_bungalow_interior'
        ? this.bungalowColliders
        : this.hqColliders;
    let x = nx;
    let z = nz;

    if (this.currentZone === 'mumbai_city') {
      x = THREE.MathUtils.clamp(x, -41.2, 68);
      z = THREE.MathUtils.clamp(z, -65, 65);
    } else {
      x = THREE.MathUtils.clamp(x, -19.5, 19.5);
      z = THREE.MathUtils.clamp(z, -14.5, 14.8);
    }

    for (const c of colliders) {
      if (x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) {
        const dxLeft = Math.abs(x - (c.minX - r));
        const dxRight = Math.abs(c.maxX + r - x);
        const dzTop = Math.abs(z - (c.minZ - r));
        const dzBot = Math.abs(c.maxZ + r - z);
        const minPen = Math.min(dxLeft, dxRight, dzTop, dzBot);
        if (minPen === dxLeft) x = c.minX - r;
        else if (minPen === dxRight) x = c.maxX + r;
        else if (minPen === dzTop) z = c.minZ - r;
        else z = c.maxZ + r;
      }
    }
    return { x, z };
  }

  private pushTrailSample(pos: THREE.Vector3, yaw: number): void {
    const head = this.trailPositions[0];
    if (head.distanceToSquared(pos) >= 0.36) {
      // Shift ring buffer cleanly without allocations
      for (let i = TRAIL_CAPACITY - 1; i > 0; i--) {
        this.trailPositions[i].copy(this.trailPositions[i - 1]);
        this.trailYaws[i] = this.trailYaws[i - 1];
      }
      this.trailPositions[0].copy(pos);
      this.trailYaws[0] = yaw;
    }
  }

  private updateConvoyAndPatrols(dt: number, elapsed: number): void {
    // Parked patrol cars outside Vidhan Bhavan, BMC, Mantralaya, Party HQ remain parked calmly
    for (const patrol of this.parkedPatrolCars) {
      animateVehicleRig(patrol, 0, 0, dt, elapsed, false);
    }

    if (!this.convoyActive) return;

    // ONLY move convoy when the player is seated inside the VIP SUV and driving!
    if (this.vehiclePhase === 'driving' && this.inVehicle) {
      const fwdX = Math.sin(this.vipYaw);
      const fwdZ = Math.cos(this.vipYaw);
      const isMoving = Math.abs(this.vipSpeed) > 0.25;

      for (const car of this.convoyCars) {
        if (car.slotOffset < 0) {
          // Rear 6 Police Thars follow exact breadcrumb trail behind VIP SUV
          const idx = Math.min(TRAIL_CAPACITY - 1, Math.abs(car.slotOffset) * 14);
          _targetPos.copy(this.trailPositions[idx]);
          const targetYaw = this.trailYaws[idx];

          const dist = car.position.distanceTo(_targetPos);
          if (dist > 0.06 || isMoving) {
            const damp = 1 - Math.exp(-7.5 * dt);
            car.position.lerp(_targetPos, damp);

            let yawDiff = targetYaw - car.yaw;
            while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
            while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
            car.yaw += yawDiff * damp;
            car.speed = THREE.MathUtils.damp(car.speed, dist > 0.12 ? Math.max(Math.abs(this.vipSpeed), dist * 4.2) : 0, 8, dt);
            car.steer = THREE.MathUtils.clamp(yawDiff * 1.4, -0.45, 0.45);
          } else {
            car.speed = THREE.MathUtils.damp(car.speed, 0, 12, dt);
            car.steer = THREE.MathUtils.damp(car.steer, 0, 12, dt);
          }
        } else {
          // Front 6 Police Thars lead smoothly ahead of VIP SUV
          const leadDist = car.slotOffset * 6.4;
          const rawX = this.vipPos.x + fwdX * leadDist;
          const rawZ = this.vipPos.z + fwdZ * leadDist;
          const resolved = this.resolveCollisions(rawX, rawZ, 1.35);
          _targetPos.set(resolved.x, 0, resolved.z);

          const dist = car.position.distanceTo(_targetPos);
          if (dist > 0.06 || isMoving) {
            const damp = 1 - Math.exp(-6.8 * dt);
            car.position.lerp(_targetPos, damp);

            let yawDiff = this.vipYaw - car.yaw;
            while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
            while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
            car.yaw += yawDiff * damp;
            car.speed = THREE.MathUtils.damp(car.speed, dist > 0.12 || isMoving ? Math.max(Math.abs(this.vipSpeed), dist * 3.4) : 0, 8, dt);
            car.steer = THREE.MathUtils.clamp(this.vipSteer, -0.45, 0.45);
          } else {
            car.speed = THREE.MathUtils.damp(car.speed, 0, 12, dt);
            car.steer = THREE.MathUtils.damp(car.steer, 0, 12, dt);
          }
        }

        car.rig.group.position.copy(car.position);
        car.rig.group.rotation.y = car.yaw;
        animateVehicleRig(car.rig, car.speed, car.steer, dt, elapsed, isMoving);
      }
    } else {
      // Not seated / walking: all 12 escort vehicles remain parked stationary where they stopped!
      for (const car of this.convoyCars) {
        car.speed = THREE.MathUtils.damp(car.speed, 0, 12, dt);
        car.steer = THREE.MathUtils.damp(car.steer, 0, 12, dt);
        car.rig.group.position.copy(car.position);
        car.rig.group.rotation.y = car.yaw;
        animateVehicleRig(car.rig, 0, car.steer, dt, elapsed, false);
      }
    }
  }

  private updateSecurityEscortSquad(dt: number, elapsed: number): void {
    if (this.currentZone !== 'mumbai_city') return;

    if (this.vehiclePhase === 'entering') {
      // Smooth boarding animation: 4 Police Officers board into the 4 interior VIP SUV seats + 4 board escort SUVs!
      const t = smoothstep01(this.transitionProgress);
      const boardFactor = Math.min(1, t / 0.78);

      this.escortSquad.forEach((officer, idx) => {
        if (idx < 4) {
          const side = idx % 2 === 0 ? -1.25 : 1.25;
          const foreAft = idx < 2 ? 0.18 : -0.82;
          _doorPos.set(
            this.vipPos.x + Math.cos(this.vipYaw) * side + Math.sin(this.vipYaw) * foreAft,
            0,
            this.vipPos.z - Math.sin(this.vipYaw) * side + Math.cos(this.vipYaw) * foreAft
          );
          officer.position.lerpVectors(this.officerStartPositions[idx], _doorPos, smoothstep01(boardFactor));

          _deltaVec.subVectors(_doorPos, officer.position);
          if (_deltaVec.lengthSq() > 0.002) {
            officer.yaw = Math.atan2(_deltaVec.x, _deltaVec.z);
          }

          if (t >= 0.75) {
            officer.rig.group.visible = false;
            if (this.vipVehicle.seatedPoliceOccupants[idx]) {
              this.vipVehicle.seatedPoliceOccupants[idx].visible = true;
            }
          } else {
            officer.rig.group.visible = true;
          }
          officer.rig.group.position.copy(officer.position);
          officer.rig.group.rotation.y = officer.yaw;
          animateHumanRig(officer.rig, 1.05, elapsed, officer.phase, dt, false);
        } else {
          const escortTarget = this.convoyCars[idx === 4 || idx === 5 ? 5 : 6]?.position ?? this.vipPos;
          const side = idx % 2 === 0 ? -1.2 : 1.2;
          _doorPos.set(escortTarget.x + side, 0, escortTarget.z);
          officer.position.lerpVectors(this.officerStartPositions[idx], _doorPos, smoothstep01(boardFactor));
          _deltaVec.subVectors(_doorPos, officer.position);
          if (_deltaVec.lengthSq() > 0.002) {
            officer.yaw = Math.atan2(_deltaVec.x, _deltaVec.z);
          }
          officer.rig.group.visible = t < 0.85;
          officer.rig.group.position.copy(officer.position);
          officer.rig.group.rotation.y = officer.yaw;
          animateHumanRig(officer.rig, 1.05, elapsed, officer.phase, dt, false);
        }
      });
      return;
    }

    if (this.vehiclePhase === 'driving') {
      for (const officer of this.escortSquad) {
        officer.rig.group.visible = false;
      }
      return;
    }

    // Walking or Exiting: all 8 officers smoothly walk into the 360-degree security ring around the player!
    const ringAnchor = this.vehiclePhase === 'exiting' ? this.enterExitTargetPos : this.playerPos;
    for (const officer of this.escortSquad) {
      if (!officer.rig.group.visible) officer.rig.group.visible = true;

      const slotX = ringAnchor.x + Math.cos(officer.angleOffset) * officer.ringRadius;
      const slotZ = ringAnchor.z + Math.sin(officer.angleOffset) * officer.ringRadius;
      const resolved = this.resolveCollisions(slotX, slotZ, 0.55);
      _targetPos.set(resolved.x, 0, resolved.z);

      _deltaVec.subVectors(_targetPos, officer.position);
      const dist = _deltaVec.length();

      if (dist > 0.25) {
        const moveSpeed = dist > 4.5 ? 7.4 : Math.min(5.2, dist * 3.4);
        _deltaVec.normalize();
        officer.position.x += _deltaVec.x * moveSpeed * dt;
        officer.position.z += _deltaVec.z * moveSpeed * dt;

        const targetYaw = Math.atan2(_deltaVec.x, _deltaVec.z);
        let diff = targetYaw - officer.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        officer.yaw += diff * Math.min(1, dt * 10);
        officer.speedNorm = THREE.MathUtils.damp(officer.speedNorm, moveSpeed / 5.0, 10, dt);
      } else {
        const outwardYaw = Math.atan2(
          officer.position.x - ringAnchor.x,
          officer.position.z - ringAnchor.z
        );
        let diff = outwardYaw - officer.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        officer.yaw += diff * Math.min(1, dt * 6);
        officer.speedNorm = THREE.MathUtils.damp(officer.speedNorm, 0, 10, dt);
      }

      officer.rig.group.position.copy(officer.position);
      officer.rig.group.rotation.y = officer.yaw;
      animateHumanRig(
        officer.rig,
        officer.speedNorm,
        elapsed,
        officer.phase,
        dt,
        officer.speedNorm < 0.08
      );
    }
  }

  private updateSimulation(dt: number, elapsed: number): void {
    if (this.seaUniforms) {
      this.seaUniforms.uTime.value = elapsed;
    }
    if (this.metroCompleted && this.metroTrainGroup) {
      this.metroTrainGroup.position.z = Math.sin(elapsed * 0.28) * 46;
    }

    // Idle animations for stationed police guards & political NPCs
    for (const npc of this.npcs) {
      if (npc.zone !== this.currentZone) continue;
      animateHumanRig(npc.rig, 0, elapsed, npc.phase, dt, npc.guardStance);
    }

    if (this.titlePanMode) {
      const angle = elapsed * 0.14;
      this.camera.position.set(Math.sin(angle) * 52, 22 + Math.sin(elapsed * 0.25) * 3, Math.cos(angle) * 52);
      this.camera.lookAt(0, 6, -4);
      this.updateConvoyAndPatrols(dt, elapsed);
      this.updateCivilianPedestrians(dt, elapsed);
      return;
    }

    if (this.paused) {
      this.justPressedInteract = false;
      this.justPressedVehicleToggle = false;
      return;
    }

    this.playerStrikeTimer = Math.max(0, this.playerStrikeTimer - dt);
    this.criminalHitCooldown = Math.max(0, this.criminalHitCooldown - dt);

    if (this.justPressedVehicleToggle) {
      this.justPressedVehicleToggle = false;
      this.toggleVehicleMode();
    }

    // Smooth Camera Distance Damping
    this.camDist = THREE.MathUtils.damp(this.camDist, this.targetCamDist, 6.5, dt);

    // Handle Smooth Vehicle Enter / Exit Transitions, Driving, or On-Foot Walking
    if (this.vehiclePhase === 'entering' && this.currentZone === 'mumbai_city') {
      this.transitionProgress = Math.min(1, this.transitionProgress + dt / 0.95);
      const t = smoothstep01(this.transitionProgress);
      const sideDoorX = this.vipPos.x - Math.cos(this.vipYaw) * 1.25;
      const sideDoorZ = this.vipPos.z + Math.sin(this.vipYaw) * 1.25;
      _doorPos.set(sideDoorX, 0, sideDoorZ);

      if (t < 0.65) {
        const wt = smoothstep01(t / 0.65);
        this.playerPos.lerpVectors(this.enterStartPos, _doorPos, wt);
        this.playerPos.y = 0;
        _deltaVec.subVectors(_doorPos, this.enterStartPos);
        if (_deltaVec.lengthSq() > 0.01) {
          this.playerYaw = Math.atan2(_deltaVec.x, _deltaVec.z);
        }
        this.playerRig.group.visible = true;
        animateHumanRig(this.playerRig, 1.0, elapsed, 0, dt, false);
      } else {
        const climbT = smoothstep01((t - 0.65) / 0.35);
        this.playerPos.lerpVectors(_doorPos, this.vipPos, climbT);
        this.playerPos.y = climbT * 0.5;
        this.playerYaw = this.vipYaw;
        if (climbT < 0.85) {
          this.playerRig.group.visible = true;
          animateHumanRig(this.playerRig, 0.35, elapsed, 0, dt, false);
        } else {
          this.playerRig.group.visible = false;
          if (this.vipVehicle.seatedVipOccupant) {
            this.vipVehicle.seatedVipOccupant.visible = true;
          }
        }
      }

      this.playerRig.group.position.copy(this.playerPos);
      this.playerRig.group.rotation.y = this.playerYaw;
      animateVehicleRig(this.vipVehicle, 0, 0, dt, elapsed, false);

      if (this.transitionProgress >= 1) {
        this.vehiclePhase = 'driving';
        this.inVehicle = true;
        this.playerRig.group.visible = false;
        this.playerPos.copy(this.vipPos);
        this.playerPos.y = 0;
        if (this.vipVehicle.seatedVipOccupant) this.vipVehicle.seatedVipOccupant.visible = true;
        this.vipVehicle.seatedPoliceOccupants.forEach((occ) => (occ.visible = true));

        // Seed fresh breadcrumb trail aligned with current VIP SUV position & yaw
        const fwdX = Math.sin(this.vipYaw);
        const fwdZ = Math.cos(this.vipYaw);
        for (let i = 0; i < TRAIL_CAPACITY; i++) {
          this.trailPositions[i].set(this.vipPos.x - fwdX * i * 0.45, 0, this.vipPos.z - fwdZ * i * 0.45);
          this.trailYaws[i] = this.vipYaw;
        }
        this.callbacks.onVehicleStateChange?.(true, this.convoyActive, null);
      }
    } else if (this.vehiclePhase === 'exiting' && this.currentZone === 'mumbai_city') {
      this.transitionProgress = Math.min(1, this.transitionProgress + dt / 0.85);
      const t = smoothstep01(this.transitionProgress);
      this.playerPos.lerpVectors(this.enterStartPos, this.enterExitTargetPos, t);
      this.playerPos.y = (1 - t) * 0.42;

      _deltaVec.subVectors(this.enterExitTargetPos, this.enterStartPos);
      if (_deltaVec.lengthSq() > 0.01) {
        this.playerYaw = Math.atan2(_deltaVec.x, _deltaVec.z);
      }
      this.playerRig.group.visible = true;
      this.playerRig.group.position.copy(this.playerPos);
      this.playerRig.group.rotation.y = this.playerYaw;
      animateHumanRig(this.playerRig, 0.8, elapsed, 0, dt, false);
      animateVehicleRig(this.vipVehicle, 0, 0, dt, elapsed, false);

      if (this.transitionProgress >= 1) {
        this.vehiclePhase = 'walking';
        this.playerPos.y = 0;
        this.playerRig.group.position.copy(this.playerPos);
        this.callbacks.onVehicleStateChange?.(false, this.convoyActive, null);
      }
    } else if (this.vehiclePhase === 'driving' && this.inVehicle && this.currentZone === 'mumbai_city') {
      const carBlockedByCrowd = Boolean(
        this.activeProtest?.active &&
          this.activeProtest?.surroundCar &&
          !this.protestDispersedNotified &&
          (this.activeProtest.currentOrder === 'cordon' || this.activeProtest.currentOrder === 'none')
      );

      // Keep police seats empty whenever police have stepped out around the car to protect the leader
      if (this.activeProtest?.active && this.activeProtest?.surroundCar) {
        this.vipVehicle.seatedPoliceOccupants.forEach((occ) => (occ.visible = false));
      }

      const kbdThrottle =
        (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
        (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
      const kbdSteer =
        (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) -
        (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0);
      const throttle = carBlockedByCrowd ? 0 : THREE.MathUtils.clamp(kbdThrottle + this.touchMoveY, -1, 1);
      const steerInput = THREE.MathUtils.clamp(kbdSteer - this.touchMoveX, -1, 1);
      const maxSpeed = this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchSprint ? 24 : 16;

      if (carBlockedByCrowd) {
        this.vipSpeed = 0;
        this.vipSteer = THREE.MathUtils.damp(this.vipSteer, steerInput * 0.3, 9, dt);
      } else {
        const targetSpeed = throttle * maxSpeed * (throttle < 0 ? 0.5 : 1);
        this.vipSpeed = THREE.MathUtils.damp(this.vipSpeed, targetSpeed, Math.abs(throttle) > 0.05 ? 4.2 : 4.8, dt);
        this.vipSteer = THREE.MathUtils.damp(this.vipSteer, steerInput * 0.42, 9, dt);

        if (Math.abs(this.vipSpeed) > 0.25) {
          const turnSign = this.vipSpeed >= 0 ? 1 : -1;
          this.vipYaw += steerInput * turnSign * 1.85 * Math.min(1, Math.abs(this.vipSpeed) / 7) * dt;
        }

        const nextX = this.vipPos.x + Math.sin(this.vipYaw) * this.vipSpeed * dt;
        const nextZ = this.vipPos.z + Math.cos(this.vipYaw) * this.vipSpeed * dt;
        const resolved = this.resolveCollisions(nextX, nextZ, 1.45);
        this.vipPos.set(resolved.x, 0, resolved.z);
        this.playerPos.copy(this.vipPos);
      }

      this.vipVehicle.group.position.copy(this.vipPos);
      this.vipVehicle.group.rotation.y = this.vipYaw;
      animateVehicleRig(this.vipVehicle, this.vipSpeed, this.vipSteer, dt, elapsed, false);
      if (!carBlockedByCrowd) {
        this.pushTrailSample(this.vipPos, this.vipYaw);
      }
    } else {
      // On-Foot Walking (Keyboard + Mobile Touch Analog Joystick)
      let moveForward = this.touchMoveY;
      let moveRight = this.touchMoveX;
      if (this.keys['KeyW'] || this.keys['ArrowUp']) moveForward += 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) moveForward -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) moveRight += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveRight -= 1;

      let speedNorm = 0;
      const inputMag = Math.hypot(moveForward, moveRight);
      if (inputMag > 0.08) {
        _forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
        _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
        _moveDir.set(0, 0, 0).addScaledVector(_forward, moveForward).addScaledVector(_right, moveRight).normalize();

        const analogScale = Math.min(1, inputMag);
        const sprint = this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchSprint ? 1.55 : 1;
        const moveSpeed = 7.6 * sprint * analogScale;
        const nextX = this.playerPos.x + _moveDir.x * moveSpeed * dt;
        const nextZ = this.playerPos.z + _moveDir.z * moveSpeed * dt;
        const resolved = this.resolveCollisions(nextX, nextZ, 0.65);
        this.playerPos.x = resolved.x;
        this.playerPos.z = resolved.z;

        const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, dt * 12);
        speedNorm = sprint * analogScale;
      }

      this.playerRig.group.position.copy(this.playerPos);
      this.playerRig.group.rotation.y = this.playerYaw;
      animateHumanRig(
        this.playerRig,
        speedNorm,
        elapsed,
        0,
        dt,
        this.playerStrikeTimer > 0 ? 'player_fight' : false
      );

      if (this.currentZone === 'mumbai_city') {
        animateVehicleRig(this.vipVehicle, 0, 0, dt, elapsed, false);
      }
    }

    if (this.currentZone === 'mumbai_city') {
      this.updateConvoyAndPatrols(dt, elapsed);
      this.updateSecurityEscortSquad(dt, elapsed);
      this.updateProtestAndRiotControl(dt, elapsed);
      this.updateCivilianPedestrians(dt, elapsed);
    }

    // Update Summoned Party Leader Car Arrival & Meeting
    this.updateVisitingLeader(dt, elapsed);

    // Smoothly damped third-person camera
    const targetAnchor = this.vehiclePhase === 'driving' ? this.vipPos : this.playerPos;
    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const vertDist = Math.sin(this.camPitch) * this.camDist + (this.vehiclePhase === 'driving' ? 2.4 : 1.7);
    _desiredCamPos.set(
      targetAnchor.x + Math.sin(this.camYaw) * horizDist,
      targetAnchor.y + vertDist,
      targetAnchor.z + Math.cos(this.camYaw) * horizDist
    );
    this.clampCameraClearOfBuildings(_desiredCamPos);
    const camLambda = 1 - Math.exp(-8.5 * dt);
    this.camera.position.lerp(_desiredCamPos, camLambda);
    _lookTarget.set(targetAnchor.x, targetAnchor.y + (this.vehiclePhase === 'driving' ? 1.4 : 1.55), targetAnchor.z);
    this.camera.lookAt(_lookTarget);

    // Nearest Interactive Target Detection
    const zones =
      this.currentZone === 'mumbai_city'
        ? this.cityZones
        : this.currentZone === 'living_bungalow_interior'
        ? this.bungalowZones
        : this.hqZones;
    let nearest: InteractiveTargetInfo | null = null;
    let minD = Infinity;

    if (
      (this.visitingLeaderState === 'waiting_to_talk' || this.visitingLeaderState === 'walking_to_player') &&
      this.visitingLeaderZone === this.currentZone
    ) {
      const ld = targetAnchor.distanceTo(this.visitingActorPos);
      if (ld <= 4.2) {
        minD = ld;
        nearest = {
          id: 'visiting_party_leader',
          label: `Talk with ${this.visitingLeaderName}`,
          subtitle: 'Arrived in Car — Discuss Loyalty, Demands & Party Unity (E)',
          actionType: 'talk_visiting_leader',
        };
      }
    }

    for (const z of zones) {
      const dist = targetAnchor.distanceTo(z.position);
      if (dist <= z.radius && dist < minD) {
        minD = dist;
        nearest = {
          id: z.id,
          label: z.label,
          subtitle: z.subtitle,
          actionType: z.actionType,
          roomName: z.roomName,
        };
      }
    }

    if (this.vehiclePhase === 'walking') {
      if (this.currentZone === 'mumbai_city') {
        const carDist = this.playerPos.distanceTo(this.vipPos);
        if (carDist <= 4.8 && carDist < minD) {
          minD = carDist;
          nearest = {
            id: 'vip_flagship_suv',
            label: 'VIP Flagship SUV',
            subtitle: 'Enter & Drive (4 Police Guards inside + 12-Car Convoy · Press E or F)',
            actionType: 'toggle_vehicle',
          };
        }
      }

      for (const n of this.npcs) {
        if (n.zone !== this.currentZone) continue;
        const dist = this.playerPos.distanceTo(n.position);
        if (dist <= 3.1 && dist < minD) {
          minD = dist;
          nearest = {
            id: n.id,
            label: n.name,
            subtitle: n.role,
            actionType: n.actionType,
            npcId: n.id,
          };
        }
      }
    }

    const nextId = nearest?.id ?? null;
    if (nextId !== this.lastNearestId) {
      this.lastNearestId = nextId;
      this.callbacks.onNearestTargetChange(nearest);
    }

    if (this.justPressedInteract) {
      this.justPressedInteract = false;
      if (nearest) {
        this.callbacks.onTriggerInteraction(nearest);
      }
    }
  }

  private updateVisitingLeader(dt: number, elapsed: number): void {
    if (this.visitingLeaderState === 'idle') return;
    this.visitingPhase += dt;

    if (this.visitingLeaderState === 'driving_in') {
      this.visitingCarProgress = Math.min(1, this.visitingCarProgress + dt / 2.2);
      const t = smoothstep01(this.visitingCarProgress);
      this.visitingCarPos.lerpVectors(this.visitingCarStart, this.visitingCarTarget, t);
      this.visitingLeaderCar.group.position.copy(this.visitingCarPos);
      this.visitingLeaderCar.group.rotation.y = this.visitingCarYaw;
      const carSpd = this.visitingCarProgress < 0.96 ? 11.5 * (1 - t * 0.5) : 0;
      animateVehicleRig(this.visitingLeaderCar, carSpd, 0, dt, elapsed, false);

      if (this.visitingCarProgress >= 1) {
        // Leader steps out of SUV and walks up to player
        if (this.visitingLeaderCar.seatedVipOccupant) {
          this.visitingLeaderCar.seatedVipOccupant.visible = false;
        }
        this.visitingActorPos.set(
          this.visitingCarPos.x + Math.cos(this.visitingCarYaw) * 1.6,
          0,
          this.visitingCarPos.z - Math.sin(this.visitingCarYaw) * 1.6
        );
        this.visitingLeaderRig.group.position.copy(this.visitingActorPos);
        this.visitingLeaderRig.group.visible = true;
        this.visitingLeaderState = 'walking_to_player';
      }
      return;
    }

    if (this.visitingLeaderState === 'walking_to_player') {
      if (this.currentZone === 'mumbai_city') {
        animateVehicleRig(this.visitingLeaderCar, 0, 0, dt, elapsed, false);
      }
      // Meet point 2.2m in front of player
      _targetPos.set(
        this.playerPos.x + Math.sin(this.playerYaw) * 2.2,
        0,
        this.playerPos.z + Math.cos(this.playerYaw) * 2.2
      );
      _deltaVec.subVectors(_targetPos, this.visitingActorPos);
      const dist = _deltaVec.length();
      if (dist > 0.35) {
        _deltaVec.normalize();
        const spd = Math.min(4.8, Math.max(2.4, dist * 2.5));
        const safe = this.resolveCollisions(
          this.visitingActorPos.x + _deltaVec.x * spd * dt,
          this.visitingActorPos.z + _deltaVec.z * spd * dt,
          0.55
        );
        this.visitingActorPos.set(safe.x, 0, safe.z);
        this.visitingActorYaw = Math.atan2(_deltaVec.x, _deltaVec.z);
        this.visitingLeaderRig.group.position.copy(this.visitingActorPos);
        this.visitingLeaderRig.group.rotation.y = this.visitingActorYaw;
        animateHumanRig(this.visitingLeaderRig, 0.9, elapsed, 0.4, dt, false);
      } else {
        this.visitingLeaderState = 'waiting_to_talk';
        if (!this.visitingArrivedNotified) {
          this.visitingArrivedNotified = true;
          this.callbacks.onSummonedLeaderArrived?.(this.visitingLeaderName);
        }
      }
      return;
    }

    if (this.visitingLeaderState === 'waiting_to_talk') {
      if (this.currentZone === 'mumbai_city') {
        animateVehicleRig(this.visitingLeaderCar, 0, 0, dt, elapsed, false);
      }
      // Face player respectfully while waiting to talk
      this.visitingActorYaw = Math.atan2(
        this.playerPos.x - this.visitingActorPos.x,
        this.playerPos.z - this.visitingActorPos.z
      );
      this.visitingLeaderRig.group.position.copy(this.visitingActorPos);
      this.visitingLeaderRig.group.rotation.y = this.visitingActorYaw;
      animateHumanRig(this.visitingLeaderRig, 0, elapsed, 0.4, dt, false);
      return;
    }

    if (this.visitingLeaderState === 'walking_to_car') {
      _targetPos.set(
        this.visitingCarPos.x + Math.cos(this.visitingCarYaw) * 1.4,
        0,
        this.visitingCarPos.z - Math.sin(this.visitingCarYaw) * 1.4
      );
      _deltaVec.subVectors(_targetPos, this.visitingActorPos);
      const dist = _deltaVec.length();
      if (dist > 0.45) {
        _deltaVec.normalize();
        this.visitingActorPos.x += _deltaVec.x * 4.2 * dt;
        this.visitingActorPos.z += _deltaVec.z * 4.2 * dt;
        this.visitingActorYaw = Math.atan2(_deltaVec.x, _deltaVec.z);
        this.visitingLeaderRig.group.position.copy(this.visitingActorPos);
        this.visitingLeaderRig.group.rotation.y = this.visitingActorYaw;
        animateHumanRig(this.visitingLeaderRig, 0.9, elapsed, 0.4, dt, false);
      } else {
        this.visitingLeaderRig.group.visible = false;
        if (this.visitingLeaderCar.seatedVipOccupant) this.visitingLeaderCar.seatedVipOccupant.visible = true;
        this.visitingCarProgress = 0;
        this.visitingLeaderState = 'driving_out';
      }
      return;
    }

    if (this.visitingLeaderState === 'driving_out') {
      this.visitingCarProgress = Math.min(1, this.visitingCarProgress + dt / 2.0);
      const t = smoothstep01(this.visitingCarProgress);
      this.visitingCarPos.lerpVectors(this.visitingCarTarget, this.visitingCarStart, t);
      this.visitingCarYaw = Math.atan2(
        this.visitingCarStart.x - this.visitingCarTarget.x,
        this.visitingCarStart.z - this.visitingCarTarget.z
      );
      this.visitingLeaderCar.group.position.copy(this.visitingCarPos);
      this.visitingLeaderCar.group.rotation.y = this.visitingCarYaw;
      animateVehicleRig(this.visitingLeaderCar, 12.0, 0, dt, elapsed, false);

      if (this.visitingCarProgress >= 1) {
        this.visitingLeaderCar.group.visible = false;
        this.visitingLeaderState = 'idle';
      }
    }
  }

  private updateProtestAndRiotControl(dt: number, elapsed: number): void {
    const protest = this.activeProtest;
    if (!protest || !protest.active) return;

    const surroundCar = Boolean(protest.surroundCar);
    if (surroundCar) {
      this.protestCenter.copy(this.vipPos);
    }

    const order = protest.currentOrder;
    if (order === 'lathi_charge' || order === 'dialogue' || order === 'military_protection') {
      this.protestOrderTimer += dt;
    }

    if (protest.againstPlayer) {
      this.criminalProtestTimer += dt;
    }

    const visibleCrowdLimit = Math.min(this.protesters.length, protest.crowdCount || (surroundCar ? 100 : 16));

    // 1. Update Riot / Car-Protection Police Squad (armed with wooden lathis!)
    if (protest.policeCalled) {
      for (let rIdx = 0; rIdx < this.riotPolice.length; rIdx++) {
        const r = this.riotPolice[rIdx];
        if (!r.rig.group.visible) r.rig.group.visible = true;
        let policeAction: HumanActionMode = 'guard';

        if (order === 'lathi_charge' && !protest.againstPlayer && visibleCrowdLimit > 0) {
          const targetProtester = this.protesters[(r.targetIdx + rIdx) % visibleCrowdLimit];
          if (this.protestOrderTimer < 3.4 && targetProtester) {
            // Sprint & engage protesters directly with swinging wooden lathis (only on explicit player order!)
            _targetPos.copy(targetProtester.position);
            if (!surroundCar) _targetPos.z -= 1.05;
            _deltaVec.subVectors(_targetPos, r.position);
            const dist = _deltaVec.length();
            if (dist > 0.55) {
              const spd = Math.min(8.2, dist * 4.2);
              _deltaVec.normalize();
              r.position.x += _deltaVec.x * spd * dt;
              r.position.z += _deltaVec.z * spd * dt;
              r.yaw = Math.atan2(_deltaVec.x, _deltaVec.z);
              r.speedNorm = spd / 4.8;
            } else {
              r.yaw = Math.atan2(
                targetProtester.position.x - r.position.x,
                targetProtester.position.z - r.position.z
              );
              r.speedNorm = 0;
            }
            policeAction = dist < 2.2 ? 'lathi_strike' : 'default';
          } else {
            const offset = surroundCar ? r.carRingOffset : r.cordonOffset;
            _targetPos.copy(this.protestCenter).add(offset);
            _deltaVec.subVectors(_targetPos, r.position);
            const dist = _deltaVec.length();
            if (dist > 0.25) {
              _deltaVec.normalize();
              r.position.x += _deltaVec.x * 4.5 * dt;
              r.position.z += _deltaVec.z * 4.5 * dt;
              r.yaw = Math.atan2(_deltaVec.x, _deltaVec.z);
              r.speedNorm = 0.9;
              policeAction = 'default';
            } else {
              r.yaw = surroundCar ? Math.atan2(r.carRingOffset.x, r.carRingOffset.z) : 0;
              r.speedNorm = 0;
              policeAction = 'guard';
            }
          }
        } else {
          // Hold defensive wooden-lathi ring around the car / landmark WITHOUT hitting any protester
          if (surroundCar) {
            _targetPos.set(
              this.protestCenter.x + r.carRingOffset.x,
              0,
              this.protestCenter.z + r.carRingOffset.z
            );
          } else {
            const stepAside = order === 'dialogue' ? (r.cordonOffset.x >= 0 ? 3.2 : -3.2) : 0;
            _targetPos.set(
              this.protestCenter.x + r.cordonOffset.x + stepAside,
              0,
              this.protestCenter.z + r.cordonOffset.z
            );
          }
          _deltaVec.subVectors(_targetPos, r.position);
          const dist = _deltaVec.length();
          if (dist > 0.22) {
            const spd = dist > 3 ? 6.5 : Math.min(4.8, dist * 3.5);
            _deltaVec.normalize();
            r.position.x += _deltaVec.x * spd * dt;
            r.position.z += _deltaVec.z * spd * dt;
            r.yaw = Math.atan2(_deltaVec.x, _deltaVec.z);
            r.speedNorm = spd / 4.8;
            policeAction = 'default';
          } else {
            r.yaw = surroundCar ? Math.atan2(r.carRingOffset.x, r.carRingOffset.z) : 0;
            r.speedNorm = 0;
            policeAction = 'guard';
          }
        }

        r.rig.group.position.copy(r.position);
        r.rig.group.rotation.y = r.yaw;
        animateHumanRig(r.rig, r.speedNorm, elapsed, r.phase, dt, policeAction);
      }
    }

    // 2. Update Military Protection Convoy Vehicles & Soldiers (when called while seated in car)
    if (protest.militaryCalled || order === 'military_protection') {
      const convoyT = smoothstep01(Math.min(1, this.protestOrderTimer / 1.8));
      for (const mv of this.militaryVehicles) {
        if (!mv.rig.group.visible) mv.rig.group.visible = true;
        mv.position.lerpVectors(mv.startPos, mv.targetPos, convoyT);
        mv.rig.group.position.copy(mv.position);
        mv.rig.group.rotation.y = mv.yaw;
        const mvSpd = convoyT < 0.98 ? 8.5 * (1 - convoyT * 0.5) : 0;
        animateVehicleRig(mv.rig, mvSpd, 0, dt, elapsed, true);
      }

      const perimeterRadius = THREE.MathUtils.lerp(15.5, 6.2, smoothstep01(Math.min(1, this.protestOrderTimer / 2.6)));
      for (const ms of this.militarySoldiers) {
        if (!ms.rig.group.visible) ms.rig.group.visible = true;
        _targetPos.set(
          this.protestCenter.x + Math.cos(ms.ringAngle) * perimeterRadius,
          0,
          this.protestCenter.z + Math.sin(ms.ringAngle) * perimeterRadius
        );
        _deltaVec.subVectors(_targetPos, ms.position);
        const dist = _deltaVec.length();
        let soldierMode: HumanActionMode = 'guard';
        if (dist > 0.25) {
          const spd = Math.min(6.4, Math.max(2.6, dist * 2.2));
          _deltaVec.normalize();
          ms.position.x += _deltaVec.x * spd * dt;
          ms.position.z += _deltaVec.z * spd * dt;
          ms.yaw = Math.atan2(_deltaVec.x, _deltaVec.z);
          ms.speedNorm = spd / 4.8;
          soldierMode = 'default';
        } else {
          // Face outward toward crowd while shielding the VIP car
          ms.yaw = Math.atan2(Math.cos(ms.ringAngle), Math.sin(ms.ringAngle));
          ms.speedNorm = 0;
          soldierMode = 'guard';
        }
        ms.rig.group.position.copy(ms.position);
        ms.rig.group.rotation.y = ms.yaw;
        animateHumanRig(ms.rig, ms.speedNorm, elapsed, ms.phase, dt, soldierMode);
      }
    }

    // 3. Update up to 100 Protesters
    for (let i = 0; i < this.protesters.length; i++) {
      const p = this.protesters[i];
      if (i >= visibleCrowdLimit) {
        if (p.rig.group.visible) p.rig.group.visible = false;
        continue;
      }
      if (!p.rig.group.visible) p.rig.group.visible = true;

      if (p.knockedDownTimer > 0) {
        p.knockedDownTimer = Math.max(0, p.knockedDownTimer - dt);
        p.rig.group.position.copy(p.position);
        p.rig.group.rotation.y = p.yaw;
        animateHumanRig(p.rig, 0, elapsed, p.phase, dt, 'knocked_down');
        continue;
      }

      // When surrounding the player's car, car speed is locked & player CANNOT hit any protester!
      if (
        !surroundCar &&
        this.vehiclePhase === 'driving' &&
        this.inVehicle &&
        Math.abs(this.vipSpeed) > 3.2 &&
        this.criminalHitCooldown <= 0
      ) {
        const hitDistSq = p.position.distanceToSquared(this.vipPos);
        if (hitDistSq < 3.4) {
          p.knockedDownTimer = 5.5;
          this.vipSpeed *= 0.12;
          this.criminalHitCooldown = 3.0;
          const loc = this.getNearestProtestLocation(this.vipPos);
          this.callbacks.onCriminalOffense?.(
            'car_accident',
            'VIP SUV Ran Into Street Protester!',
            'Your speeding VIP SUV struck a demonstrator on the road, causing an accident.',
            loc
          );
          p.rig.group.position.copy(p.position);
          animateHumanRig(p.rig, 0, elapsed, p.phase, dt, 'knocked_down');
          continue;
        }
      }

      const activeFleeDir = surroundCar ? p.surroundFleeDir : p.fleeDir;
      let action: HumanActionMode = 'protest_chant';

      if (order === 'lathi_charge' && !protest.againstPlayer) {
        if (this.protestOrderTimer < 2.6) {
          // Real Clash: Front row briefly pushes back, then recoils & stumbles backward from police sticks!
          const fightingBack = p.stubbornFighter && this.protestOrderTimer < 1.1;
          action = fightingBack ? 'protest_pushback' : 'hit_recoil';
          const pushSpeed = fightingBack ? 0.35 : 3.1;
          p.position.x += activeFleeDir.x * pushSpeed * dt;
          p.position.z += activeFleeDir.z * pushSpeed * dt;
          p.yaw = Math.atan2(this.protestCenter.x - p.position.x, this.protestCenter.z - p.position.z);
          p.speedNorm = 0;
        } else {
          // Crowd breaks and sprints away in dispersal!
          action = 'flee';
          const fleeSpd = 6.8;
          p.position.x += activeFleeDir.x * fleeSpd * dt;
          p.position.z += activeFleeDir.z * fleeSpd * dt;
          p.yaw = Math.atan2(activeFleeDir.x, activeFleeDir.z);
          p.speedNorm = 1.6;
        }
      } else if (order === 'military_protection' && !protest.againstPlayer) {
        // Military escorts the 100 protesters cleanly away from the car WITHOUT hitting anyone
        action = 'flee';
        const clearSpd = this.protestOrderTimer < 1.0 ? 1.8 : 4.8;
        p.position.x += activeFleeDir.x * clearSpd * dt;
        p.position.z += activeFleeDir.z * clearSpd * dt;
        p.yaw = Math.atan2(activeFleeDir.x, activeFleeDir.z);
        p.speedNorm = clearSpd / 4.5;
      } else if (order === 'dialogue' && !protest.againstPlayer) {
        // Protesters calm down, lower placards, and walk peacefully away
        action = 'default';
        p.position.x += activeFleeDir.x * 3.4 * dt;
        p.position.z += activeFleeDir.z * 3.4 * dt;
        p.yaw = Math.atan2(activeFleeDir.x, activeFleeDir.z);
        p.speedNorm = 0.85;
      } else {
        // Active chanting & crowding around the VIP car / landmark steps (held back by police lathi line!)
        const swayX = Math.sin(elapsed * 2.2 + p.phase) * 0.24;
        const surgeZ = Math.cos(elapsed * 3.0 + p.phase) * 0.22;
        const baseOff = surroundCar ? p.surroundOffset : p.homeOffset;
        _targetPos.set(
          this.protestCenter.x + baseOff.x + swayX,
          0,
          this.protestCenter.z + baseOff.z + surgeZ
        );
        p.position.lerp(_targetPos, Math.min(1, dt * 4));
        p.yaw = surroundCar
          ? Math.atan2(this.protestCenter.x - p.position.x, this.protestCenter.z - p.position.z)
          : Math.PI + Math.sin(elapsed * 1.5 + p.phase) * 0.14;
        p.speedNorm = 0;
        action = 'protest_chant';
      }

      p.rig.group.position.copy(p.position);
      p.rig.group.rotation.y = p.yaw;
      animateHumanRig(p.rig, p.speedNorm, elapsed, p.phase, dt, action);
    }

    // Anti-player criminal protest escalates into Forced Resignation after public confrontation
    if (protest.againstPlayer && !this.criminalEscalatedNotified && this.criminalProtestTimer >= 5.2) {
      this.criminalEscalatedNotified = true;
      this.callbacks.onCriminalProtestEscalated?.();
      return;
    }

    // Complete dispersal cleanly
    if (
      !protest.againstPlayer &&
      !this.protestDispersedNotified &&
      ((order === 'lathi_charge' && this.protestOrderTimer >= 5.0) ||
        (order === 'military_protection' && this.protestOrderTimer >= 4.5) ||
        (order === 'dialogue' && this.protestOrderTimer >= 3.4))
    ) {
      this.protestDispersedNotified = true;
      this.callbacks.onProtestDispersed?.();
    }
  }

  private updateCivilianPedestrians(dt: number, elapsed: number): void {
    const isDrivingFast =
      !this.titlePanMode &&
      this.vehiclePhase === 'driving' &&
      this.inVehicle &&
      Math.abs(this.vipSpeed) > 3.2;

    for (const ped of this.pedestrians) {
      if (ped.knockedDownTimer > 0) {
        ped.knockedDownTimer = Math.max(0, ped.knockedDownTimer - dt);
        ped.rig.group.position.copy(ped.position);
        ped.rig.group.rotation.y = ped.yaw;
        animateHumanRig(ped.rig, 0, elapsed, ped.phase, dt, 'knocked_down');
        continue;
      }

      const carDistSq = ped.position.distanceToSquared(this.vipPos);

      // Real Car Accident collision when driving fast (> 3.2 speed) into a Mumbai pedestrian!
      if (isDrivingFast && carDistSq < 3.4 && this.criminalHitCooldown <= 0) {
        ped.knockedDownTimer = 5.5;
        ped.speedNorm = 0;
        this.vipSpeed *= 0.12;
        this.criminalHitCooldown = 3.0;
        const loc = this.getNearestProtestLocation(this.vipPos);
        this.callbacks.onCriminalOffense?.(
          'car_accident',
          'VIP Convoy Car Accident — Pedestrian Struck!',
          'Your speeding VIP SUV hit a pedestrian on a Mumbai street. Citizens witnessed the crash!',
          loc
        );
        ped.rig.group.position.copy(ped.position);
        ped.rig.group.rotation.y = ped.yaw;
        animateHumanRig(ped.rig, 0, elapsed, ped.phase, dt, 'knocked_down');
        continue;
      }

      // Yield politely when VIP SUV moves slowly nearby
      if (carDistSq < 7.5 && Math.abs(this.vipSpeed) > 0.4 && Math.abs(this.vipSpeed) <= 3.2) {
        ped.speedNorm = THREE.MathUtils.damp(ped.speedNorm, 0, 10, dt);
        animateHumanRig(ped.rig, ped.speedNorm, elapsed, ped.phase, dt, false);
        continue;
      }

      const wp = ped.waypoints[ped.waypointIdx];
      _deltaVec.subVectors(wp, ped.position);
      const dist = _deltaVec.length();

      if (dist < 0.75) {
        ped.waypointIdx = (ped.waypointIdx + 1) % ped.waypoints.length;
      }

      if (dist > 0.05) {
        _deltaVec.normalize();
        const nx = ped.position.x + _deltaVec.x * ped.walkSpeed * dt;
        const nz = ped.position.z + _deltaVec.z * ped.walkSpeed * dt;
        const safe = this.resolveCollisions(nx, nz, 0.45);
        ped.position.set(safe.x, 0, safe.z);

        const targetYaw = Math.atan2(_deltaVec.x, _deltaVec.z);
        let diff = targetYaw - ped.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ped.yaw += diff * Math.min(1, dt * 8);
        ped.speedNorm = THREE.MathUtils.damp(ped.speedNorm, ped.walkSpeed / 3.0, 8, dt);
      }

      ped.rig.group.position.copy(ped.position);
      ped.rig.group.rotation.y = ped.yaw;
      animateHumanRig(ped.rig, ped.speedNorm, elapsed, ped.phase, dt, false);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.getElapsedTime();
      try {
        this.updateSimulation(dt, elapsed);
        this.renderer.render(this.scene, this.camera);
      } catch (err) {
        console.warn('World frame skipped safely:', err);
      }
      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    tick();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);

    if (this.renderer) {
      const dom = this.renderer.domElement;
      dom.removeEventListener('pointerdown', this.onPointerDown);
      dom.removeEventListener('wheel', this.onWheel);
      dom.removeEventListener('click', this.onCanvasClick);

      this.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });

      this.renderer.dispose();
      if (dom.parentElement === this.container) {
        this.container.removeChild(dom);
      }
    }
  }
}
