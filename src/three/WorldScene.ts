import * as THREE from 'three';
import {
  buildLivingBungalowInterior,
  buildMumbaiCivicDistrict,
  buildPartyHqInterior,
  BuildingCollider,
  InfraNodePair,
  InteractiveZonePoint,
  SeaShaderUniforms,
} from './buildings';
import {
  AtmosphereVfxSystem,
  createAtmosphereVfx,
  createPostProcessingPipeline,
  createSkySystem,
  PostProcessingPipeline,
  SkySystem,
} from './graphics';
import {
  animateHumanRig,
  CharacterMaterialCache,
  createCharacterMaterialCache,
  createHumanCharacter,
  HumanActionMode,
  HumanRig,
  setCharacterArmed,
  setPoliceRiotGear,
} from './characters';
import {
  createAsphaltTexture,
  createBestBusSignTexture,
  createContactShadowTexture,
  createKhadiLinenTexture,
  createPartyBannerTexture,
  createPavementTexture,
  createPoliceUniformTexture,
  createPressVanLiveryTexture,
} from './textures';
import {
  animateVehicleRig,
  applyVehicleDamageState,
  createMumbaiHelicopter,
  createMumbaiPoliceThar,
  createMumbaiSeaVessel,
  createMumbaiTrafficVehicle,
  createSpecialEmergencyVehicle,
  createVehicleAssetPack,
  createVipGarageVehicle,
  HelicopterRig,
  SeaVesselRig,
  setSpecialRearDoorsOpen,
  setVehicleDoorsOpen,
  TrafficVehicleKind,
  VehicleRig,
} from './vehicles';
import {
  ActiveProtestState,
  CriminalOffenseType,
  CrowdPersonality,
  GraphicsQuality,
  InfrastructureProject,
  InfrastructureProjectId,
  InteractiveTargetInfo,
  ProtestLocationId,
  SecurityTelemetryState,
  TimeOfDayMode,
  VipVehicleType,
  WorldMapSnapshot,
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

interface TrafficVehicleActor {
  rig: VehicleRig;
  kind: TrafficVehicleKind;
  position: THREE.Vector3;
  waypoints: THREE.Vector3[];
  waypointIdx: number;
  yaw: number;
  cruiseSpeed: number;
  currentSpeed: number;
  steer: number;
}

export interface WorldCallbacks {
  onNearestTargetChange: (target: InteractiveTargetInfo | null) => void;
  onTriggerInteraction: (target: InteractiveTargetInfo) => void;
  onVehicleStateChange?: (inVehicle: boolean, convoyActive: boolean, transitionMode?: 'entering' | 'exiting' | null) => void;
  onFleetStateChange?: (info: {
    vipVehicleType: VipVehicleType;
    timeOfDay: TimeOfDayMode;
    sirenActive: boolean;
    roadshowActive: boolean;
    aerialCamActive: boolean;
  }) => void;
  onHornTriggered?: (heavy: boolean) => void;
  onRoadshowMilestone?: (landmarkLabel: string) => void;
  onProtestDispersed?: () => void;
  onCriminalOffense?: (
    offenseType: CriminalOffenseType,
    title: string,
    description: string,
    location: ProtestLocationId
  ) => void;
  onCriminalProtestEscalated?: () => void;
  onSummonedLeaderArrived?: (leaderName: string) => void;
  onArrestSequenceStateChange?: (
    info: {
      active: boolean;
      politicianName: string;
      houseRole: string;
      amountCr: number;
      stageLabel: string;
    } | null
  ) => void;
  onVehicleCrash?: (heavy: boolean) => void;
  onWeaponStateChange?: (armed: boolean) => void;
  onWeaponFired?: (info: {
    by: 'player' | 'police' | 'military';
    hitCivilian: boolean;
    hitNpcName?: string;
    suppressedProtesters: number;
    location: ProtestLocationId;
  }) => void;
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
const _arrestCamAnchor = new THREE.Vector3(42.8, 0, 41.0);
const _tmpSepOut = { ax: 0, az: 0, bx: 0, bz: 0, hit: false };
const _skyDayColor = new THREE.Color('#C7DCF0');
const _skySunsetColor = new THREE.Color('#F59E6B');
const _skyNightColor = new THREE.Color('#091326');
const _sunDayColor = new THREE.Color('#FFF1D6');
const _sunSunsetColor = new THREE.Color('#FF9E5E');
const _sunNightColor = new THREE.Color('#60A5FA');

interface VehicleCapsuleExtent {
  halfLen: number;
  rad: number;
}

const VEHICLE_EXTENTS: Record<string, VehicleCapsuleExtent> = {
  auto_rickshaw: { halfLen: 0.72, rad: 0.72 },
  kaali_peeli: { halfLen: 1.25, rad: 0.92 },
  civilian_sedan: { halfLen: 1.25, rad: 0.92 },
  vip_suv: { halfLen: 1.32, rad: 1.02 },
  police: { halfLen: 1.32, rad: 1.02 },
  military: { halfLen: 1.35, rad: 1.04 },
  vip_flagship: { halfLen: 1.32, rad: 1.02 },
  cm_limo: { halfLen: 1.65, rad: 1.06 },
  armored_apc: { halfLen: 1.65, rad: 1.08 },
  press_van: { halfLen: 1.65, rad: 1.06 },
  campaign_rath: { halfLen: 2.0, rad: 1.18 },
  best_bus: { halfLen: 2.0, rad: 1.18 },
  water_cannon: { halfLen: 2.0, rad: 1.18 },
  ambulance: { halfLen: 2.0, rad: 1.18 },
};

function getVehicleExtent(kindOrVariant: string): VehicleCapsuleExtent {
  return VEHICLE_EXTENTS[kindOrVariant] || VEHICLE_EXTENTS.vip_suv;
}

function resolveVehicleCapsulePair(
  ax: number,
  az: number,
  ayaw: number,
  aExt: VehicleCapsuleExtent,
  bx: number,
  bz: number,
  byaw: number,
  bExt: VehicleCapsuleExtent,
  weightA: number,
  weightB: number
): boolean {
  let curAx = ax;
  let curAz = az;
  let curBx = bx;
  let curBz = bz;

  // Quick broadphase skip
  const maxSpan = aExt.halfLen + aExt.rad + bExt.halfLen + bExt.rad + 0.35;
  const cdx = curAx - curBx;
  const cdz = curAz - curBz;
  if (cdx * cdx + cdz * cdz > maxSpan * maxSpan) {
    _tmpSepOut.ax = curAx;
    _tmpSepOut.az = curAz;
    _tmpSepOut.bx = curBx;
    _tmpSepOut.bz = curBz;
    _tmpSepOut.hit = false;
    return false;
  }

  const afx = Math.sin(ayaw) * aExt.halfLen;
  const afz = Math.cos(ayaw) * aExt.halfLen;
  const bfx = Math.sin(byaw) * bExt.halfLen;
  const bfz = Math.cos(byaw) * bExt.halfLen;
  const minDist = aExt.rad + bExt.rad;
  const minDistSq = minDist * minDist;
  let collided = false;

  for (let sa = -1; sa <= 1; sa += 2) {
    for (let sb = -1; sb <= 1; sb += 2) {
      const cax = curAx + afx * sa;
      const caz = curAz + afz * sa;
      const cbx = curBx + bfx * sb;
      const cbz = curBz + bfz * sb;
      const dx = cax - cbx;
      const dz = caz - cbz;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDistSq) {
        collided = true;
        const dist = Math.sqrt(dSq);
        let nx = 0;
        let nz = 1;
        if (dist > 0.0001) {
          nx = dx / dist;
          nz = dz / dist;
        } else {
          const cd = Math.hypot(curAx - curBx, curAz - curBz);
          if (cd > 0.0001) {
            nx = (curAx - curBx) / cd;
            nz = (curAz - curBz) / cd;
          }
        }
        const pen = minDist - dist;
        curAx += nx * pen * weightA;
        curAz += nz * pen * weightA;
        curBx -= nx * pen * weightB;
        curBz -= nz * pen * weightB;
      }
    }
  }

  _tmpSepOut.ax = curAx;
  _tmpSepOut.az = curAz;
  _tmpSepOut.bx = curBx;
  _tmpSepOut.bz = curBz;
  _tmpSepOut.hit = collided;
  return collided;
}

const PROTEST_ANCHORS: Record<ProtestLocationId, THREE.Vector3> = {
  vidhan_bhavan: new THREE.Vector3(-17, 0, -4.8),
  mantralaya: new THREE.Vector3(-17, 0, 17.8),
  bmc: new THREE.Vector3(18, 0, 17.5),
  party_hq: new THREE.Vector3(18, 0, -5.0),
  residence: new THREE.Vector3(-20.5, 0, 35.8),
  mla_office: new THREE.Vector3(44.5, 0, 41.0),
  rally_ground: new THREE.Vector3(20, 0, 44.5),
  opposition_hq: new THREE.Vector3(44.5, 0, 48.0),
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
  private seaUniforms!: SeaShaderUniforms;
  private skySystem?: SkySystem;
  private postProcessing?: PostProcessingPipeline;
  private atmosphereVfx?: AtmosphereVfxSystem;
  private prevCamYaw = 0;
  private infrastructureNodes!: Record<InfrastructureProjectId, InfraNodePair>;
  private metroTrainGroup!: THREE.Group;
  private setCompoundSecurityVisuals!: (residenceClosed: boolean, hqClosed: boolean, cctvActive: boolean) => void;
  private setNightLightingFactor?: (nightFactor: number) => void;
  private metroCompleted = false;
  private maxAniso = 4;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private graphicsQuality: GraphicsQuality = 'high';

  private currentZone: WorldZone = 'mumbai_city';
  private titlePanMode = true;
  private paused = false;

  // Player Main Character (AAA Olive Kurta Leader)
  private playerRig!: HumanRig;
  private playerPos = new THREE.Vector3(0, 0, 12);
  private playerYaw = Math.PI;
  private npcs: NpcActor[] = [];

  // VIP Flagship Garage Fleet (4 Switchable Vehicles) & 12-Car Mumbai Police Convoy
  private vipVehicleType: VipVehicleType = 'vip_suv';
  private vipVehicles!: Record<VipVehicleType, VehicleRig>;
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

  // Extended Fleet, Mumbai Street Traffic, Arabian Sea Vessels, VIP Helicopter & Atmosphere
  private timeOfDay: TimeOfDayMode = 'day';
  private sirenActive = false;
  private roadshowActive = false;
  private aerialCamActive = false;
  private trafficVehicles: TrafficVehicleActor[] = [];
  private seaVessels: { rig: SeaVesselRig; x: number; zMin: number; zMax: number; z: number; dir: number; speed: number; phase: number }[] = [];
  private vipHelicopter!: HelicopterRig;
  private heliPos = new THREE.Vector3(56, 24, 70);
  private heliYaw = 0;
  private roadshowVisited = new Map<string, number>();
  private partyPrimaryColor = '#F97316';

  // Breadcrumb trail for smooth rear convoy following
  private trailPositions: THREE.Vector3[] = [];
  private trailYaws: number[] = [];

  // 8-Officer Police Security Escort Squad (gathers around player on car exit)
  private escortSquad: SecurityOfficerActor[] = [];

  // Protest Crowd (100 max), Riot Lathi Police Squad (12), Journalists (3), & Military Protection Convoy (2 Armored Vehicles + 12 Soldiers)
  private protesters: ProtesterActor[] = [];
  private riotPolice: RiotPoliceActor[] = [];
  private journalists: { rig: HumanRig; position: THREE.Vector3; offset: THREE.Vector3; phase: number }[] = [];
  private dissatisfiedMlas3D: { rig: HumanRig; phase: number }[] = [];
  private militaryVehicles: MilitaryVehicleActor[] = [];
  private militarySoldiers: MilitarySoldierActor[] = [];
  private perimeterSquareGroup!: THREE.Group;
  private perimeterLineMat!: THREE.LineBasicMaterial;
  private securityTelemetry: SecurityTelemetryState | null = null;
  private activeProtest: ActiveProtestState | null = null;
  private protestCenter = new THREE.Vector3(-17, 0, -4.8);
  private protestChasingPlayer = false;
  private protestOrderTimer = 0;
  private militaryDeployTimer = 0;
  private policeDoorExitTimer = 0;
  private protestDispersedNotified = false;
  private criminalProtestTimer = 0;
  private criminalEscalatedNotified = false;

  // Medium Response Steel Barricades & Varun Water Cannon Truck
  private policeBarricades: { group: THREE.Group; position: THREE.Vector3; yaw: number }[] = [];
  private waterCannonRig!: VehicleRig;
  private waterCannonPos = new THREE.Vector3();
  private waterCannonStart = new THREE.Vector3();
  private waterCannonTarget = new THREE.Vector3();
  private waterCannonYaw = 0;
  private waterCannonProgress = 0;
  private prevResponseLevel = 'low';

  // 108 Emergency Medical Ambulance + 2 Paramedics + Stretcher + Casualty Rescue State Machine
  private ambulanceRig!: VehicleRig;
  private ambulanceState:
    | 'idle'
    | 'driving_in'
    | 'opening_doors'
    | 'walking_to_patient'
    | 'treating_loading'
    | 'returning_to_van'
    | 'departing' = 'idle';
  private ambulanceTimer = 0;
  private ambulancePos = new THREE.Vector3();
  private ambulanceStart = new THREE.Vector3();
  private ambulanceTarget = new THREE.Vector3();
  private ambulanceExitTarget = new THREE.Vector3();
  private ambulanceYaw = 0;
  private paramedics: { rig: HumanRig; position: THREE.Vector3; yaw: number; phase: number }[] = [];
  private stretcherGroup!: THREE.Group;
  private stretcherPatientRig!: HumanRig;
  private ambulanceCasualtyRig!: HumanRig;
  private casualtyPos = new THREE.Vector3();
  private lastDispatchedInjuryCount = 0;

  // Full Visual 3D Arrest Sequence at MLA/MP Office
  private arrestState:
    | 'idle'
    | 'van_arriving'
    | 'officers_approaching'
    | 'cuffing_warrant'
    | 'escorting_to_van'
    | 'boarding_and_departing' = 'idle';
  private arrestTimer = 0;
  private arrestSuspectName = '';
  private arrestHouseRole = 'MLA';
  private arrestAmountCr = 0;
  private arrestPoliceVan!: VehicleRig;
  private arrestVanPos = new THREE.Vector3();
  private arrestVanStart = new THREE.Vector3();
  private arrestVanPark = new THREE.Vector3();
  private arrestVanExit = new THREE.Vector3();
  private arrestVanYaw = 0;
  private arrestAccusedRig!: HumanRig;
  private arrestAccusedPos = new THREE.Vector3();
  private arrestAccusedYaw = 0;
  private arrestOfficers: { rig: HumanRig; pos: THREE.Vector3; yaw: number; phase: number }[] = [];
  private arrestWarrantMesh!: THREE.Mesh;
  private lastArrestStageSent = '';

  // Player Combat, Firearms & Accident Cooldown
  private playerStrikeTimer = 0;
  private criminalHitCooldown = 0;
  private vehicleCrashCooldown = 0;
  private playerArmed = false;
  private playerFireTimer = 0;
  private weaponCooldown = 0;
  private policeFireCooldown = 0;
  private muzzleFlashLight!: THREE.PointLight;
  private muzzleFlashLightTimer = 0;
  private bulletTracers: Array<{ line: THREE.Line; timer: number; mat: THREE.LineBasicMaterial }> = [];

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
    this.camera = new THREE.PerspectiveCamera(52, aspect, 0.25, 520);

    // Procedural HDRI Sky Dome & PMREM Environment Reflections (per Day/Sunset/Night mood!)
    this.skySystem = createSkySystem(this.renderer, this.scene, this.isSoftwareGl);

    // Warm/Cool 3-Point Outdoor Lighting Rig (<= 3 shadow casters, soft 2048 shadows on GPU high)
    const hemi = new THREE.HemisphereLight('#BDE0FE', '#6B5B45', 0.88);
    hemi.position.set(0, 60, 0);
    this.hemiLight = hemi;
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF1D6', 1.85);
    sun.position.set(55, 78, 45);
    sun.castShadow = !this.isSoftwareGl;
    const shadowSize = this.isSoftwareGl ? 512 : 2048;
    sun.shadow.mapSize.width = shadowSize;
    sun.shadow.mapSize.height = shadowSize;
    sun.shadow.radius = 3.4;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 250;
    const d = 88;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.00045;
    sun.shadow.normalBias = 0.022;
    this.sunLight = sun;
    this.scene.add(sun);
    this.scene.add(sun.target);

    const rim = new THREE.DirectionalLight('#93C5FD', 0.5);
    rim.position.set(-50, 30, -45);
    this.rimLight = rim;
    this.scene.add(rim);

    // Atmospheric Particles, Coastal Sea Spray, Tire Dust & Volumetric Light Shafts
    this.atmosphereVfx = createAtmosphereVfx(this.scene);

    // GPU Post-Processing: UnrealBloom + Velocity Motion Blur + Color Grading + Vignette + OutputPass
    const initW = this.container.clientWidth || window.innerWidth;
    const initH = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.postProcessing = createPostProcessingPipeline(
      this.renderer,
      this.scene,
      this.camera,
      initW,
      initH,
      this.isSoftwareGl
    );
    this.prevCamYaw = this.camYaw;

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
    this.setCompoundSecurityVisuals = city.setCompoundSecurityVisuals;
    this.setNightLightingFactor = city.setNightLightingFactor;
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

    // Initialize Player Flagship VIP Garage Fleet + 12 Mumbai Police Thar Escort SUVs (6 before + 6 after!)
    this.initConvoyAndPatrolVehicles(vehiclePack);

    // Initialize Ambient Mumbai Street Traffic, Harbor Sea Vessels & VIP Helicopter
    this.initMumbaiTrafficAndSeaAir(vehiclePack);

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
      // Temporarily show one representative of each hidden riot/military/medical/garage actor so Three.js pre-compiles shaders upfront
      const sampleProtester = this.protesters[0]?.rig.group;
      const sampleRiot = this.riotPolice[0]?.rig.group;
      const sampleSoldier = this.militarySoldiers[0]?.rig.group;
      const sampleMilVeh = this.militaryVehicles[0]?.rig.group;
      const sampleWater = this.waterCannonRig?.group;
      const sampleAmb = this.ambulanceRig?.group;
      const sampleParamedic = this.paramedics[0]?.rig.group;
      const hiddenSamples = [
        sampleProtester,
        sampleRiot,
        sampleSoldier,
        sampleMilVeh,
        sampleWater,
        sampleAmb,
        sampleParamedic,
        this.vipVehicles.cm_limo.group,
        this.vipVehicles.campaign_rath.group,
        this.vipVehicles.armored_apc.group,
      ].filter(Boolean) as THREE.Group[];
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

    // Muzzle flash dynamic point light + reusable tracer line pool (zero allocations during combat)
    this.muzzleFlashLight = new THREE.PointLight('#FDE047', 0, 9, 2);
    this.scene.add(this.muzzleFlashLight);

    for (let t = 0; t < 10; t++) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(0, 0, 1),
      ]);
      const mat = new THREE.LineBasicMaterial({ color: '#FEF08A', transparent: true, opacity: 0.92 });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      this.scene.add(line);
      this.bulletTracers.push({ line, timer: 0, mat });
    }

    this.bindEvents();
    this.startLoop();
  }

  private initConvoyAndPatrolVehicles(pack: ReturnType<typeof createVehicleAssetPack>): void {
    // 1. Player Drivable 4-Vehicle VIP Garage Fleet (SUV, CM Armored Sedan, Campaign Rath, Z+ APC)
    this.vipVehicles = {
      vip_suv: createVipGarageVehicle(pack, 'vip_suv', this.partyPrimaryColor, this.isSoftwareGl),
      cm_limo: createVipGarageVehicle(pack, 'cm_limo', this.partyPrimaryColor, this.isSoftwareGl),
      campaign_rath: createVipGarageVehicle(pack, 'campaign_rath', this.partyPrimaryColor, this.isSoftwareGl),
      armored_apc: createVipGarageVehicle(pack, 'armored_apc', this.partyPrimaryColor, this.isSoftwareGl),
    };
    (Object.entries(this.vipVehicles) as [VipVehicleType, VehicleRig][]).forEach(([key, rig]) => {
      rig.group.position.copy(this.vipPos);
      rig.group.rotation.y = this.vipYaw;
      rig.group.visible = key === this.vipVehicleType;
      this.cityGroup.add(rig.group);
      this.clickableMeshes.push(rig.group);
    });
    this.vipVehicle = this.vipVehicles[this.vipVehicleType];

    // 2. 12 Escort Mumbai Police Mahindra Thar SUVs (6 leading ahead + 6 trailing behind = 13-car VIP motorcade!)
    const offsets = [6, 5, 4, 3, 2, 1, -1, -2, -3, -4, -5, -6];
    offsets.forEach((slotOffset) => {
      const rig = createMumbaiPoliceThar(pack, 'police', this.partyPrimaryColor, this.isSoftwareGl);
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

    // 3. Parked Mumbai Police Thar Patrol SUVs stationed outside Vidhan Bhavan, BMC, Mantralaya, Party HQ & High Court
    const patrolSpots: [number, number, number][] = [
      [-26.5, -10.5, Math.PI * 0.15], // Outside Vidhan Bhavan (Assembly / Parliament)
      [27.5, 18.5, -Math.PI * 0.25], // Outside BMC Headquarters
      [-26.5, 16.5, Math.PI * 0.35], // Outside Mantralaya
      [27.5, -8.0, -Math.PI * 0.3], // Outside Party HQ
      [11.0, -83.0, Math.PI * 0.2], // Outside Bombay High Court
      [81.5, -16.5, -Math.PI * 0.5], // Outside BKC Summit Hall
    ];

    patrolSpots.forEach(([px, pz, pyaw]) => {
      const patrol = createMumbaiPoliceThar(pack, 'police', this.partyPrimaryColor, this.isSoftwareGl);
      patrol.group.position.set(px, 0, pz);
      patrol.group.rotation.y = pyaw;
      this.cityGroup.add(patrol.group);
      this.parkedPatrolCars.push(patrol);
    });
  }

  private initMumbaiTrafficAndSeaAir(pack: ReturnType<typeof createVehicleAssetPack>): void {
    const bestBusTex = createBestBusSignTexture(this.maxAniso);
    const pressVanTex = createPressVanLiveryTexture(this.maxAniso);

    const routes: THREE.Vector3[][] = [
      // 0: Marine Drive & Central Inner Loop
      [
        new THREE.Vector3(-32.0, 0, -74.0),
        new THREE.Vector3(-32.0, 0, 74.0),
        new THREE.Vector3(-2.0, 0, 74.0),
        new THREE.Vector3(-2.0, 0, -74.0),
      ],
      // 1: Reverse Outer Marine Drive Loop
      [
        new THREE.Vector3(2.0, 0, 74.0),
        new THREE.Vector3(2.0, 0, -74.0),
        new THREE.Vector3(-36.0, 0, -74.0),
        new THREE.Vector3(-36.0, 0, 74.0),
      ],
      // 2: East Metro Express & BKC Boulevard Loop
      [
        new THREE.Vector3(36.0, 0, -74.0),
        new THREE.Vector3(36.0, 0, 74.0),
        new THREE.Vector3(72.0, 0, 74.0),
        new THREE.Vector3(72.0, 0, -74.0),
      ],
      // 3: Outer BKC Reverse Loop
      [
        new THREE.Vector3(76.0, 0, 74.0),
        new THREE.Vector3(76.0, 0, -74.0),
        new THREE.Vector3(40.0, 0, -74.0),
        new THREE.Vector3(40.0, 0, 74.0),
      ],
      // 4: Central East-West Civic Cross Corridor
      [
        new THREE.Vector3(-35.0, 0, -35.8),
        new THREE.Vector3(75.0, 0, -35.8),
        new THREE.Vector3(75.0, 0, 27.8),
        new THREE.Vector3(-35.0, 0, 27.8),
      ],
    ];

    const trafficSpecs: Array<{
      kind: TrafficVehicleKind;
      color: string;
      routeIdx: number;
      frac: number;
      speed: number;
    }> = [
      // 5 Iconic Kaali-Peeli Mumbai Taxis
      { kind: 'kaali_peeli', color: '#111827', routeIdx: 0, frac: 0.08, speed: 9.2 },
      { kind: 'kaali_peeli', color: '#111827', routeIdx: 1, frac: 0.32, speed: 8.8 },
      { kind: 'kaali_peeli', color: '#111827', routeIdx: 2, frac: 0.56, speed: 9.4 },
      { kind: 'kaali_peeli', color: '#111827', routeIdx: 3, frac: 0.78, speed: 9.0 },
      { kind: 'kaali_peeli', color: '#111827', routeIdx: 4, frac: 0.22, speed: 8.6 },
      // 5 Classic Mumbai 3-Wheel Auto-Rickshaws
      { kind: 'auto_rickshaw', color: '#FACC15', routeIdx: 0, frac: 0.48, speed: 7.4 },
      { kind: 'auto_rickshaw', color: '#FACC15', routeIdx: 1, frac: 0.71, speed: 7.2 },
      { kind: 'auto_rickshaw', color: '#FACC15', routeIdx: 2, frac: 0.14, speed: 7.6 },
      { kind: 'auto_rickshaw', color: '#FACC15', routeIdx: 3, frac: 0.42, speed: 7.5 },
      { kind: 'auto_rickshaw', color: '#FACC15', routeIdx: 4, frac: 0.65, speed: 7.1 },
      // 3 BEST Red Double-Decker Buses
      { kind: 'best_bus', color: '#DC2626', routeIdx: 0, frac: 0.28, speed: 7.8 },
      { kind: 'best_bus', color: '#DC2626', routeIdx: 2, frac: 0.84, speed: 7.6 },
      { kind: 'best_bus', color: '#DC2626', routeIdx: 4, frac: 0.46, speed: 7.5 },
      // 2 Marathi News Live OB Press Vans
      { kind: 'press_van', color: '#F8FAFC', routeIdx: 1, frac: 0.12, speed: 8.5 },
      { kind: 'press_van', color: '#F8FAFC', routeIdx: 3, frac: 0.62, speed: 8.4 },
      // 3 Civilian Sedans
      { kind: 'civilian_sedan', color: '#1D4ED8', routeIdx: 0, frac: 0.85, speed: 9.8 },
      { kind: 'civilian_sedan', color: '#E2E8F0', routeIdx: 2, frac: 0.38, speed: 10.1 },
      { kind: 'civilian_sedan', color: '#0F766E', routeIdx: 4, frac: 0.88, speed: 9.4 },
    ];

    trafficSpecs.forEach((sp) => {
      const rig = createMumbaiTrafficVehicle(pack, sp.kind, sp.color, bestBusTex, pressVanTex);
      const waypoints = routes[sp.routeIdx];
      const seg = Math.floor(sp.frac * waypoints.length) % waypoints.length;
      const nextSeg = (seg + 1) % waypoints.length;
      const t = (sp.frac * waypoints.length) % 1;
      const pos = new THREE.Vector3().lerpVectors(waypoints[seg], waypoints[nextSeg], t);
      const yaw = Math.atan2(waypoints[nextSeg].x - waypoints[seg].x, waypoints[nextSeg].z - waypoints[seg].z);
      rig.group.position.copy(pos);
      rig.group.rotation.y = yaw;
      this.cityGroup.add(rig.group);
      this.trafficVehicles.push({
        rig,
        kind: sp.kind,
        position: pos,
        waypoints,
        waypointIdx: nextSeg,
        yaw,
        cruiseSpeed: sp.speed,
        currentSpeed: sp.speed,
        steer: 0,
      });
    });

    // 2 Arabian Sea Vessels (Gateway Harbor Ferry + Coast Guard Patrol Boat)
    const ferryRig = createMumbaiSeaVessel('ferry');
    ferryRig.group.position.set(-68, -0.1, -30);
    this.cityGroup.add(ferryRig.group);
    this.seaVessels.push({
      rig: ferryRig,
      x: -68,
      zMin: -102,
      zMax: 102,
      z: -30,
      dir: 1,
      speed: 4.8,
      phase: 0,
    });

    const guardRig = createMumbaiSeaVessel('coast_guard');
    guardRig.group.position.set(-96, -0.1, 45);
    guardRig.group.rotation.y = Math.PI;
    this.cityGroup.add(guardRig.group);
    this.seaVessels.push({
      rig: guardRig,
      x: -96,
      zMin: -108,
      zMax: 108,
      z: 45,
      dir: -1,
      speed: 6.4,
      phase: 1.7,
    });

    // 1 Animated State VIP Helicopter orbiting above Mumbai skyline
    this.vipHelicopter = createMumbaiHelicopter(this.partyPrimaryColor);
    this.vipHelicopter.group.position.copy(this.heliPos);
    this.cityGroup.add(this.vipHelicopter.group);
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
      const carriesLathi = i % 5 === 4;
      const rig = createHumanCharacter({
        archetype: 'protester',
        shirtColor: shirtPalette[i % shirtPalette.length],
        jacketColor: '#334155',
        trouserColor: i % 2 === 0 ? '#1E293B' : '#334155',
        skinColor: i % 3 === 0 ? '#C68B59' : '#D4A373',
        scarfColor: bandPalette[i % bandPalette.length],
        hasPlacard: !carriesLathi && (i % 3 === 0 || i < 8),
        hasHeldLathi: carriesLathi,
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

    // Dynamic 3D Military & Police Protective Square Perimeter Overlay (100m -> 10m)
    this.perimeterSquareGroup = new THREE.Group();
    const sqPts = [
      new THREE.Vector3(-1, 0.16, -1),
      new THREE.Vector3(1, 0.16, -1),
      new THREE.Vector3(1, 0.16, 1),
      new THREE.Vector3(-1, 0.16, 1),
    ];
    const sqGeo = new THREE.BufferGeometry().setFromPoints(sqPts);
    this.perimeterLineMat = new THREE.LineBasicMaterial({ color: '#10B981', transparent: true, opacity: 0.9 });
    const sqLoop = new THREE.LineLoop(sqGeo, this.perimeterLineMat);
    this.perimeterSquareGroup.add(sqLoop);
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].forEach(([cx, cz]) => {
      const bollard = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.9, 8),
        new THREE.MeshBasicMaterial({ color: '#F59E0B' })
      );
      bollard.position.set(cx, 0.45, cz);
      this.perimeterSquareGroup.add(bollard);
    });
    this.perimeterSquareGroup.visible = false;
    this.cityGroup.add(this.perimeterSquareGroup);

    // 3 Broadcast Journalists with Cameras (covering protests & corruption scenes)
    const jOffsets = [
      new THREE.Vector3(7.5, 0, 5.5),
      new THREE.Vector3(-7.5, 0, 6.0),
      new THREE.Vector3(5.2, 0, -6.5),
    ];
    jOffsets.forEach((off, idx) => {
      const rig = createHumanCharacter({
        archetype: 'journalist',
        shirtColor: '#F8FAFC',
        jacketColor: '#1E3A8A',
        trouserColor: '#0F172A',
        skinColor: idx % 2 === 0 ? '#D4A373' : '#C68B59',
        scale: 1.07,
        disableCastShadow: true,
        materialCache: this.charMatCache,
        shadowTexture: shadowTex,
      });
      rig.group.visible = false;
      this.cityGroup.add(rig.group);
      this.journalists.push({
        rig,
        position: new THREE.Vector3(),
        offset: off,
        phase: idx * 1.1,
      });
    });

    // 8 Movable Mumbai Police Steel Street Barricades (yellow/blue)
    const barYellowMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.48 });
    const barBlueMat = new THREE.MeshStandardMaterial({ color: '#1E3A8A', roughness: 0.52 });
    const barSteelMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.4, metalness: 0.65 });
    for (let b = 0; b < 8; b++) {
      const bGroup = new THREE.Group();
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 0.1), barYellowMat);
      topRail.position.y = 0.92;
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.2, 0.1), barBlueMat);
      midRail.position.y = 0.56;
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.04, 0.55), barSteelMat);
      legL.position.set(-0.74, 0.52, 0);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.04, 0.55), barSteelMat);
      legR.position.set(0.74, 0.52, 0);
      bGroup.add(topRail, midRail, legL, legR);
      bGroup.visible = false;
      this.cityGroup.add(bGroup);
      this.policeBarricades.push({ group: bGroup, position: new THREE.Vector3(), yaw: 0 });
    }

    // Varun Police Water Cannon Riot Van (Medium Response Crowd Control)
    this.waterCannonRig = createSpecialEmergencyVehicle(vehiclePack, 'water_cannon');
    this.waterCannonRig.group.visible = false;
    this.cityGroup.add(this.waterCannonRig.group);

    // 108 Emergency Medical Ambulance + 2 Paramedics + Stretcher + Casualty Rescue Actor
    this.ambulanceRig = createSpecialEmergencyVehicle(vehiclePack, 'ambulance');
    this.ambulanceRig.group.visible = false;
    this.cityGroup.add(this.ambulanceRig.group);

    for (let pm = 0; pm < 2; pm++) {
      const rig = createHumanCharacter({
        archetype: 'paramedic',
        shirtColor: '#F8FAFC',
        jacketColor: '#0284C7',
        trouserColor: '#0F172A',
        skinColor: pm === 0 ? '#D4A373' : '#C68B59',
        scale: 1.08,
        disableCastShadow: true,
        materialCache: this.charMatCache,
        shadowTexture: shadowTex,
      });
      rig.group.visible = false;
      this.cityGroup.add(rig.group);
      this.paramedics.push({ rig, position: new THREE.Vector3(), yaw: 0, phase: pm * 0.8 });
    }

    this.stretcherGroup = new THREE.Group();
    const strFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.08, 1.88),
      new THREE.MeshStandardMaterial({ color: '#94A3B8', metalness: 0.7, roughness: 0.3 })
    );
    strFrame.position.y = 0.62;
    const strBed = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.1, 1.78),
      new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.65 })
    );
    strBed.position.y = 0.69;
    const strLegs = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.58, 1.25),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.5 })
    );
    strLegs.position.y = 0.3;
    this.stretcherGroup.add(strFrame, strBed, strLegs);
    this.stretcherGroup.visible = false;
    this.cityGroup.add(this.stretcherGroup);

    this.stretcherPatientRig = createHumanCharacter({
      archetype: 'protester',
      shirtColor: '#E2E8F0',
      jacketColor: '#334155',
      trouserColor: '#1E293B',
      skinColor: '#C68B59',
      scarfColor: '#EF4444',
      scale: 1.0,
      disableCastShadow: true,
      materialCache: this.charMatCache,
      shadowTexture: shadowTex,
    });
    // Position lying flat on top of stretcher bed
    this.stretcherPatientRig.group.rotation.x = -Math.PI / 2;
    this.stretcherPatientRig.group.position.set(0, 0.88, -0.78);
    this.stretcherPatientRig.group.visible = false;
    this.stretcherGroup.add(this.stretcherPatientRig.group);

    this.ambulanceCasualtyRig = createHumanCharacter({
      archetype: 'protester',
      shirtColor: '#E2E8F0',
      jacketColor: '#334155',
      trouserColor: '#1E293B',
      skinColor: '#C68B59',
      scarfColor: '#EF4444',
      scale: 1.05,
      disableCastShadow: true,
      materialCache: this.charMatCache,
      shadowTexture: shadowTex,
    });
    this.ambulanceCasualtyRig.group.visible = false;
    this.cityGroup.add(this.ambulanceCasualtyRig.group);

    // Full 3D Corruption Arrest Scene Actors (Police Thar SUV + Accused Politician + 3 Arrest Officers + Warrant)
    this.arrestPoliceVan = createMumbaiPoliceThar(vehiclePack, 'police', '#F97316', this.isSoftwareGl);
    this.arrestPoliceVan.group.visible = false;
    this.cityGroup.add(this.arrestPoliceVan.group);

    this.arrestAccusedRig = createHumanCharacter({
      archetype: 'politician',
      shirtColor: '#F8FAFC',
      jacketColor: '#1E293B',
      trouserColor: '#F8FAFC',
      skinColor: '#D4A373',
      scarfColor: '#EA580C',
      hasMustache: true,
      scale: 1.12,
      disableCastShadow: true,
      materialCache: this.charMatCache,
      shadowTexture: shadowTex,
    });
    this.arrestAccusedRig.group.visible = false;
    this.cityGroup.add(this.arrestAccusedRig.group);

    this.arrestWarrantMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.03, 0.34),
      new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.4 })
    );
    this.arrestWarrantMesh.visible = false;

    for (let ao = 0; ao < 3; ao++) {
      const rig = createHumanCharacter({
        archetype: 'police_officer',
        shirtColor: '#141923',
        jacketColor: '#141923',
        trouserColor: '#0F131C',
        skinColor: ao % 2 === 0 ? '#B87A4B' : '#C68B59',
        uniformTexture: uniformTex,
        scale: 1.14,
        disableCastShadow: true,
        materialCache: this.charMatCache,
        shadowTexture: shadowTex,
      });
      if (ao === 0) {
        this.arrestWarrantMesh.position.set(0, -0.25, 0.2);
        rig.rightElbow.add(this.arrestWarrantMesh);
      }
      rig.group.visible = false;
      this.cityGroup.add(rig.group);
      this.arrestOfficers.push({ rig, pos: new THREE.Vector3(), yaw: 0, phase: ao * 0.7 });
    }

    // Dissatisfied MLA/MP Delegation inside Living Bungalow when Emergency Party Meeting is triggered
    for (let m = 0; m < 8; m++) {
      const rig = createHumanCharacter({
        archetype: 'politician',
        shirtColor: '#F8FAFC',
        jacketColor: m % 2 === 0 ? '#334155' : '#1E293B',
        trouserColor: '#F8FAFC',
        skinColor: m % 2 === 0 ? '#D4A373' : '#C68B59',
        scarfColor: '#F97316',
        scale: 1.06,
        disableCastShadow: true,
        materialCache: this.charMatCache,
        shadowTexture: shadowTex,
      });
      const angle = (m / 8) * Math.PI * 1.3 - Math.PI * 0.65;
      rig.group.position.set(Math.sin(angle) * 5.2, 0, 4.5 + Math.cos(angle) * 2.8);
      rig.group.rotation.y = Math.atan2(-rig.group.position.x, -rig.group.position.z);
      rig.group.visible = false;
      this.bungalowGroup.add(rig.group);
      this.dissatisfiedMlas3D.push({ rig, phase: m * 0.8 });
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
      { id: 'guard_bungalow_l', name: 'Bungalow Security Guard', role: 'Official Residence Gate', zone: 'mumbai_city', x: -23.5, z: 38.2, yaw: 0.2, jacket: '#141923', archetype: 'police_officer', actionType: 'open_security_dashboard' },
      { id: 'guard_bungalow_r', name: 'Bungalow Security Guard', role: 'Official Residence Gate', zone: 'mumbai_city', x: -17.0, z: 38.2, yaw: -0.2, jacket: '#141923', archetype: 'police_officer', actionType: 'enter_bungalow' },

      // MLA/MP Corruption Probe Scene NPCs (Investigator, Accused Politician, Police Inspector, Press)
      { id: 'npc_corruption_inspector', name: 'DCP Special Investigation', role: 'Corruption Case & Evidence Console', zone: 'mumbai_city', x: 43.2, z: 39.6, yaw: 0.8, jacket: '#141923', archetype: 'police_officer', actionType: 'open_corruption_console' },
      { id: 'npc_corruption_accused', name: 'Accused MLA Representative', role: 'District Office — Respond to Probe', zone: 'mumbai_city', x: 46.2, z: 41.2, yaw: -1.1, jacket: '#334155', scarf: '#F97316', actionType: 'open_corruption_console' },
      { id: 'npc_opposition_desk', name: 'Opposition Floor Manager', role: 'Opposition HQ & Question Hour', zone: 'mumbai_city', x: 44.8, z: 48.0, yaw: -0.9, jacket: '#1E293B', scarf: '#38BDF8', actionType: 'open_opposition_hq' },

      // Living Bungalow Interior Aide
      { id: 'npc_bungalow_aide', name: 'Residence Protocol Officer', role: 'Bungalow Staff, Security & MLAs', zone: 'living_bungalow_interior', x: 3.4, z: 10.5, yaw: -0.5, jacket: '#1E293B', scarf: '#F59E0B', actionType: 'open_emergency_meeting' },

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
    this.partyPrimaryColor = primaryColor;
    if (this.partyTrimMat) {
      this.partyTrimMat.color.set(primaryColor);
    }
    if (this.vipVehicles) {
      (Object.values(this.vipVehicles) as VehicleRig[]).forEach((rig) => {
        if (rig.flagMat) rig.flagMat.color.set(primaryColor);
      });
    }
    if (this.vipHelicopter?.accentMat) {
      this.vipHelicopter.accentMat.color.set(primaryColor);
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

  private emitFleetState(): void {
    this.callbacks.onFleetStateChange?.({
      vipVehicleType: this.vipVehicleType,
      timeOfDay: this.timeOfDay,
      sirenActive: this.sirenActive,
      roadshowActive: this.roadshowActive,
      aerialCamActive: this.aerialCamActive,
    });
  }

  public setVipVehicleType(variant: VipVehicleType): void {
    if (this.vipVehicleType === variant || !this.vipVehicles?.[variant]) return;
    const prevRig = this.vipVehicle;
    const nextRig = this.vipVehicles[variant];

    if (prevRig) {
      prevRig.group.visible = false;
      if (prevRig.seatedVipOccupant) prevRig.seatedVipOccupant.visible = false;
      prevRig.seatedPoliceOccupants.forEach((occ) => (occ.visible = false));
    }

    this.vipVehicleType = variant;
    this.vipVehicle = nextRig;
    nextRig.group.position.copy(this.vipPos);
    nextRig.group.rotation.y = this.vipYaw;
    nextRig.group.visible = true;

    const showInside = this.inVehicle && this.vehiclePhase === 'driving';
    if (nextRig.seatedVipOccupant) nextRig.seatedVipOccupant.visible = showInside;
    const policeOut = Boolean(this.activeProtest?.active && this.activeProtest?.surroundCar);
    nextRig.seatedPoliceOccupants.forEach((occ) => {
      occ.visible = showInside && !policeOut;
    });

    this.clickableMeshes = this.clickableMeshes.filter((obj) => obj !== prevRig?.group);
    if (!this.clickableMeshes.includes(nextRig.group)) {
      this.clickableMeshes.push(nextRig.group);
    }
    this.emitFleetState();
  }

  public cycleVipVehicle(): VipVehicleType {
    const order: VipVehicleType[] = ['vip_suv', 'cm_limo', 'campaign_rath', 'armored_apc'];
    const idx = (order.indexOf(this.vipVehicleType) + 1) % order.length;
    this.setVipVehicleType(order[idx]);
    return order[idx];
  }

  public setTimeOfDay(mode: TimeOfDayMode): void {
    this.timeOfDay = mode;
    if (this.currentZone === 'mumbai_city') {
      this.applyTimeOfDayImmediate(mode);
    }
    this.emitFleetState();
  }

  public cycleTimeOfDay(): TimeOfDayMode {
    const order: TimeOfDayMode[] = ['day', 'sunset', 'night'];
    const next = order[(order.indexOf(this.timeOfDay) + 1) % order.length];
    this.setTimeOfDay(next);
    return next;
  }

  private applyTimeOfDayImmediate(mode: TimeOfDayMode): void {
    if (!this.scene || this.currentZone !== 'mumbai_city') return;
    this.skySystem?.setMode(mode, this.scene);
    this.atmosphereVfx?.setTimeOfDay(mode);
    this.postProcessing?.setTimeOfDay(mode);

    if (mode === 'day') {
      this.scene.background = _skyDayColor.clone();
      this.scene.fog = new THREE.FogExp2('#C7DCF0', 0.0042);
      if (this.sunLight) {
        this.sunLight.color.copy(_sunDayColor);
        this.sunLight.intensity = 1.85;
      }
      if (this.hemiLight) this.hemiLight.intensity = 0.88;
      if (this.rimLight) this.rimLight.intensity = 0.5;
      if (this.seaUniforms) {
        this.seaUniforms.uSunDir.value.set(0.55, 0.68, 0.42).normalize();
        this.seaUniforms.uSunColor.value.set('#FFF2CC');
        this.seaUniforms.uSkyTop.value.set('#2B6CB0');
        this.seaUniforms.uSkyHorizon.value.set('#CBE0F5');
        this.seaUniforms.uDeepColor.value.set('#07334A');
        this.seaUniforms.uShallowColor.value.set('#137A8A');
        this.seaUniforms.uFogColor.value.set('#C7DCF0');
        this.seaUniforms.uFogDensity.value = 0.0042;
      }
      this.setNightLightingFactor?.(0);
    } else if (mode === 'sunset') {
      this.scene.background = _skySunsetColor.clone();
      this.scene.fog = new THREE.FogExp2('#E89A6B', 0.0048);
      if (this.sunLight) {
        this.sunLight.color.copy(_sunSunsetColor);
        this.sunLight.intensity = 1.55;
      }
      if (this.hemiLight) this.hemiLight.intensity = 0.68;
      if (this.rimLight) this.rimLight.intensity = 0.58;
      if (this.seaUniforms) {
        this.seaUniforms.uSunDir.value.set(-0.78, 0.24, 0.56).normalize();
        this.seaUniforms.uSunColor.value.set('#FFB366');
        this.seaUniforms.uSkyTop.value.set('#1E3A5F');
        this.seaUniforms.uSkyHorizon.value.set('#F48A5A');
        this.seaUniforms.uDeepColor.value.set('#0B253A');
        this.seaUniforms.uShallowColor.value.set('#2A6F7B');
        this.seaUniforms.uFogColor.value.set('#E89A6B');
        this.seaUniforms.uFogDensity.value = 0.0048;
      }
      this.setNightLightingFactor?.(0.62);
    } else {
      this.scene.background = _skyNightColor.clone();
      this.scene.fog = new THREE.FogExp2('#091326', 0.0054);
      if (this.sunLight) {
        this.sunLight.color.copy(_sunNightColor);
        this.sunLight.intensity = 0.58;
      }
      if (this.hemiLight) this.hemiLight.intensity = 0.46;
      if (this.rimLight) this.rimLight.intensity = 0.65;
      if (this.seaUniforms) {
        this.seaUniforms.uSunDir.value.set(-0.4, 0.62, -0.35).normalize();
        this.seaUniforms.uSunColor.value.set('#93C5FD');
        this.seaUniforms.uSkyTop.value.set('#050B18');
        this.seaUniforms.uSkyHorizon.value.set('#14243D');
        this.seaUniforms.uDeepColor.value.set('#030B16');
        this.seaUniforms.uShallowColor.value.set('#0A2538');
        this.seaUniforms.uFogColor.value.set('#091326');
        this.seaUniforms.uFogDensity.value = 0.0054;
      }
      this.setNightLightingFactor?.(1.0);
    }
  }

  public triggerHorn(): void {
    const heavy = this.vipVehicleType === 'campaign_rath' || this.vipVehicleType === 'armored_apc';
    this.callbacks.onHornTriggered?.(heavy);
  }

  public setSirenActive(active: boolean): void {
    this.sirenActive = active;
    this.emitFleetState();
  }

  public toggleSiren(): boolean {
    this.setSirenActive(!this.sirenActive);
    return this.sirenActive;
  }

  public setRoadshowActive(active: boolean): void {
    this.roadshowActive = active;
    this.emitFleetState();
  }

  public toggleRoadshow(): boolean {
    this.setRoadshowActive(!this.roadshowActive);
    return this.roadshowActive;
  }

  public setAerialCamActive(active: boolean): void {
    this.aerialCamActive = active;
    this.emitFleetState();
  }

  public toggleAerialCam(): boolean {
    this.setAerialCamActive(!this.aerialCamActive);
    return this.aerialCamActive;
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
      // Holster firearm automatically before entering VIP vehicle
      if (this.playerArmed) {
        this.setPlayerArmed(false);
      }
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
      if (this.skySystem) this.skySystem.mesh.visible = false;
      this.atmosphereVfx?.setVisible(false);
      this.scene.background = new THREE.Color('#0F172A');
      this.scene.fog = new THREE.FogExp2('#0F172A', 0.008);
      this.targetCamDist = 12;
      this.camDist = 12;
    } else if (zone === 'living_bungalow_interior') {
      this.playerPos.set(0, 0, 10.5);
      this.playerYaw = Math.PI;
      if (this.skySystem) this.skySystem.mesh.visible = false;
      this.atmosphereVfx?.setVisible(false);
      this.scene.background = new THREE.Color('#E8DCCB');
      this.scene.fog = new THREE.FogExp2('#E8DCCB', 0.005);
      this.targetCamDist = 11.5;
      this.camDist = 11.5;
    } else {
      if (this.skySystem) this.skySystem.mesh.visible = true;
      this.atmosphereVfx?.setVisible(true);
      if (prevZone === 'living_bungalow_interior') {
        this.playerPos.set(-20.5, 0, 36.8);
        this.playerYaw = Math.PI;
      } else {
        this.playerPos.set(18, 0, -5.5);
        this.playerYaw = 0;
      }
      this.applyTimeOfDayImmediate(this.timeOfDay);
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
      for (const j of this.journalists) j.rig.group.visible = false;
      for (const b of this.policeBarricades) b.group.visible = false;
      if (this.waterCannonRig) {
        this.waterCannonRig.group.visible = false;
        if (this.waterCannonRig.waterJetGroup) this.waterCannonRig.waterJetGroup.visible = false;
      }
      if (this.perimeterSquareGroup) this.perimeterSquareGroup.visible = false;
      this.prevResponseLevel = 'low';
      if (this.inVehicle && this.vehiclePhase === 'driving') {
        this.vipVehicle.seatedPoliceOccupants.forEach((occ) => (occ.visible = true));
      }
      this.protestOrderTimer = 0;
      this.protestDispersedNotified = false;
      this.protestChasingPlayer = false;
      this.criminalProtestTimer = 0;
      this.criminalEscalatedNotified = false;
      return;
    }

    const surroundCar = Boolean(protest.surroundCar);
    const isNewOrRelocatedProtest =
      !wasActive ||
      prevLoc !== protest.location ||
      prevSurround !== surroundCar ||
      Boolean(prev?.againstPlayer) !== Boolean(protest.againstPlayer);

    if (surroundCar) {
      this.protestCenter.copy(this.vipPos);
      this.protestChasingPlayer = true;
    } else if (isNewOrRelocatedProtest) {
      this.protestCenter.copy(PROTEST_ANCHORS[protest.location] || PROTEST_ANCHORS.vidhan_bhavan);
      this.protestChasingPlayer = false;
    }

    const visibleCrowdLimit = Math.min(this.protesters.length, protest.crowdCount || (surroundCar ? 100 : 16));

    if (isNewOrRelocatedProtest) {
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
      this.policeDoorExitTimer = 0;
      // Police inside the VIP car open doors and physically step out around the car!
      if (surroundCar) {
        this.vipVehicle.seatedPoliceOccupants.forEach((occ) => (occ.visible = false));
      }
      this.riotPolice.forEach((r, idx) => {
        if (surroundCar) {
          // First 4 officers step out of VIP SUV hinged doors, others step out from escort convoy vehicles
          const doorSide = idx % 2 === 0 ? -1.45 : 1.45;
          const doorZ = idx < 2 ? 0.25 : -0.9;
          if (idx < 4) {
            r.position.set(
              this.vipPos.x + Math.cos(this.vipYaw) * doorSide + Math.sin(this.vipYaw) * doorZ,
              0,
              this.vipPos.z - Math.sin(this.vipYaw) * doorSide + Math.cos(this.vipYaw) * doorZ
            );
          } else {
            const escort = this.convoyCars[idx % Math.max(1, this.convoyCars.length)];
            if (escort) {
              r.position.set(escort.position.x + doorSide, 0, escort.position.z + 0.2);
            } else {
              r.position.copy(this.protestCenter).add(r.carRingOffset);
            }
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
      this.militaryDeployTimer = 0;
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

      this.militarySoldiers.forEach((ms, sIdx) => {
        const srcVehicle = this.militaryVehicles[sIdx % Math.max(1, this.militaryVehicles.length)];
        const doorX = (srcVehicle?.targetPos.x ?? this.protestCenter.x) + (sIdx % 2 === 0 ? -1.4 : 1.4);
        const doorZ = (srcVehicle?.targetPos.z ?? this.protestCenter.z) + (sIdx % 3 - 1) * 0.8;
        const safeSoldier = this.resolveCollisions(doorX, doorZ, 0.55);
        ms.position.set(safeSoldier.x, 0, safeSoldier.z);
        ms.yaw = Math.atan2(this.protestCenter.x - ms.position.x, this.protestCenter.z - ms.position.z);
        ms.rig.group.position.copy(ms.position);
        ms.rig.group.rotation.y = ms.yaw;
        ms.rig.group.visible = false; // Steps out once military convoy reaches target & opens doors!
      });
    } else if (!militaryActive) {
      for (const mv of this.militaryVehicles) mv.rig.group.visible = false;
      for (const ms of this.militarySoldiers) ms.rig.group.visible = false;
    }

    const prevResp = this.prevResponseLevel;
    const nextResp = protest.responseLevel || 'low';
    if (nextResp === 'medium' && (!wasActive || prevResp !== 'medium' || prevLoc !== protest.location || prevSurround !== surroundCar)) {
      this.waterCannonProgress = 0;
      const flankSign = surroundCar ? 1 : -1;
      const rawStart = this.resolveCollisions(
        this.protestCenter.x + flankSign * 26,
        this.protestCenter.z + 4.5,
        2.3
      );
      const rawTarget = this.resolveCollisions(
        this.protestCenter.x + flankSign * (surroundCar ? 10.2 : 8.5),
        this.protestCenter.z + 2.2,
        2.3
      );
      this.waterCannonStart.set(rawStart.x, 0, rawStart.z);
      this.waterCannonTarget.set(rawTarget.x, 0, rawTarget.z);
      this.waterCannonPos.copy(this.waterCannonStart);
      this.waterCannonYaw = Math.atan2(
        this.protestCenter.x - this.waterCannonTarget.x,
        this.protestCenter.z - this.waterCannonTarget.z
      );
      this.waterCannonRig.group.position.copy(this.waterCannonPos);
      this.waterCannonRig.group.rotation.y = this.waterCannonYaw;
      this.waterCannonRig.group.visible = true;
    } else if (nextResp !== 'medium') {
      this.waterCannonRig.group.visible = false;
      if (this.waterCannonRig.waterJetGroup) this.waterCannonRig.waterJetGroup.visible = false;
    }
    this.prevResponseLevel = nextResp;

    if (protest.currentOrder !== prevOrder) {
      this.protestOrderTimer = 0;
      this.protestDispersedNotified = false;
    }
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    if (this.graphicsQuality === quality || !this.renderer) return;
    this.graphicsQuality = quality;
    const dpr = window.devicePixelRatio || 1;
    if (quality === 'low') {
      this.renderer.setPixelRatio(this.isSoftwareGl ? 0.85 : Math.min(dpr, 1));
      this.renderer.shadowMap.enabled = false;
      if (this.sunLight) this.sunLight.castShadow = false;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(dpr, 1.35));
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      if (this.sunLight) {
        this.sunLight.castShadow = !this.isSoftwareGl;
        this.sunLight.shadow.mapSize.set(1024, 1024);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    } else {
      this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      if (this.sunLight) {
        this.sunLight.castShadow = !this.isSoftwareGl;
        this.sunLight.shadow.mapSize.set(this.isSoftwareGl ? 512 : 2048, this.isSoftwareGl ? 512 : 2048);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    this.postProcessing?.setQuality(quality, this.isSoftwareGl);
    this.atmosphereVfx?.setQuality(quality);
    const rw = this.container.clientWidth || window.innerWidth;
    const rh = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.postProcessing?.setSize(rw, rh);
  }

  public syncSecurityTelemetry(
    security: SecurityTelemetryState,
    graphicsQuality: GraphicsQuality = 'high',
    dissatisfiedMeetingOpen = false
  ): void {
    this.securityTelemetry = { ...security };
    this.setGraphicsQuality(graphicsQuality);
    if (this.setCompoundSecurityVisuals) {
      this.setCompoundSecurityVisuals(
        security.residenceGatesClosed,
        security.hqGatesClosed,
        security.cctvActive
      );
    }
    const respLevel = this.activeProtest?.responseLevel || 'low';
    const useShield = respLevel === 'medium' || respLevel === 'high';
    const useHelmet = respLevel === 'medium' || respLevel === 'high';
    for (const r of this.riotPolice) {
      setPoliceRiotGear(r.rig, useShield, useHelmet);
    }
    for (const o of this.escortSquad) {
      setPoliceRiotGear(o.rig, useShield, useHelmet);
    }
    for (const m of this.dissatisfiedMlas3D) {
      m.rig.group.visible = dissatisfiedMeetingOpen;
    }

    const totalInjuries = (security.injuredCivilians || 0) + (security.injuredPolice || 0);
    if (totalInjuries < this.lastDispatchedInjuryCount) {
      this.lastDispatchedInjuryCount = totalInjuries;
    } else if (
      totalInjuries > this.lastDispatchedInjuryCount &&
      this.ambulanceState === 'idle' &&
      this.currentZone === 'mumbai_city'
    ) {
      this.lastDispatchedInjuryCount = totalInjuries;
      this.dispatchAmbulanceRescue(this.protestCenter);
    }
  }

  public dispatchAmbulanceRescue(centerPos: THREE.Vector3 = this.protestCenter): void {
    if (this.ambulanceState !== 'idle' || this.currentZone !== 'mumbai_city') return;
    const rawStart = this.resolveCollisions(centerPos.x - 28, centerPos.z + 10, 2.3);
    const rawTarget = this.resolveCollisions(centerPos.x - 10.5, centerPos.z + 7.2, 2.3);
    const rawExit = this.resolveCollisions(centerPos.x - 34, centerPos.z + 14, 2.3);
    this.ambulanceStart.set(rawStart.x, 0, rawStart.z);
    this.ambulanceTarget.set(rawTarget.x, 0, rawTarget.z);
    this.ambulanceExitTarget.set(rawExit.x, 0, rawExit.z);
    this.ambulancePos.copy(this.ambulanceStart);
    this.ambulanceYaw = Math.atan2(
      this.ambulanceTarget.x - this.ambulanceStart.x,
      this.ambulanceTarget.z - this.ambulanceStart.z
    );
    this.ambulanceRig.group.position.copy(this.ambulancePos);
    this.ambulanceRig.group.rotation.y = this.ambulanceYaw;
    this.ambulanceRig.group.visible = true;

    // Pick a visible knocked-down protester or place casualty near clash edge
    const knocked = this.protesters.find((p) => p.rig.group.visible && p.knockedDownTimer > 0);
    if (knocked) {
      this.casualtyPos.copy(knocked.position);
    } else {
      const cSpot = this.resolveCollisions(centerPos.x - 3.2, centerPos.z + 5.2, 0.7);
      this.casualtyPos.set(cSpot.x, 0, cSpot.z);
    }
    this.ambulanceCasualtyRig.group.position.copy(this.casualtyPos);
    this.ambulanceCasualtyRig.group.rotation.y = 0.6;
    this.ambulanceCasualtyRig.group.visible = true;
    this.stretcherPatientRig.group.visible = false;
    this.stretcherGroup.visible = false;
    this.paramedics.forEach((pm) => (pm.rig.group.visible = false));

    this.ambulanceTimer = 0;
    this.ambulanceState = 'driving_in';
  }

  public startCorruptionArrestScene(politicianName: string, houseRole: string, amountCr: number): void {
    if (this.currentZone !== 'mumbai_city') {
      this.setWorldZone('mumbai_city');
    } else {
      this.applyTimeOfDayImmediate(this.timeOfDay);
    }

    // Place player on foot right in view of MLA/MP Office entrance courtyard
    this.inVehicle = false;
    this.vehiclePhase = 'walking';
    this.vipSpeed = 0;
    this.playerPos.set(34.5, 0, 39.2);
    this.playerYaw = Math.PI * 0.45;
    this.playerRig.group.visible = true;
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerYaw;
    this.callbacks.onVehicleStateChange?.(false, this.convoyActive, null);

    // Accused politician standing on MLA Office steps facing street
    this.arrestAccusedPos.set(46.8, 0, 41.0);
    this.arrestAccusedYaw = -Math.PI * 0.5;
    this.arrestAccusedRig.group.position.copy(this.arrestAccusedPos);
    this.arrestAccusedRig.group.rotation.y = this.arrestAccusedYaw;
    if (this.arrestAccusedRig.handcuffGroup) this.arrestAccusedRig.handcuffGroup.visible = false;
    this.arrestAccusedRig.group.visible = true;

    // Police Arrest Thar SUV drives in from avenue west -> stops at (39.6, 41.0) -> departs south-west
    this.arrestVanStart.set(17.5, 0, 41.0);
    this.arrestVanPark.set(39.6, 0, 41.0);
    this.arrestVanExit.set(16.0, 0, 56.0);
    this.arrestVanPos.copy(this.arrestVanStart);
    this.arrestVanYaw = Math.PI * 0.5;
    this.arrestPoliceVan.group.position.copy(this.arrestVanPos);
    this.arrestPoliceVan.group.rotation.y = this.arrestVanYaw;
    this.arrestPoliceVan.group.visible = true;
    setVehicleDoorsOpen(this.arrestPoliceVan, 0, 1);

    this.arrestOfficers.forEach((ao) => (ao.rig.group.visible = false));
    this.arrestWarrantMesh.visible = false;

    this.arrestSuspectName = politicianName;
    this.arrestHouseRole = houseRole;
    this.arrestAmountCr = amountCr;
    this.arrestTimer = 0;
    this.arrestState = 'van_arriving';
    this.lastArrestStageSent = '';

    this.camYaw = 0.15;
    this.camPitch = 0.34;
    this.camDist = 14.5;
    this.targetCamDist = 14.5;

    this.callbacks.onArrestSequenceStateChange?.({
      active: true,
      politicianName,
      houseRole,
      amountCr,
      stageLabel: 'Police Arrest Convoy arriving outside MLA/MP Office...',
    });
  }

  public skipArrestCutscene(): void {
    if (this.arrestState === 'idle') return;
    this.arrestState = 'idle';
    this.arrestPoliceVan.group.visible = false;
    this.arrestAccusedRig.group.visible = false;
    if (this.arrestAccusedRig.handcuffGroup) this.arrestAccusedRig.handcuffGroup.visible = false;
    this.arrestOfficers.forEach((ao) => (ao.rig.group.visible = false));
    this.arrestWarrantMesh.visible = false;
    this.lastArrestStageSent = '';
    this.callbacks.onArrestSequenceStateChange?.(null);
  }

  public getWorldMapSnapshot(): WorldMapSnapshot {
    const protPositions: Array<{ x: number; z: number; personality?: CrowdPersonality }> = [];
    for (let i = 0; i < this.protesters.length; i += 2) {
      const p = this.protesters[i];
      if (p.rig.group.visible) {
        protPositions.push({
          x: Math.round(p.position.x * 10) / 10,
          z: Math.round(p.position.z * 10) / 10,
          personality: this.activeProtest?.personality,
        });
      }
    }
    const polPositions: { x: number; z: number }[] = [];
    for (const r of this.riotPolice) {
      if (r.rig.group.visible) {
        polPositions.push({ x: Math.round(r.position.x * 10) / 10, z: Math.round(r.position.z * 10) / 10 });
      }
    }
    for (const o of this.escortSquad) {
      if (o.rig.group.visible) {
        polPositions.push({ x: Math.round(o.position.x * 10) / 10, z: Math.round(o.position.z * 10) / 10 });
      }
    }
    const milPositions: { x: number; z: number }[] = [];
    for (const ms of this.militarySoldiers) {
      if (ms.rig.group.visible) {
        milPositions.push({ x: Math.round(ms.position.x * 10) / 10, z: Math.round(ms.position.z * 10) / 10 });
      }
    }
    const trafficPositions = this.trafficVehicles.map((t) => ({
      x: Math.round(t.position.x * 10) / 10,
      z: Math.round(t.position.z * 10) / 10,
      kind: t.kind,
    }));
    return {
      vipX: Math.round(this.vipPos.x * 10) / 10,
      vipZ: Math.round(this.vipPos.z * 10) / 10,
      playerX: Math.round(this.playerPos.x * 10) / 10,
      playerZ: Math.round(this.playerPos.z * 10) / 10,
      inVehicle: this.inVehicle,
      protestActive: Boolean(this.activeProtest?.active),
      protestCenterX: Math.round(this.protestCenter.x * 10) / 10,
      protestCenterZ: Math.round(this.protestCenter.z * 10) / 10,
      policePositions: polPositions,
      militaryPositions: milPositions,
      protesterPositions: protPositions,
      perimeterRadiusM: this.securityTelemetry?.securityPerimeterM ?? 100,
      trafficPositions,
      heliX: Math.round(this.heliPos.x * 10) / 10,
      heliZ: Math.round(this.heliPos.z * 10) / 10,
      speedKmh: this.inVehicle ? Math.round(Math.abs(this.vipSpeed) * 3.8) : 0,
      vipVehicleType: this.vipVehicleType,
      timeOfDay: this.timeOfDay,
      sirenActive: this.sirenActive,
      roadshowActive: this.roadshowActive,
      aerialCamActive: this.aerialCamActive,
      playerArmed: this.playerArmed,
    };
  }

  public escapeAlternativeRoute(): void {
    if (this.currentZone !== 'mumbai_city') return;
    const altSpots = [
      new THREE.Vector3(-34, 0, -76),
      new THREE.Vector3(74, 0, -76),
      new THREE.Vector3(-34, 0, 76),
      new THREE.Vector3(74, 0, 76),
    ];
    let best = altSpots[0];
    let bestDist = -1;
    for (const s of altSpots) {
      const d = s.distanceToSquared(this.vipPos);
      if (d > bestDist) {
        bestDist = d;
        best = s;
      }
    }
    this.vipPos.copy(best);
    this.playerPos.copy(best);
    this.vipVehicle.group.position.copy(this.vipPos);
    this.protestCenter.copy(best);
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
      this.applyTimeOfDayImmediate(this.timeOfDay);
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
      this.applyTimeOfDayImmediate(this.timeOfDay);
    }
    const zoneMap: Record<ProtestLocationId, string> = {
      vidhan_bhavan: 'zone_vidhan',
      mantralaya: 'zone_mantralaya',
      bmc: 'zone_bmc',
      party_hq: 'zone_party_hq',
      residence: 'zone_living_bungalow',
      mla_office: 'zone_mla_office',
      rally_ground: 'zone_maidan',
      opposition_hq: 'zone_opposition_hq',
    };
    const anchor = PROTEST_ANCHORS[location] || PROTEST_ANCHORS.vidhan_bhavan;
    this.teleportToLandmark(zoneMap[location] || 'zone_vidhan');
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

  public setPlayerArmed(armed: boolean): void {
    const next = armed && this.vehiclePhase === 'walking';
    if (this.playerArmed === next) return;
    this.playerArmed = next;
    setCharacterArmed(this.playerRig, next);
    if (!next && this.playerRig.muzzleFlash) {
      this.playerRig.muzzleFlash.visible = false;
    }
    this.callbacks.onWeaponStateChange?.(next);
  }

  public togglePlayerWeapon(): boolean {
    if (this.paused || this.titlePanMode || this.vehiclePhase !== 'walking') {
      return this.playerArmed;
    }
    this.setPlayerArmed(!this.playerArmed);
    return this.playerArmed;
  }

  private spawnBulletTracer(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    color = '#FEF08A'
  ): void {
    const slot = this.bulletTracers.find((t) => t.timer <= 0) || this.bulletTracers[0];
    if (!slot) return;
    const posAttr = slot.line.geometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.setXYZ(0, ax, ay, az);
    posAttr.setXYZ(1, bx, by, bz);
    posAttr.needsUpdate = true;
    slot.mat.color.set(color);
    slot.mat.opacity = 0.92;
    slot.timer = 0.095;
    slot.line.visible = true;
    if (this.muzzleFlashLight) {
      this.muzzleFlashLight.position.set(ax, ay + 0.1, az);
      this.muzzleFlashLight.intensity = 3.2;
      this.muzzleFlashLightTimer = 0.065;
    }
  }

  public firePlayerWeapon(): void {
    if (
      this.paused ||
      this.titlePanMode ||
      this.currentZone !== 'mumbai_city' ||
      this.vehiclePhase !== 'walking' ||
      this.weaponCooldown > 0
    ) {
      return;
    }
    if (!this.playerArmed) {
      this.setPlayerArmed(true);
    }

    this.weaponCooldown = 0.34;
    this.playerFireTimer = 0.16;
    if (this.playerRig.muzzleFlash) {
      this.playerRig.muzzleFlash.visible = true;
    }

    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);
    const muzzleX = this.playerPos.x + fwdX * 0.65;
    const muzzleY = 1.54;
    const muzzleZ = this.playerPos.z + fwdZ * 0.65;

    let maxRange = 24;
    let suppressedProtesters = 0;
    let hitCivilian = false;
    let hitNpcName: string | undefined;

    // 1. Check active protesters along forward cone
    if (this.activeProtest?.active) {
      for (const pr of this.protesters) {
        if (!pr.rig.group.visible || pr.knockedDownTimer > 0) continue;
        const dx = pr.position.x - muzzleX;
        const dz = pr.position.z - muzzleZ;
        const along = dx * fwdX + dz * fwdZ;
        if (along > 0.2 && along < maxRange) {
          const perp = Math.abs(dx * fwdZ - dz * fwdX);
          if (perp < 1.15) {
            pr.knockedDownTimer = 4.8;
            pr.speedNorm = 0;
            pr.position.x += fwdX * 1.4;
            pr.position.z += fwdZ * 1.4;
            suppressedProtesters++;
            if (along < maxRange) maxRange = along;
            if (suppressedProtesters >= 2) break;
          }
        }
      }
    }

    // 2. Check Mumbai pedestrians in forward line of fire
    for (const ped of this.pedestrians) {
      if (ped.knockedDownTimer > 0) continue;
      const dx = ped.position.x - muzzleX;
      const dz = ped.position.z - muzzleZ;
      const along = dx * fwdX + dz * fwdZ;
      if (along > 0.2 && along < maxRange) {
        const perp = Math.abs(dx * fwdZ - dz * fwdX);
        if (perp < 0.85) {
          ped.knockedDownTimer = 6.5;
          ped.speedNorm = 0;
          hitCivilian = true;
          maxRange = along;
          break;
        }
      }
      // Nearby citizens scatter when gunfire echoes
      if (dx * dx + dz * dz < 169) {
        ped.speedNorm = 1.55;
      }
    }

    // 3. Check Mumbai political/police NPCs in line of fire
    for (const npc of this.npcs) {
      if (npc.zone !== 'mumbai_city') continue;
      const dx = npc.position.x - muzzleX;
      const dz = npc.position.z - muzzleZ;
      const along = dx * fwdX + dz * fwdZ;
      if (along > 0.2 && along < maxRange) {
        const perp = Math.abs(dx * fwdZ - dz * fwdX);
        if (perp < 0.85) {
          hitNpcName = npc.name;
          maxRange = along;
          break;
        }
      }
    }

    // 4. Stop tracer against parked / traffic vehicles
    for (const tr of this.trafficVehicles) {
      const dx = tr.position.x - muzzleX;
      const dz = tr.position.z - muzzleZ;
      const along = dx * fwdX + dz * fwdZ;
      if (along > 0.5 && along < maxRange) {
        const perp = Math.abs(dx * fwdZ - dz * fwdX);
        if (perp < 1.2) maxRange = along;
      }
    }

    this.spawnBulletTracer(
      muzzleX,
      muzzleY,
      muzzleZ,
      muzzleX + fwdX * maxRange,
      muzzleY - 0.12,
      muzzleZ + fwdZ * maxRange,
      '#FEF08A'
    );

    const loc = this.getNearestProtestLocation(this.playerPos);
    this.callbacks.onWeaponFired?.({
      by: 'player',
      hitCivilian,
      hitNpcName,
      suppressedProtesters,
      location: loc,
    });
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
    this.postProcessing?.setSize(w, h);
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
    if (e.code === 'KeyX' && !e.repeat) {
      this.togglePlayerWeapon();
    }
    if (e.code === 'KeyV' && !e.repeat) {
      this.firePlayerWeapon();
    }
    if (!this.paused && !this.titlePanMode && !e.repeat) {
      if (e.code === 'KeyH') this.triggerHorn();
      if (e.code === 'KeyG') this.cycleVipVehicle();
      if (e.code === 'KeyL') this.toggleSiren();
      if (e.code === 'KeyC') this.toggleAerialCam();
      if (e.code === 'KeyR') this.toggleRoadshow();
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
      x = THREE.MathUtils.clamp(x, -41.2, 102);
      z = THREE.MathUtils.clamp(z, -106, 106);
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

  private resolveHumanAroundVehicles(nx: number, nz: number, r = 0.55, avoidVip = true): { x: number; z: number } {
    let x = nx;
    let z = nz;
    if (this.currentZone !== 'mumbai_city') return { x, z };

    const pushOutFromVehicle = (vx: number, vz: number, vyaw: number, ext: VehicleCapsuleExtent) => {
      const fx = Math.sin(vyaw) * ext.halfLen;
      const fz = Math.cos(vyaw) * ext.halfLen;
      const minD = ext.rad + r;
      const minDSq = minD * minD;
      for (let s = -1; s <= 1; s += 2) {
        const cx = vx + fx * s;
        const cz = vz + fz * s;
        const dx = x - cx;
        const dz = z - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDSq) {
          const d = Math.sqrt(dSq) || 0.001;
          const pen = minD - d;
          x += (dx / d) * pen;
          z += (dz / d) * pen;
        }
      }
    };

    if (avoidVip) {
      pushOutFromVehicle(this.vipPos.x, this.vipPos.z, this.vipYaw, getVehicleExtent(this.vipVehicleType));
    }
    for (const p of this.parkedPatrolCars) {
      pushOutFromVehicle(p.group.position.x, p.group.position.z, p.group.rotation.y, getVehicleExtent('police'));
    }
    for (const tr of this.trafficVehicles) {
      pushOutFromVehicle(tr.position.x, tr.position.z, tr.yaw, getVehicleExtent(tr.kind));
    }
    if (this.convoyActive) {
      for (const c of this.convoyCars) {
        pushOutFromVehicle(c.position.x, c.position.z, c.yaw, getVehicleExtent('police'));
      }
    }
    if (this.waterCannonRig?.group.visible) {
      pushOutFromVehicle(this.waterCannonPos.x, this.waterCannonPos.z, this.waterCannonYaw, getVehicleExtent('water_cannon'));
    }
    if (this.ambulanceRig?.group.visible) {
      pushOutFromVehicle(this.ambulancePos.x, this.ambulancePos.z, this.ambulanceYaw, getVehicleExtent('ambulance'));
    }
    for (const mv of this.militaryVehicles) {
      if (mv.rig.group.visible) {
        pushOutFromVehicle(mv.position.x, mv.position.z, mv.yaw, getVehicleExtent('military'));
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
        animateVehicleRig(car.rig, car.speed, car.steer, dt, elapsed, isMoving || this.sirenActive);
      }

      // Enforce solid separation between convoy SUVs, VIP vehicle, parked patrols, and traffic
      const convoyExt = getVehicleExtent('police');
      const vipExt = getVehicleExtent(this.vipVehicleType);
      for (let i = 0; i < this.convoyCars.length; i++) {
        const cA = this.convoyCars[i];
        if (
          resolveVehicleCapsulePair(
            cA.position.x,
            cA.position.z,
            cA.yaw,
            convoyExt,
            this.vipPos.x,
            this.vipPos.z,
            this.vipYaw,
            vipExt,
            1.0,
            0.0
          )
        ) {
          cA.position.x = _tmpSepOut.ax;
          cA.position.z = _tmpSepOut.az;
        }
        for (let j = i + 1; j < this.convoyCars.length; j++) {
          const cB = this.convoyCars[j];
          if (
            resolveVehicleCapsulePair(
              cA.position.x,
              cA.position.z,
              cA.yaw,
              convoyExt,
              cB.position.x,
              cB.position.z,
              cB.yaw,
              convoyExt,
              0.5,
              0.5
            )
          ) {
            cA.position.x = _tmpSepOut.ax;
            cA.position.z = _tmpSepOut.az;
            cB.position.x = _tmpSepOut.bx;
            cB.position.z = _tmpSepOut.bz;
          }
        }
        for (const p of this.parkedPatrolCars) {
          if (
            resolveVehicleCapsulePair(
              cA.position.x,
              cA.position.z,
              cA.yaw,
              convoyExt,
              p.group.position.x,
              p.group.position.z,
              p.group.rotation.y,
              convoyExt,
              1.0,
              0.0
            )
          ) {
            cA.position.x = _tmpSepOut.ax;
            cA.position.z = _tmpSepOut.az;
          }
        }
        cA.rig.group.position.copy(cA.position);
      }
    } else {
      // Not seated / walking: all 12 escort vehicles remain parked stationary where they stopped!
      for (const car of this.convoyCars) {
        car.speed = THREE.MathUtils.damp(car.speed, 0, 12, dt);
        car.steer = THREE.MathUtils.damp(car.steer, 0, 12, dt);
        car.rig.group.position.copy(car.position);
        car.rig.group.rotation.y = car.yaw;
        animateVehicleRig(car.rig, 0, car.steer, dt, elapsed, this.sirenActive);
      }
    }
  }

  private updateSecurityEscortSquad(dt: number, elapsed: number): void {
    if (this.currentZone !== 'mumbai_city') return;

    const protestThreat =
      Boolean(this.activeProtest?.active) &&
      (this.activeProtest?.responseLevel === 'high' || (this.securityTelemetry?.crowdPressure ?? 100) < 42);
    const escortArmed = this.playerArmed || protestThreat;

    if (this.vehiclePhase === 'entering') {
      // Smooth boarding animation: 4 Police Officers board into the 4 interior VIP SUV seats + 4 board escort SUVs!
      const t = smoothstep01(this.transitionProgress);
      const boardFactor = Math.min(1, t / 0.78);

      this.escortSquad.forEach((officer, idx) => {
        setCharacterArmed(officer.rig, false);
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
      setCharacterArmed(officer.rig, escortArmed);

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
        escortArmed ? 'aim_gun' : officer.speedNorm < 0.08 ? 'guard' : false
      );
    }
  }

  private updateSimulation(dt: number, elapsed: number): void {
    if (this.seaUniforms) {
      this.seaUniforms.uTime.value = elapsed;
    }
    this.skySystem?.update(elapsed, this.camera.position);
    this.atmosphereVfx?.update(
      dt,
      elapsed,
      this.vipPos,
      this.vipSpeed,
      this.vipYaw,
      this.vehiclePhase === 'driving'
    );
    // Subtle motion blur intensity driven by VIP speed and rapid camera rotation
    const speedBlur = this.vehiclePhase === 'driving' ? Math.max(0, (Math.abs(this.vipSpeed) - 8) / 22) : 0;
    const yawDelta = Math.abs(this.camYaw - this.prevCamYaw) / Math.max(0.001, dt);
    const turnBlur = Math.min(0.45, Math.max(0, (yawDelta - 1.6) * 0.14));
    this.prevCamYaw = this.camYaw;
    const motionAmt = this.titlePanMode ? 0 : Math.min(0.85, speedBlur * 0.72 + turnBlur);
    this.postProcessing?.updateMotion(motionAmt, Math.sin(this.camYaw - this.vipYaw) * 0.35, -0.15 * speedBlur);

    if (this.metroCompleted && this.metroTrainGroup) {
      this.metroTrainGroup.position.z = Math.sin(elapsed * 0.28) * 46;
    }

    // Idle animations for stationed police guards & political NPCs (police draw pistols during emergencies)
    const highAlertGuard =
      this.playerArmed ||
      Boolean(this.activeProtest?.active && (this.activeProtest.responseLevel === 'high' || (this.securityTelemetry?.crowdPressure ?? 100) < 42));
    for (const npc of this.npcs) {
      if (npc.zone !== this.currentZone) continue;
      if (npc.guardStance) {
        const drawGuardGun = highAlertGuard && (npc.position.distanceToSquared(this.playerPos) < 480 || Boolean(this.activeProtest?.active));
        setCharacterArmed(npc.rig, drawGuardGun);
        animateHumanRig(npc.rig, 0, elapsed, npc.phase, dt, drawGuardGun ? 'aim_gun' : 'guard');
      } else {
        animateHumanRig(npc.rig, 0, elapsed, npc.phase, dt, false);
      }
    }

    if (this.titlePanMode) {
      const angle = elapsed * 0.14;
      this.camera.position.set(Math.sin(angle) * 62, 24 + Math.sin(elapsed * 0.25) * 3.5, Math.cos(angle) * 62);
      this.camera.lookAt(14, 6, -4);
      this.updateConvoyAndPatrols(dt, elapsed);
      this.updateMumbaiTrafficAndSeaAir(dt, elapsed);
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
    this.vehicleCrashCooldown = Math.max(0, this.vehicleCrashCooldown - dt);
    this.playerFireTimer = Math.max(0, this.playerFireTimer - dt);
    this.weaponCooldown = Math.max(0, this.weaponCooldown - dt);
    this.policeFireCooldown = Math.max(0, this.policeFireCooldown - dt);
    if (this.playerRig?.muzzleFlash) {
      this.playerRig.muzzleFlash.visible = this.playerFireTimer > 0.08;
    }
    if (this.muzzleFlashLightTimer > 0) {
      this.muzzleFlashLightTimer = Math.max(0, this.muzzleFlashLightTimer - dt);
      if (this.muzzleFlashLightTimer <= 0 && this.muzzleFlashLight) {
        this.muzzleFlashLight.intensity = 0;
      }
    }
    for (const tr of this.bulletTracers) {
      if (tr.timer > 0) {
        tr.timer = Math.max(0, tr.timer - dt);
        tr.mat.opacity = Math.min(1, tr.timer / 0.095);
        if (tr.timer <= 0) tr.line.visible = false;
      }
    }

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
      const variantTopSpeed =
        this.vipVehicleType === 'cm_limo'
          ? 28
          : this.vipVehicleType === 'vip_suv'
          ? 24
          : this.vipVehicleType === 'armored_apc'
          ? 22
          : 21;
      const baseCruiseSpeed = Math.round(variantTopSpeed * 0.68);
      const maxSpeed = this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchSprint ? variantTopSpeed : baseCruiseSpeed;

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
        let vx = resolved.x;
        let vz = resolved.z;
        const vipExt = getVehicleExtent(this.vipVehicleType);
        let hitOtherCar = false;
        const crashSpeed = Math.abs(this.vipSpeed);

        // Solid 2-circle collisions against all Mumbai traffic vehicles
        for (const tr of this.trafficVehicles) {
          const trExt = getVehicleExtent(tr.kind);
          if (resolveVehicleCapsulePair(vx, vz, this.vipYaw, vipExt, tr.position.x, tr.position.z, tr.yaw, trExt, 0.72, 0.28)) {
            vx = _tmpSepOut.ax;
            vz = _tmpSepOut.az;
            tr.position.x = _tmpSepOut.bx;
            tr.position.z = _tmpSepOut.bz;
            tr.currentSpeed = 0;
            hitOtherCar = true;
          }
        }
        // Solid collisions against parked police patrol cars
        const polExt = getVehicleExtent('police');
        for (const patrol of this.parkedPatrolCars) {
          if (
            resolveVehicleCapsulePair(
              vx,
              vz,
              this.vipYaw,
              vipExt,
              patrol.group.position.x,
              patrol.group.position.z,
              patrol.group.rotation.y,
              polExt,
              1.0,
              0.0
            )
          ) {
            vx = _tmpSepOut.ax;
            vz = _tmpSepOut.az;
            hitOtherCar = true;
          }
        }
        // Solid collisions against water cannon, ambulance, military vehicles & visiting car
        if (this.waterCannonRig?.group.visible) {
          if (
            resolveVehicleCapsulePair(
              vx,
              vz,
              this.vipYaw,
              vipExt,
              this.waterCannonPos.x,
              this.waterCannonPos.z,
              this.waterCannonYaw,
              getVehicleExtent('water_cannon'),
              1.0,
              0.0
            )
          ) {
            vx = _tmpSepOut.ax;
            vz = _tmpSepOut.az;
            hitOtherCar = true;
          }
        }
        if (this.ambulanceRig?.group.visible) {
          if (
            resolveVehicleCapsulePair(
              vx,
              vz,
              this.vipYaw,
              vipExt,
              this.ambulancePos.x,
              this.ambulancePos.z,
              this.ambulanceYaw,
              getVehicleExtent('ambulance'),
              1.0,
              0.0
            )
          ) {
            vx = _tmpSepOut.ax;
            vz = _tmpSepOut.az;
            hitOtherCar = true;
          }
        }
        for (const mv of this.militaryVehicles) {
          if (mv.rig.group.visible) {
            if (
              resolveVehicleCapsulePair(
                vx,
                vz,
                this.vipYaw,
                vipExt,
                mv.position.x,
                mv.position.z,
                mv.yaw,
                getVehicleExtent('military'),
                1.0,
                0.0
              )
            ) {
              vx = _tmpSepOut.ax;
              vz = _tmpSepOut.az;
              hitOtherCar = true;
            }
          }
        }
        if (this.visitingLeaderCar?.group.visible) {
          if (
            resolveVehicleCapsulePair(
              vx,
              vz,
              this.vipYaw,
              vipExt,
              this.visitingCarPos.x,
              this.visitingCarPos.z,
              this.visitingCarYaw,
              polExt,
              1.0,
              0.0
            )
          ) {
            vx = _tmpSepOut.ax;
            vz = _tmpSepOut.az;
            hitOtherCar = true;
          }
        }

        if (hitOtherCar) {
          const safeAfterCar = this.resolveCollisions(vx, vz, 1.45);
          vx = safeAfterCar.x;
          vz = safeAfterCar.z;
          this.vipSpeed *= -0.18;
          if (crashSpeed > 3.2 && this.vehicleCrashCooldown <= 0) {
            this.vehicleCrashCooldown = 0.55;
            this.callbacks.onVehicleCrash?.(crashSpeed > 12);
          }
        }

        this.vipPos.set(vx, 0, vz);
        this.playerPos.copy(this.vipPos);
      }

      this.vipVehicle.group.position.copy(this.vipPos);
      this.vipVehicle.group.rotation.y = this.vipYaw;
      animateVehicleRig(this.vipVehicle, this.vipSpeed, this.vipSteer, dt, elapsed, this.sirenActive || Math.abs(this.vipSpeed) > 1.5);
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
        const resolvedCars = this.resolveHumanAroundVehicles(resolved.x, resolved.z, 0.55, true);
        this.playerPos.x = resolvedCars.x;
        this.playerPos.z = resolvedCars.z;

        const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, dt * 12);
        speedNorm = sprint * analogScale;
      }

      this.playerRig.group.position.copy(this.playerPos);
      this.playerRig.group.rotation.y = this.playerYaw;
      const playerAction: HumanActionMode | false =
        this.playerFireTimer > 0
          ? 'fire_gun'
          : this.playerArmed
          ? 'aim_gun'
          : this.playerStrikeTimer > 0
          ? 'player_fight'
          : false;
      animateHumanRig(this.playerRig, speedNorm, elapsed, 0, dt, playerAction);

      if (this.currentZone === 'mumbai_city') {
        animateVehicleRig(this.vipVehicle, 0, 0, dt, elapsed, false);
      }
    }

    if (this.currentZone === 'mumbai_city') {
      this.updateConvoyAndPatrols(dt, elapsed);
      this.updateMumbaiTrafficAndSeaAir(dt, elapsed);
      this.updateSecurityEscortSquad(dt, elapsed);
      this.updateProtestAndRiotControl(dt, elapsed);
      this.updateAmbulanceRescue(dt, elapsed);
      this.updateCorruptionArrestSequence(dt, elapsed);
      this.updateCivilianPedestrians(dt, elapsed);
      this.updateRoadshowMilestones(elapsed);
    }

    // Update Summoned Party Leader Car Arrival & Meeting
    this.updateVisitingLeader(dt, elapsed);

    // Smoothly damped third-person camera (with cinematic focus for ACB arrest or Aerial VIP Chopper Cam)
    const isArrestFocus = this.currentZone === 'mumbai_city' && this.arrestState !== 'idle';
    const targetAnchor = isArrestFocus
      ? _arrestCamAnchor.set(
          this.arrestState === 'boarding_and_departing'
            ? THREE.MathUtils.lerp(41.5, this.arrestVanPos.x, 0.45)
            : this.arrestState === 'escorting_to_van'
            ? (this.arrestVanPos.x + this.arrestAccusedPos.x) * 0.5
            : 42.8,
          0,
          41.0
        )
      : this.vehiclePhase === 'driving'
      ? this.vipPos
      : this.playerPos;

    if (this.sunLight) {
      const sunOffX = this.timeOfDay === 'sunset' ? -68 : this.timeOfDay === 'night' ? -30 : 55;
      const sunOffY = this.timeOfDay === 'sunset' ? 32 : this.timeOfDay === 'night' ? 48 : 78;
      const sunOffZ = this.timeOfDay === 'sunset' ? 48 : this.timeOfDay === 'night' ? -25 : 45;
      this.sunLight.position.set(targetAnchor.x + sunOffX, sunOffY, targetAnchor.z + sunOffZ);
      this.sunLight.target.position.set(targetAnchor.x, 0, targetAnchor.z);
    }

    const camLambda = 1 - Math.exp(-8.5 * dt);
    if (this.aerialCamActive && this.currentZone === 'mumbai_city' && !isArrestFocus) {
      const aftX = Math.sin(this.heliYaw);
      const aftZ = Math.cos(this.heliYaw);
      _desiredCamPos.set(
        this.heliPos.x - aftX * 15.5,
        this.heliPos.y + 7.5,
        this.heliPos.z - aftZ * 15.5
      );
      this.camera.position.lerp(_desiredCamPos, 1 - Math.exp(-4.5 * dt));
      _lookTarget.set(
        THREE.MathUtils.lerp(this.heliPos.x, targetAnchor.x, 0.45),
        2.5,
        THREE.MathUtils.lerp(this.heliPos.z, targetAnchor.z, 0.45)
      );
      this.camera.lookAt(_lookTarget);
    } else {
      const horizDist = Math.cos(this.camPitch) * this.camDist;
      const vertDist = Math.sin(this.camPitch) * this.camDist + (this.vehiclePhase === 'driving' ? 2.4 : 1.7);
      _desiredCamPos.set(
        targetAnchor.x + Math.sin(this.camYaw) * horizDist,
        targetAnchor.y + vertDist,
        targetAnchor.z + Math.cos(this.camYaw) * horizDist
      );
      this.clampCameraClearOfBuildings(_desiredCamPos);
      this.camera.position.lerp(_desiredCamPos, camLambda);
      _lookTarget.set(
        targetAnchor.x,
        targetAnchor.y + (this.vehiclePhase === 'driving' || isArrestFocus ? 1.4 : 1.55),
        targetAnchor.z
      );
      this.camera.lookAt(_lookTarget);
    }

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

    // Update vehicle damage hazard lights & door hinges
    if (this.vipVehicle) {
      const vipDoorTarget =
        this.vehiclePhase === 'entering' ||
        this.vehiclePhase === 'exiting' ||
        (protest?.active && protest?.policeCalled && this.policeDoorExitTimer < 1.1)
          ? 1.12
          : 0;
      setVehicleDoorsOpen(this.vipVehicle, vipDoorTarget, dt);
      applyVehicleDamageState(this.vipVehicle, this.securityTelemetry?.vehicleHealth ?? 100, elapsed);
    }
    const escortDoorsOpen =
      this.vehiclePhase === 'entering' ||
      this.vehiclePhase === 'exiting' ||
      Boolean(protest?.active && protest?.policeCalled && this.policeDoorExitTimer < 1.25);
    for (const car of this.convoyCars) {
      setVehicleDoorsOpen(car.rig, escortDoorsOpen ? 1.05 : 0, dt);
    }

    // Dynamic Protective Square Perimeter visualization (100m -> 10m)
    if (this.perimeterSquareGroup) {
      const showPerim = Boolean(protest?.active && (protest.militaryCalled || protest.policeCalled || protest.surroundCar));
      this.perimeterSquareGroup.visible = showPerim;
      if (showPerim) {
        const centerAnchor = this.protestCenter;
        const perimM = this.securityTelemetry?.securityPerimeterM ?? 100;
        const halfWorld = Math.max(4.8, Math.min(18, perimM * 0.18));
        this.perimeterSquareGroup.position.set(centerAnchor.x, 0, centerAnchor.z);
        this.perimeterSquareGroup.scale.set(halfWorld, 1, halfWorld);
        if (this.perimeterLineMat) {
          const pressure = this.securityTelemetry?.crowdPressure ?? 100;
          this.perimeterLineMat.color.set(
            protest?.militaryCalled
              ? '#F59E0B'
              : pressure <= 25
              ? '#EF4444'
              : pressure <= 60
              ? '#F97316'
              : '#10B981'
          );
        }
      }
    }

    if (!protest || !protest.active || this.protestDispersedNotified) {
      for (const p of this.protesters) p.rig.group.visible = false;
      for (const r of this.riotPolice) r.rig.group.visible = false;
      for (const mv of this.militaryVehicles) mv.rig.group.visible = false;
      for (const ms of this.militarySoldiers) ms.rig.group.visible = false;
      for (const j of this.journalists) j.rig.group.visible = false;
      for (const b of this.policeBarricades) b.group.visible = false;
      if (this.waterCannonRig) {
        this.waterCannonRig.group.visible = false;
        if (this.waterCannonRig.waterJetGroup) this.waterCannonRig.waterJetGroup.visible = false;
      }
      if (this.perimeterSquareGroup) this.perimeterSquareGroup.visible = false;
      return;
    }

    const surroundCar = Boolean(protest.surroundCar);
    const order = protest.currentOrder;
    const playerAnchor = this.inVehicle ? this.vipPos : this.playerPos;

    if (surroundCar) {
      this.protestChasingPlayer = true;
      this.protestCenter.copy(this.vipPos);
    } else if (this.currentZone === 'mumbai_city' && order !== 'dialogue' && order !== 'lathi_charge') {
      const distToPlayer = playerAnchor.distanceTo(this.protestCenter);
      if (distToPlayer < 36) {
        this.protestChasingPlayer = true;
      }
      if (this.protestChasingPlayer && distToPlayer > 1.2) {
        _deltaVec.subVectors(playerAnchor, this.protestCenter);
        _deltaVec.y = 0;
        const stepLen = Math.min(distToPlayer - 0.8, (this.inVehicle ? 13.0 : 8.5) * dt);
        if (stepLen > 0) {
          _deltaVec.normalize().multiplyScalar(stepLen);
          this.protestCenter.add(_deltaVec);
        }
      }
    }

    this.policeDoorExitTimer += dt;
    if (protest.militaryCalled || protest.currentOrder === 'military_protection') {
      this.militaryDeployTimer += dt;
    }

    if (order === 'lathi_charge' || order === 'dialogue' || order === 'military_protection') {
      this.protestOrderTimer += dt;
    }

    if (protest.againstPlayer) {
      this.criminalProtestTimer += dt;
    }

    // Position 3D Broadcast Journalists covering the protest / corruption scene
    this.journalists.forEach((j, jIdx) => {
      j.rig.group.visible = true;
      _targetPos.copy(this.protestCenter).add(j.offset);
      const safeJ = this.resolveCollisions(_targetPos.x, _targetPos.z, 0.55);
      j.position.set(safeJ.x, 0, safeJ.z);
      j.rig.group.position.copy(j.position);
      j.rig.group.rotation.y = Math.atan2(
        this.protestCenter.x - j.position.x,
        this.protestCenter.z - j.position.z
      );
      animateHumanRig(j.rig, 0, elapsed, j.phase + jIdx * 0.4, dt, 'guard');
    });

    const visibleCrowdLimit = Math.min(this.protesters.length, protest.crowdCount || (surroundCar ? 100 : 28));
    const perimM = this.securityTelemetry?.securityPerimeterM ?? 100;
    const sqHalf = Math.max(4.8, Math.min(18, perimM * 0.18));
    const pressure = this.securityTelemetry?.crowdPressure ?? 60;
    const playerNearProtest =
      this.currentZone === 'mumbai_city' && (this.protestChasingPlayer || playerAnchor.distanceTo(this.protestCenter) < 36);
    const attackAnchor = this.protestCenter;
    const isMilitaryOrder = Boolean(protest.militaryCalled || order === 'military_protection');

    // 1. Update Riot / Car-Protection Police Squad (actively intercepts & pushes back attacking protesters; draws pistols under High Response/crisis)
    const policeFirearmsDrawn =
      !protest.againstPlayer &&
      (this.playerArmed || protest.responseLevel === 'high' || pressure < 34);
    let riotShotFiredThisTick = false;

    if (protest.policeCalled) {
      const waitDoorOpen = surroundCar && this.policeDoorExitTimer < 0.45;
      const policeRingR = isMilitaryOrder
        ? Math.max(3.5, sqHalf - 1.35)
        : surroundCar
        ? 3.55
        : playerNearProtest
        ? 3.35
        : 4.1;
      const cordonCenter = this.protestCenter;

      for (let rIdx = 0; rIdx < this.riotPolice.length; rIdx++) {
        const r = this.riotPolice[rIdx];
        if (!r.rig.group.visible) r.rig.group.visible = true;
        setCharacterArmed(r.rig, policeFirearmsDrawn);
        if (r.rig.muzzleFlash) r.rig.muzzleFlash.visible = false;

        if (waitDoorOpen) {
          r.rig.group.position.copy(r.position);
          animateHumanRig(r.rig, 0, elapsed, r.phase, dt, policeFirearmsDrawn ? 'aim_gun' : 'guard');
          continue;
        }
        let policeAction: HumanActionMode = policeFirearmsDrawn ? 'aim_gun' : 'guard';

        if (order === 'lathi_charge' && !protest.againstPlayer && visibleCrowdLimit > 0) {
          const targetProtester = this.protesters[(r.targetIdx + rIdx) % visibleCrowdLimit];
          if (this.protestOrderTimer < 3.4 && targetProtester) {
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
            if (policeFirearmsDrawn && dist < 4.5 && !riotShotFiredThisTick && this.policeFireCooldown <= 0 && rIdx % 4 === 0) {
              policeAction = 'warning_shot';
              riotShotFiredThisTick = true;
              this.policeFireCooldown = 0.85;
              if (r.rig.muzzleFlash) r.rig.muzzleFlash.visible = true;
              this.spawnBulletTracer(r.position.x, 1.9, r.position.z, r.position.x + Math.sin(r.yaw) * 4, 5.2, r.position.z + Math.cos(r.yaw) * 4, '#FDE047');
              this.callbacks.onWeaponFired?.({
                by: 'police',
                hitCivilian: false,
                suppressedProtesters: 1,
                location: protest.location,
              });
            } else {
              policeAction = dist < 2.2 ? (policeFirearmsDrawn ? 'aim_gun' : 'lathi_strike') : 'default';
            }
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
              policeAction = policeFirearmsDrawn ? 'aim_gun' : 'guard';
            }
          }
        } else {
          // Active defensive cordon: hold ring around VIP/player AND intercept surging attackers
          const postAngle = (rIdx / Math.max(1, this.riotPolice.length)) * Math.PI * 2;
          let postX = cordonCenter.x + Math.cos(postAngle) * policeRingR;
          let postZ = cordonCenter.z + Math.sin(postAngle) * policeRingR;
          if (!surroundCar && !playerNearProtest && !isMilitaryOrder) {
            const stepAside = order === 'dialogue' ? (r.cordonOffset.x >= 0 ? 3.2 : -3.2) : 0;
            postX = this.protestCenter.x + r.cordonOffset.x + stepAside;
            postZ = this.protestCenter.z + r.cordonOffset.z;
          }

          let threatProtester: (typeof this.protesters)[number] | null = null;
          let threatDistSq = 12.5;
          if (order !== 'dialogue' && visibleCrowdLimit > 0) {
            for (let pIdx = 0; pIdx < visibleCrowdLimit; pIdx++) {
              const cand = this.protesters[pIdx];
              if (!cand.rig.group.visible || cand.knockedDownTimer > 0) continue;
              const dxPost = cand.position.x - postX;
              const dzPost = cand.position.z - postZ;
              const dSq = dxPost * dxPost + dzPost * dzPost;
              if (dSq < threatDistSq) {
                threatDistSq = dSq;
                threatProtester = cand;
              }
            }
          }

          if (threatProtester && threatDistSq < 11.5) {
            // Step forward up to 1.25m from post to intercept and shove back the attacking protester
            const dxT = threatProtester.position.x - postX;
            const dzT = threatProtester.position.z - postZ;
            const dT = Math.sqrt(dxT * dxT + dzT * dzT) || 0.001;
            const stepForward = Math.min(1.25, Math.max(0, dT - 0.85));
            _targetPos.set(postX + (dxT / dT) * stepForward, 0, postZ + (dzT / dT) * stepForward);

            // Physically repel attacker outward from cordonCenter if they push too close
            const awayX = threatProtester.position.x - cordonCenter.x;
            const awayZ = threatProtester.position.z - cordonCenter.z;
            const awayLen = Math.sqrt(awayX * awayX + awayZ * awayZ) || 0.001;
            const pushBoundary = isMilitaryOrder ? sqHalf + 1.85 : policeRingR + 0.8;
            if (awayLen < pushBoundary + 0.5 && dT < 2.2) {
              const pushForce = protest.responseLevel === 'medium' ? 4.6 : 3.1;
              threatProtester.position.x += (awayX / awayLen) * pushForce * dt;
              threatProtester.position.z += (awayZ / awayLen) * pushForce * dt;
            }
          } else {
            _targetPos.set(postX, 0, postZ);
          }

          _deltaVec.subVectors(_targetPos, r.position);
          const dist = _deltaVec.length();
          if (dist > 0.24) {
            const spd = dist > 3 ? Math.min(12.5, dist * 3.2) : Math.min(5.8, dist * 3.8);
            _deltaVec.normalize();
            r.position.x += _deltaVec.x * spd * dt;
            r.position.z += _deltaVec.z * spd * dt;
            r.yaw = Math.atan2(_deltaVec.x, _deltaVec.z);
            r.speedNorm = spd / 4.8;
            policeAction = policeFirearmsDrawn ? 'aim_gun' : 'default';
          } else {
            if (threatProtester) {
              r.yaw = Math.atan2(
                threatProtester.position.x - r.position.x,
                threatProtester.position.z - r.position.z
              );
              if (policeFirearmsDrawn && threatDistSq < 7.5 && !riotShotFiredThisTick && this.policeFireCooldown <= 0) {
                policeAction = 'warning_shot';
                riotShotFiredThisTick = true;
                this.policeFireCooldown = 0.95;
                if (r.rig.muzzleFlash) r.rig.muzzleFlash.visible = true;
                this.spawnBulletTracer(r.position.x, 1.9, r.position.z, r.position.x + Math.sin(r.yaw) * 4, 5.2, r.position.z + Math.cos(r.yaw) * 4, '#FDE047');
                threatProtester.position.x += Math.sin(r.yaw) * 1.6;
                threatProtester.position.z += Math.cos(r.yaw) * 1.6;
                this.callbacks.onWeaponFired?.({
                  by: 'police',
                  hitCivilian: false,
                  suppressedProtesters: 1,
                  location: protest.location,
                });
              } else {
                policeAction = policeFirearmsDrawn
                  ? 'aim_gun'
                  : threatDistSq < 4.2 && (protest.responseLevel !== 'low' || pressure < 65)
                  ? 'lathi_strike'
                  : 'guard';
              }
            } else {
              r.yaw = Math.atan2(r.position.x - cordonCenter.x, r.position.z - cordonCenter.z);
              policeAction = policeFirearmsDrawn ? 'aim_gun' : 'guard';
            }
            r.speedNorm = 0;
          }
        }

        r.rig.group.position.copy(r.position);
        r.rig.group.rotation.y = r.yaw;
        animateHumanRig(r.rig, r.speedNorm, elapsed, r.phase, dt, policeAction);
      }
    }

    // 2. Update Military Protection Convoy Vehicles -> Doors Swing Open -> Soldiers Exit & Form Adjustable Protective Square!
    if (isMilitaryOrder) {
      const convoyT = smoothstep01(Math.min(1, this.militaryDeployTimer / 1.6));
      const milDoorsTarget = convoyT >= 0.92 ? 1.15 : 0;
      for (let mvIdx = 0; mvIdx < this.militaryVehicles.length; mvIdx++) {
        const mv = this.militaryVehicles[mvIdx];
        if (!mv.rig.group.visible) mv.rig.group.visible = true;
        if (convoyT < 0.99) {
          mv.position.lerpVectors(mv.startPos, mv.targetPos, convoyT);
          mv.rig.group.rotation.y = mv.yaw;
        } else if (this.protestChasingPlayer) {
          const sideSign = mvIdx % 2 === 0 ? -1 : 1;
          _targetPos.set(
            this.protestCenter.x + sideSign * (sqHalf + 3.2),
            0,
            this.protestCenter.z + (mvIdx === 0 ? -3.0 : 3.0)
          );
          _deltaVec.subVectors(_targetPos, mv.position);
          const mvDist = _deltaVec.length();
          if (mvDist > 6.5) {
            _deltaVec.normalize();
            const mvChaseSpd = Math.min(11.5, mvDist * 2.2);
            mv.position.x += _deltaVec.x * mvChaseSpd * dt;
            mv.position.z += _deltaVec.z * mvChaseSpd * dt;
            mv.rig.group.rotation.y = Math.atan2(_deltaVec.x, _deltaVec.z);
          }
        }
        mv.rig.group.position.copy(mv.position);
        const mvSpd = convoyT < 0.96 ? 8.5 * (1 - convoyT * 0.5) : 0;
        animateVehicleRig(mv.rig, mvSpd, 0, dt, elapsed, true);
        setVehicleDoorsOpen(mv.rig, milDoorsTarget, dt);
      }

      const soldiersEmerged = this.militaryDeployTimer >= 1.9;
      if (soldiersEmerged) {
        for (let sIdx = 0; sIdx < this.militarySoldiers.length; sIdx++) {
          const ms = this.militarySoldiers[sIdx];
          if (!ms.rig.group.visible) ms.rig.group.visible = true;
          setCharacterArmed(ms.rig, true);
          if (ms.rig.muzzleFlash) ms.rig.muzzleFlash.visible = false;

          // Distribute 12 soldiers cleanly along the 4 edges of the Protective Square!
          const side = Math.floor(sIdx / 3);
          const posAlong = ((sIdx % 3) - 1) * (sqHalf * 0.65);
          let sx = 0;
          let sz = 0;
          if (side === 0) {
            sx = posAlong;
            sz = sqHalf;
          } else if (side === 1) {
            sx = posAlong;
            sz = -sqHalf;
          } else if (side === 2) {
            sx = sqHalf;
            sz = posAlong;
          } else {
            sx = -sqHalf;
            sz = posAlong;
          }
          _targetPos.set(this.protestCenter.x + sx, 0, this.protestCenter.z + sz);
          _deltaVec.subVectors(_targetPos, ms.position);
          const dist = _deltaVec.length();
          let soldierMode: HumanActionMode = 'aim_gun';
          if (dist > 0.25) {
            const spd = Math.min(12.5, Math.max(2.8, dist * 2.6));
            _deltaVec.normalize();
            ms.position.x += _deltaVec.x * spd * dt;
            ms.position.z += _deltaVec.z * spd * dt;
            ms.yaw = Math.atan2(_deltaVec.x, _deltaVec.z);
            ms.speedNorm = Math.min(1.5, spd / 4.8);
            soldierMode = 'default';
          } else {
            ms.yaw = Math.atan2(sx, sz);
            ms.speedNorm = 0;
            if (!riotShotFiredThisTick && this.policeFireCooldown <= 0 && pressure < 75 && sIdx % 4 === Math.floor(elapsed) % 4) {
              soldierMode = 'warning_shot';
              riotShotFiredThisTick = true;
              this.policeFireCooldown = 1.15;
              if (ms.rig.muzzleFlash) ms.rig.muzzleFlash.visible = true;
              this.spawnBulletTracer(ms.position.x, 1.95, ms.position.z, ms.position.x + Math.sin(ms.yaw) * 4.5, 5.6, ms.position.z + Math.cos(ms.yaw) * 4.5, '#FACC15');
              this.callbacks.onWeaponFired?.({
                by: 'military',
                hitCivilian: false,
                suppressedProtesters: 1,
                location: protest.location,
              });
            } else {
              soldierMode = pressure < 65 ? 'aim_gun' : 'guard';
            }
          }
          ms.rig.group.position.copy(ms.position);
          ms.rig.group.rotation.y = ms.yaw;
          animateHumanRig(ms.rig, ms.speedNorm, elapsed, ms.phase, dt, soldierMode);
        }
      }
    }

    // 3. Update up to 100 Protesters (Keep crowd present outside Military Square; rush & attack from the start!)
    for (let i = 0; i < this.protesters.length; i++) {
      const p = this.protesters[i];
      if (i >= visibleCrowdLimit) {
        if (p.rig.group.visible) p.rig.group.visible = false;
        continue;
      }
      if (!p.rig.group.visible) {
        const spawnOff = surroundCar ? p.surroundOffset : p.homeOffset;
        p.position.copy(this.protestCenter).add(spawnOff);
        p.rig.group.visible = true;
      }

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
      } else if (isMilitaryOrder && !protest.againstPlayer) {
        // Military holds protesters firmly OUTSIDE the Protective Square — crowd stays visible & pushes against perimeter!
        const milMinR = sqHalf + 1.85;
        const isFrontSurger = (i + Math.floor(elapsed * 0.9)) % 4 === 0 || p.stubbornFighter;
        const ringBand = isFrontSurger
          ? milMinR + Math.abs(Math.sin(elapsed * 4.0 + p.phase)) * 0.55
          : milMinR + 1.25 + (i % 5) * 1.15;
        const swayX = Math.sin(elapsed * 2.5 + p.phase) * 0.45;
        const swayZ = Math.cos(elapsed * 2.8 + p.phase) * 0.45;
        _targetPos.set(
          this.protestCenter.x + p.surroundFleeDir.x * ringBand + swayX,
          0,
          this.protestCenter.z + p.surroundFleeDir.z * ringBand + swayZ
        );
        _deltaVec.subVectors(_targetPos, p.position);
        const moveDist = _deltaVec.length();
        if (moveDist > 0.32) {
          const moveSpd = Math.min(12.5, Math.max(2.4, moveDist * 2.6));
          _deltaVec.normalize();
          p.position.x += _deltaVec.x * moveSpd * dt;
          p.position.z += _deltaVec.z * moveSpd * dt;
          p.speedNorm = Math.min(1.6, moveSpd / 4.2);
          action = 'default';
        } else {
          p.speedNorm = 0;
          action = isFrontSurger ? 'protest_pushback' : 'protest_chant';
        }
        // Hard clamp outside Military Square boundary so crowd never passes inside or disappears
        const curDx = p.position.x - this.protestCenter.x;
        const curDz = p.position.z - this.protestCenter.z;
        const curDist = Math.sqrt(curDx * curDx + curDz * curDz) || 0.001;
        if (curDist < milMinR - 0.15) {
          p.position.x = this.protestCenter.x + (curDx / curDist) * milMinR;
          p.position.z = this.protestCenter.z + (curDz / curDist) * milMinR;
        }
        p.yaw = Math.atan2(this.protestCenter.x - p.position.x, this.protestCenter.z - p.position.z);
      } else if (order === 'dialogue' && !protest.againstPlayer) {
        // Protesters calm down, lower placards, and walk peacefully away
        action = 'default';
        p.position.x += activeFleeDir.x * 3.4 * dt;
        p.position.z += activeFleeDir.z * 3.4 * dt;
        p.yaw = Math.atan2(activeFleeDir.x, activeFleeDir.z);
        p.speedNorm = 0.85;
      } else {
        // From the start: Protesters actively surge & try to attack the player while Police intercept & control!
        const isAttacker =
          (i + Math.floor(elapsed * 0.7)) % 3 === 0 ||
          p.stubbornFighter ||
          protest.aggressionLevel >= 62;
        const policeBaseR = surroundCar || playerNearProtest ? 4.25 : 4.05;
        let minRing = isAttacker ? 1.9 : 3.3;
        if (protest.policeCalled) {
          if (pressure >= 60) {
            minRing = policeBaseR + (isAttacker ? 0.15 : 1.45);
          } else if (pressure >= 28) {
            minRing = (surroundCar || playerNearProtest ? 3.1 : 2.9) + (isAttacker ? 0 : 1.35);
          } else {
            minRing = isAttacker ? 1.85 : 3.0;
          }
        }
        const bandRadius = isAttacker
          ? minRing + Math.abs(Math.sin(elapsed * 3.8 + p.phase)) * 0.7
          : minRing + 1.15 + (i % 4) * 1.15;
        const swayX = Math.sin(elapsed * 2.6 + p.phase) * 0.35;
        const swayZ = Math.cos(elapsed * 2.9 + p.phase) * 0.35;
        _targetPos.set(
          attackAnchor.x + p.surroundFleeDir.x * bandRadius + swayX,
          0,
          attackAnchor.z + p.surroundFleeDir.z * bandRadius + swayZ
        );
        _deltaVec.subVectors(_targetPos, p.position);
        const distToTarget = _deltaVec.length();
        if (distToTarget > 0.35) {
          const chargeSpd = isAttacker
            ? Math.min(12.5, Math.max(3.2, distToTarget * 2.8))
            : Math.min(11.0, Math.max(3.0, distToTarget * 2.4));
          _deltaVec.normalize();
          p.position.x += _deltaVec.x * chargeSpd * dt;
          p.position.z += _deltaVec.z * chargeSpd * dt;
          p.speedNorm = Math.min(1.6, chargeSpd / 4.2);
          action = 'default';
        } else {
          p.speedNorm = 0;
          action = isAttacker
            ? pressure < 45
              ? 'player_fight'
              : 'protest_pushback'
            : 'protest_chant';
        }
        p.yaw = Math.atan2(attackAnchor.x - p.position.x, attackAnchor.z - p.position.z);
      }

      p.rig.group.position.copy(p.position);
      p.rig.group.rotation.y = p.yaw;
      animateHumanRig(p.rig, p.speedNorm, elapsed, p.phase, dt, action);
    }

    // 4. Steel Barricades + Medium Response Varun Water Cannon Truck Crowd Control
    const showBarricades = Boolean(protest.policeCalled && order !== 'dialogue' && order !== 'lathi_charge');
    if (showBarricades) {
      const barRadius = isMilitaryOrder ? sqHalf + 0.9 : surroundCar || playerNearProtest ? 4.4 : 4.25;
      const rattleAmt = pressure < 40 ? Math.sin(elapsed * 16) * 0.09 : 0;
      this.policeBarricades.forEach((b, idx) => {
        const ang = (idx / this.policeBarricades.length) * Math.PI * 2 + 0.2;
        const bx = attackAnchor.x + Math.cos(ang) * barRadius;
        const bz = attackAnchor.z + Math.sin(ang) * barRadius;
        b.position.set(bx, 0, bz);
        b.yaw = Math.atan2(Math.cos(ang), Math.sin(ang));
        b.group.position.copy(b.position);
        b.group.rotation.set(rattleAmt * (idx % 2 === 0 ? 1 : -1), b.yaw, 0);
        b.group.visible = true;
      });
    } else {
      for (const b of this.policeBarricades) b.group.visible = false;
    }

    if (protest.policeCalled && protest.responseLevel === 'medium' && !protest.againstPlayer) {
      this.waterCannonProgress = Math.min(1, this.waterCannonProgress + dt / 1.8);
      const t = smoothstep01(this.waterCannonProgress);
      if (this.waterCannonProgress < 0.99) {
        this.waterCannonPos.lerpVectors(this.waterCannonStart, this.waterCannonTarget, t);
      } else if (this.protestChasingPlayer) {
        const flankSign = surroundCar ? 1 : -1;
        _targetPos.set(this.protestCenter.x + flankSign * 9.5, 0, this.protestCenter.z + 2.2);
        _deltaVec.subVectors(_targetPos, this.waterCannonPos);
        const wcDist = _deltaVec.length();
        if (wcDist > 4.5) {
          _deltaVec.normalize();
          const wcSpd = Math.min(11.5, wcDist * 2.2);
          this.waterCannonPos.x += _deltaVec.x * wcSpd * dt;
          this.waterCannonPos.z += _deltaVec.z * wcSpd * dt;
        }
      }
      this.waterCannonYaw = Math.atan2(
        this.protestCenter.x - this.waterCannonPos.x,
        this.protestCenter.z - this.waterCannonPos.z
      );
      this.waterCannonRig.group.visible = true;
      this.waterCannonRig.group.position.copy(this.waterCannonPos);
      this.waterCannonRig.group.rotation.y = this.waterCannonYaw;
      const vanSpd = this.waterCannonProgress < 0.96 ? 8.0 * (1 - t * 0.4) : 0;
      animateVehicleRig(this.waterCannonRig, vanSpd, 0, dt, elapsed, true);

      // Sweeping roof turret & high-pressure water spray pushing protesters smoothly back
      if (this.waterCannonRig.turretGroup) {
        const sweep = Math.sin(elapsed * 2.4) * 0.42;
        this.waterCannonRig.turretGroup.rotation.y = sweep;
      }
      const spraying = this.waterCannonProgress >= 0.88;
      if (this.waterCannonRig.waterJetGroup) {
        this.waterCannonRig.waterJetGroup.visible = spraying;
        if (spraying) {
          const pulse = 0.88 + Math.sin(elapsed * 18) * 0.14;
          this.waterCannonRig.waterJetGroup.scale.set(pulse, pulse, 0.92 + Math.cos(elapsed * 14) * 0.12);
        }
      }
      if (spraying) {
        for (let pIdx = 0; pIdx < visibleCrowdLimit; pIdx++) {
          const pr = this.protesters[pIdx];
          if (!pr.rig.group.visible || pr.knockedDownTimer > 0) continue;
          const dxC = pr.position.x - attackAnchor.x;
          const dzC = pr.position.z - attackAnchor.z;
          const dC = Math.hypot(dxC, dzC) || 0.001;
          if (dC < 7.2) {
            pr.position.x += (dxC / dC) * 4.2 * dt;
            pr.position.z += (dzC / dC) * 4.2 * dt;
          }
        }
      }
    } else if (this.waterCannonRig) {
      this.waterCannonRig.group.visible = false;
      if (this.waterCannonRig.waterJetGroup) this.waterCannonRig.waterJetGroup.visible = false;
    }

    // Trigger Ambulance automatically after heavy clash / lathi charge if not yet dispatched
    if (order === 'lathi_charge' && this.protestOrderTimer >= 2.1 && this.ambulanceState === 'idle') {
      this.dispatchAmbulanceRescue(this.protestCenter);
    }

    // Anti-player criminal protest escalates into Forced Resignation after public confrontation
    if (protest.againstPlayer && !this.criminalEscalatedNotified && this.criminalProtestTimer >= 5.2) {
      this.criminalEscalatedNotified = true;
      this.callbacks.onCriminalProtestEscalated?.();
      return;
    }

    // Animate dissatisfied MLA group inside Living Bungalow when meeting is open
    for (const m of this.dissatisfiedMlas3D) {
      if (m.rig.group.visible) {
        animateHumanRig(m.rig, 0, elapsed, m.phase, dt, false);
      }
    }

    // Complete dispersal cleanly and hide crowd meshes immediately
    if (
      !protest.againstPlayer &&
      !this.protestDispersedNotified &&
      ((order === 'lathi_charge' && this.protestOrderTimer >= 5.0) ||
        (order === 'dialogue' && this.protestOrderTimer >= 3.4))
    ) {
      this.protestDispersedNotified = true;
      for (const p of this.protesters) p.rig.group.visible = false;
      for (const r of this.riotPolice) r.rig.group.visible = false;
      for (const mv of this.militaryVehicles) mv.rig.group.visible = false;
      for (const ms of this.militarySoldiers) ms.rig.group.visible = false;
      for (const j of this.journalists) j.rig.group.visible = false;
      for (const b of this.policeBarricades) b.group.visible = false;
      if (this.waterCannonRig) {
        this.waterCannonRig.group.visible = false;
        if (this.waterCannonRig.waterJetGroup) this.waterCannonRig.waterJetGroup.visible = false;
      }
      if (this.perimeterSquareGroup) this.perimeterSquareGroup.visible = false;
      this.callbacks.onProtestDispersed?.();
    }
  }

  private updateAmbulanceRescue(dt: number, elapsed: number): void {
    if (this.ambulanceState === 'idle') return;
    this.ambulanceTimer += dt;

    if (this.ambulanceState === 'driving_in') {
      const t = smoothstep01(Math.min(1, this.ambulanceTimer / 2.2));
      this.ambulancePos.lerpVectors(this.ambulanceStart, this.ambulanceTarget, t);
      this.ambulanceRig.group.position.copy(this.ambulancePos);
      this.ambulanceRig.group.rotation.y = this.ambulanceYaw;
      animateVehicleRig(this.ambulanceRig, t < 0.96 ? 10.5 : 0, 0, dt, elapsed, true);
      setSpecialRearDoorsOpen(this.ambulanceRig, 0, dt);
      animateHumanRig(this.ambulanceCasualtyRig, 0, elapsed, 0.2, dt, 'knocked_down');

      if (this.ambulanceTimer >= 2.25) {
        this.ambulanceState = 'opening_doors';
        this.ambulanceTimer = 0;
      }
      return;
    }

    if (this.ambulanceState === 'opening_doors') {
      animateVehicleRig(this.ambulanceRig, 0, 0, dt, elapsed, true);
      setSpecialRearDoorsOpen(this.ambulanceRig, 1.55, dt);
      animateHumanRig(this.ambulanceCasualtyRig, 0, elapsed, 0.2, dt, 'knocked_down');
      if (this.ambulanceTimer >= 0.75) {
        const rearX = this.ambulancePos.x - Math.sin(this.ambulanceYaw) * 3.1;
        const rearZ = this.ambulancePos.z - Math.cos(this.ambulanceYaw) * 3.1;
        this.paramedics.forEach((pm, idx) => {
          pm.position.set(rearX + (idx === 0 ? -0.6 : 0.6), 0, rearZ);
          pm.yaw = Math.atan2(this.casualtyPos.x - pm.position.x, this.casualtyPos.z - pm.position.z);
          pm.rig.group.position.copy(pm.position);
          pm.rig.group.rotation.y = pm.yaw;
          pm.rig.group.visible = true;
        });
        this.stretcherGroup.position.set(rearX, 0, rearZ);
        this.stretcherGroup.rotation.y = this.paramedics[0].yaw;
        this.stretcherGroup.visible = true;
        this.ambulanceState = 'walking_to_patient';
        this.ambulanceTimer = 0;
      }
      return;
    }

    if (this.ambulanceState === 'walking_to_patient') {
      animateVehicleRig(this.ambulanceRig, 0, 0, dt, elapsed, true);
      setSpecialRearDoorsOpen(this.ambulanceRig, 1.55, dt);
      animateHumanRig(this.ambulanceCasualtyRig, 0, elapsed, 0.2, dt, 'knocked_down');
      let arrived = true;
      this.paramedics.forEach((pm, idx) => {
        const side = idx === 0 ? -0.65 : 0.65;
        const tx = this.casualtyPos.x + side;
        const tz = this.casualtyPos.z + (idx === 0 ? 0.55 : -0.55);
        _deltaVec.set(tx - pm.position.x, 0, tz - pm.position.z);
        const dist = _deltaVec.length();
        if (dist > 0.25) {
          arrived = false;
          _deltaVec.normalize();
          pm.position.x += _deltaVec.x * 3.6 * dt;
          pm.position.z += _deltaVec.z * 3.6 * dt;
          pm.yaw = Math.atan2(_deltaVec.x, _deltaVec.z);
          animateHumanRig(pm.rig, 0.9, elapsed, pm.phase, dt, 'default');
        } else {
          pm.yaw = Math.atan2(this.casualtyPos.x - pm.position.x, this.casualtyPos.z - pm.position.z);
          animateHumanRig(pm.rig, 0, elapsed, pm.phase, dt, 'treat_patient');
        }
        pm.rig.group.position.copy(pm.position);
        pm.rig.group.rotation.y = pm.yaw;
      });
      this.stretcherGroup.position.lerp(this.casualtyPos, Math.min(1, dt * 3.2));
      this.stretcherGroup.rotation.y = this.paramedics[0].yaw;

      if (arrived || this.ambulanceTimer >= 2.4) {
        this.ambulanceState = 'treating_loading';
        this.ambulanceTimer = 0;
      }
      return;
    }

    if (this.ambulanceState === 'treating_loading') {
      animateVehicleRig(this.ambulanceRig, 0, 0, dt, elapsed, true);
      setSpecialRearDoorsOpen(this.ambulanceRig, 1.55, dt);
      this.paramedics.forEach((pm) => {
        animateHumanRig(pm.rig, 0, elapsed, pm.phase, dt, 'treat_patient');
      });
      if (this.ambulanceTimer >= 1.1) {
        this.ambulanceCasualtyRig.group.visible = false;
        this.stretcherPatientRig.group.visible = true;
      }
      if (this.ambulanceTimer >= 1.7) {
        this.ambulanceState = 'returning_to_van';
        this.ambulanceTimer = 0;
      }
      return;
    }

    if (this.ambulanceState === 'returning_to_van') {
      animateVehicleRig(this.ambulanceRig, 0, 0, dt, elapsed, true);
      setSpecialRearDoorsOpen(this.ambulanceRig, 1.55, dt);
      const rearX = this.ambulancePos.x - Math.sin(this.ambulanceYaw) * 2.9;
      const rearZ = this.ambulancePos.z - Math.cos(this.ambulanceYaw) * 2.9;
      let boarded = true;
      this.paramedics.forEach((pm, idx) => {
        const tx = rearX + (idx === 0 ? -0.45 : 0.45);
        const tz = rearZ;
        _deltaVec.set(tx - pm.position.x, 0, tz - pm.position.z);
        const dist = _deltaVec.length();
        if (dist > 0.3) {
          boarded = false;
          _deltaVec.normalize();
          pm.position.x += _deltaVec.x * 3.2 * dt;
          pm.position.z += _deltaVec.z * 3.2 * dt;
          pm.yaw = Math.atan2(_deltaVec.x, _deltaVec.z);
          animateHumanRig(pm.rig, 0.85, elapsed, pm.phase, dt, 'default');
        } else {
          animateHumanRig(pm.rig, 0, elapsed, pm.phase, dt, 'guard');
        }
        pm.rig.group.position.copy(pm.position);
        pm.rig.group.rotation.y = pm.yaw;
      });
      this.stretcherGroup.position.lerp(_targetPos.set(rearX, 0, rearZ), Math.min(1, dt * 3.2));

      if (boarded || this.ambulanceTimer >= 2.2) {
        this.paramedics.forEach((pm) => (pm.rig.group.visible = false));
        this.stretcherPatientRig.group.visible = false;
        this.stretcherGroup.visible = false;
        this.ambulanceState = 'departing';
        this.ambulanceTimer = 0;
      }
      return;
    }

    if (this.ambulanceState === 'departing') {
      setSpecialRearDoorsOpen(this.ambulanceRig, 0, dt);
      const driveT = smoothstep01(Math.max(0, (this.ambulanceTimer - 0.55) / 2.2));
      this.ambulancePos.lerpVectors(this.ambulanceTarget, this.ambulanceExitTarget, driveT);
      const exitYaw = Math.atan2(
        this.ambulanceExitTarget.x - this.ambulanceTarget.x,
        this.ambulanceExitTarget.z - this.ambulanceTarget.z
      );
      this.ambulanceRig.group.position.copy(this.ambulancePos);
      this.ambulanceRig.group.rotation.y = exitYaw;
      animateVehicleRig(this.ambulanceRig, this.ambulanceTimer > 0.55 ? 11.0 : 0, 0, dt, elapsed, true);
      if (this.ambulanceTimer >= 2.8) {
        this.ambulanceRig.group.visible = false;
        this.ambulanceState = 'idle';
      }
    }
  }

  private emitArrestStage(stageLabel: string): void {
    if (stageLabel === this.lastArrestStageSent) return;
    this.lastArrestStageSent = stageLabel;
    this.callbacks.onArrestSequenceStateChange?.({
      active: true,
      politicianName: this.arrestSuspectName,
      houseRole: this.arrestHouseRole,
      amountCr: this.arrestAmountCr,
      stageLabel,
    });
  }

  private updateCorruptionArrestSequence(dt: number, elapsed: number): void {
    if (this.arrestState === 'idle') return;
    this.arrestTimer += dt;

    if (this.arrestState === 'van_arriving') {
      this.emitArrestStage('ACB Police SUV arriving outside Constituency Office...');
      const t = smoothstep01(Math.min(1, this.arrestTimer / 1.9));
      this.arrestVanPos.lerpVectors(this.arrestVanStart, this.arrestVanPark, t);
      this.arrestPoliceVan.group.position.copy(this.arrestVanPos);
      this.arrestPoliceVan.group.rotation.y = this.arrestVanYaw;
      animateVehicleRig(this.arrestPoliceVan, t < 0.96 ? 11.0 : 0, 0, dt, elapsed, true);
      setVehicleDoorsOpen(this.arrestPoliceVan, t >= 0.9 ? 1.15 : 0, dt);
      animateHumanRig(this.arrestAccusedRig, 0, elapsed, 0.3, dt, 'protest_pushback');

      if (this.arrestTimer >= 2.1) {
        // 3 officers step out of SUV doors
        this.arrestOfficers.forEach((ao, idx) => {
          ao.pos.set(
            this.arrestVanPos.x + (idx === 0 ? 1.2 : 0.4),
            0,
            this.arrestVanPos.z + (idx - 1) * 1.15
          );
          ao.yaw = Math.PI * 0.5;
          ao.rig.group.position.copy(ao.pos);
          ao.rig.group.rotation.y = ao.yaw;
          ao.rig.group.visible = true;
        });
        this.arrestWarrantMesh.visible = true;
        this.arrestState = 'officers_approaching';
        this.arrestTimer = 0;
      }
      return;
    }

    if (this.arrestState === 'officers_approaching') {
      this.emitArrestStage(`DCP & Officers approaching ${this.arrestHouseRole} ${this.arrestSuspectName}...`);
      animateVehicleRig(this.arrestPoliceVan, 0, 0, dt, elapsed, true);
      setVehicleDoorsOpen(this.arrestPoliceVan, 1.15, dt);
      animateHumanRig(this.arrestAccusedRig, 0, elapsed, 0.3, dt, 'hit_recoil');

      const targets = [
        new THREE.Vector3(this.arrestAccusedPos.x - 1.35, 0, this.arrestAccusedPos.z),
        new THREE.Vector3(this.arrestAccusedPos.x - 0.3, 0, this.arrestAccusedPos.z - 0.85),
        new THREE.Vector3(this.arrestAccusedPos.x - 0.3, 0, this.arrestAccusedPos.z + 0.85),
      ];
      let allClose = true;
      this.arrestOfficers.forEach((ao, idx) => {
        const tgt = targets[idx];
        _deltaVec.subVectors(tgt, ao.pos);
        const dist = _deltaVec.length();
        if (dist > 0.18) {
          allClose = false;
          _deltaVec.normalize();
          ao.pos.x += _deltaVec.x * 3.8 * dt;
          ao.pos.z += _deltaVec.z * 3.8 * dt;
          ao.yaw = Math.atan2(_deltaVec.x, _deltaVec.z);
          animateHumanRig(ao.rig, 0.95, elapsed, ao.phase, dt, 'default');
        } else {
          ao.yaw = Math.atan2(this.arrestAccusedPos.x - ao.pos.x, this.arrestAccusedPos.z - ao.pos.z);
          animateHumanRig(ao.rig, 0, elapsed, ao.phase, dt, 'guard');
        }
        ao.rig.group.position.copy(ao.pos);
        ao.rig.group.rotation.y = ao.yaw;
      });

      if (allClose || this.arrestTimer >= 2.2) {
        this.arrestState = 'cuffing_warrant';
        this.arrestTimer = 0;
      }
      return;
    }

    if (this.arrestState === 'cuffing_warrant') {
      this.emitArrestStage(`Court Warrant served — Handcuffing ${this.arrestSuspectName}!`);
      animateVehicleRig(this.arrestPoliceVan, 0, 0, dt, elapsed, true);
      setVehicleDoorsOpen(this.arrestPoliceVan, 1.15, dt);
      if (this.arrestTimer >= 0.7 && this.arrestAccusedRig.handcuffGroup) {
        this.arrestAccusedRig.handcuffGroup.visible = true;
      }
      animateHumanRig(
        this.arrestAccusedRig,
        0,
        elapsed,
        0.3,
        dt,
        this.arrestTimer >= 0.7 ? 'handcuffed' : 'hit_recoil'
      );
      this.arrestOfficers.forEach((ao, idx) => {
        animateHumanRig(ao.rig, 0, elapsed, ao.phase, dt, idx === 0 ? 'guard' : 'lathi_strike');
      });

      if (this.arrestTimer >= 1.9) {
        this.arrestWarrantMesh.visible = false;
        this.arrestState = 'escorting_to_van';
        this.arrestTimer = 0;
      }
      return;
    }

    if (this.arrestState === 'escorting_to_van') {
      this.emitArrestStage(`Escorting handcuffed ${this.arrestSuspectName} to Police SUV...`);
      animateVehicleRig(this.arrestPoliceVan, 0, 0, dt, elapsed, true);
      setVehicleDoorsOpen(this.arrestPoliceVan, 1.15, dt);

      const boardSpot = new THREE.Vector3(this.arrestVanPos.x + 0.8, 0, this.arrestVanPos.z - 1.45);
      _deltaVec.subVectors(boardSpot, this.arrestAccusedPos);
      const dist = _deltaVec.length();
      if (dist > 0.25) {
        _deltaVec.normalize();
        this.arrestAccusedPos.x += _deltaVec.x * 2.35 * dt;
        this.arrestAccusedPos.z += _deltaVec.z * 2.35 * dt;
        this.arrestAccusedYaw = Math.atan2(_deltaVec.x, _deltaVec.z);
        animateHumanRig(this.arrestAccusedRig, 0.75, elapsed, 0.3, dt, 'handcuffed');
      } else {
        animateHumanRig(this.arrestAccusedRig, 0, elapsed, 0.3, dt, 'handcuffed');
      }
      this.arrestAccusedRig.group.position.copy(this.arrestAccusedPos);
      this.arrestAccusedRig.group.rotation.y = this.arrestAccusedYaw;

      const escortOffsets = [
        new THREE.Vector3(-0.9, 0, 0),
        new THREE.Vector3(0.2, 0, -0.82),
        new THREE.Vector3(0.2, 0, 0.82),
      ];
      this.arrestOfficers.forEach((ao, idx) => {
        const tgt = _targetPos.copy(this.arrestAccusedPos).add(escortOffsets[idx]);
        ao.pos.lerp(tgt, Math.min(1, dt * 6));
        ao.yaw = this.arrestAccusedYaw;
        ao.rig.group.position.copy(ao.pos);
        ao.rig.group.rotation.y = ao.yaw;
        animateHumanRig(ao.rig, dist > 0.25 ? 0.75 : 0, elapsed, ao.phase, dt, 'default');
      });

      if (dist <= 0.3 || this.arrestTimer >= 3.2) {
        this.arrestAccusedRig.group.visible = false;
        this.arrestOfficers.forEach((ao) => (ao.rig.group.visible = false));
        this.arrestState = 'boarding_and_departing';
        this.arrestTimer = 0;
      }
      return;
    }

    if (this.arrestState === 'boarding_and_departing') {
      this.emitArrestStage(`${this.arrestSuspectName} placed in custody — Convoy departing to ACB HQ!`);
      setVehicleDoorsOpen(this.arrestPoliceVan, 0, dt);
      const driveT = smoothstep01(Math.max(0, (this.arrestTimer - 0.65) / 2.2));
      this.arrestVanPos.lerpVectors(this.arrestVanPark, this.arrestVanExit, driveT);
      const exitYaw = Math.atan2(
        this.arrestVanExit.x - this.arrestVanPark.x,
        this.arrestVanExit.z - this.arrestVanPark.z
      );
      this.arrestPoliceVan.group.position.copy(this.arrestVanPos);
      this.arrestPoliceVan.group.rotation.y = this.arrestTimer > 0.65 ? exitYaw : this.arrestVanYaw;
      animateVehicleRig(this.arrestPoliceVan, this.arrestTimer > 0.65 ? 11.5 : 0, 0, dt, elapsed, true);

      if (this.arrestTimer >= 2.95) {
        this.skipArrestCutscene();
      }
    }
  }

  private updateMumbaiTrafficAndSeaAir(dt: number, elapsed: number): void {
    // 1. Update 18 Ambient Moving Street Traffic Vehicles with Forward Corridor Braking + Solid 2-Circle Separation
    const polExt = getVehicleExtent('police');
    const vipExt = getVehicleExtent(this.vipVehicleType);
    const protestActive = Boolean(this.activeProtest?.active);

    for (let i = 0; i < this.trafficVehicles.length; i++) {
      const tr = this.trafficVehicles[i];
      const wp = tr.waypoints[tr.waypointIdx];
      _deltaVec.subVectors(wp, tr.position);
      const dist = _deltaVec.length();

      if (dist < 1.2) {
        tr.waypointIdx = (tr.waypointIdx + 1) % tr.waypoints.length;
      }

      const fwdX = Math.sin(tr.yaw);
      const fwdZ = Math.cos(tr.yaw);
      let desiredSpeed = tr.cruiseSpeed;

      // Forward corridor check against VIP SUV, player on foot, protest, parked patrols, convoy, and all traffic
      const dVipX = this.vipPos.x - tr.position.x;
      const dVipZ = this.vipPos.z - tr.position.z;
      const aheadVip = dVipX * fwdX + dVipZ * fwdZ;
      const latVip = Math.abs(dVipX * fwdZ - dVipZ * fwdX);
      if (dVipX * dVipX + dVipZ * dVipZ < 30 || (aheadVip > 0 && aheadVip < 7.2 && latVip < 2.2)) {
        desiredSpeed = 0;
      } else if (aheadVip > 0 && aheadVip < 11.5 && latVip < 2.5) {
        desiredSpeed = Math.min(desiredSpeed, tr.cruiseSpeed * 0.35);
      }

      if (tr.position.distanceToSquared(this.playerPos) < 20) {
        desiredSpeed = 0;
      }
      if (protestActive && tr.position.distanceToSquared(this.protestCenter) < 81) {
        desiredSpeed = 0;
      }

      for (let j = 0; j < this.trafficVehicles.length; j++) {
        if (i === j) continue;
        const other = this.trafficVehicles[j];
        const odx = other.position.x - tr.position.x;
        const odz = other.position.z - tr.position.z;
        const ahead = odx * fwdX + odz * fwdZ;
        if (ahead > 0.2 && ahead < 7.8) {
          const lat = Math.abs(odx * fwdZ - odz * fwdX);
          if (lat < 2.05) {
            desiredSpeed = ahead < 4.4 ? 0 : Math.min(desiredSpeed, Math.max(0, other.currentSpeed * 0.8));
          }
        }
      }

      for (const patrol of this.parkedPatrolCars) {
        const pdx = patrol.group.position.x - tr.position.x;
        const pdz = patrol.group.position.z - tr.position.z;
        const ahead = pdx * fwdX + pdz * fwdZ;
        if (ahead > 0 && ahead < 6.4 && Math.abs(pdx * fwdZ - pdz * fwdX) < 2.05) {
          desiredSpeed = 0;
        }
      }

      if (this.convoyActive) {
        for (const car of this.convoyCars) {
          const cdx = car.position.x - tr.position.x;
          const cdz = car.position.z - tr.position.z;
          const ahead = cdx * fwdX + cdz * fwdZ;
          if (ahead > 0 && ahead < 6.6 && Math.abs(cdx * fwdZ - cdz * fwdX) < 2.15) {
            desiredSpeed = 0;
          }
        }
      }

      tr.currentSpeed = THREE.MathUtils.damp(tr.currentSpeed, desiredSpeed, desiredSpeed === 0 ? 9.5 : 5.5, dt);

      if (dist > 0.1 && tr.currentSpeed > 0.05) {
        _deltaVec.normalize();
        tr.position.x += _deltaVec.x * tr.currentSpeed * dt;
        tr.position.z += _deltaVec.z * tr.currentSpeed * dt;

        const targetYaw = Math.atan2(_deltaVec.x, _deltaVec.z);
        let diff = targetYaw - tr.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        tr.yaw += diff * Math.min(1, dt * 6.5);
        tr.steer = THREE.MathUtils.clamp(diff * 1.2, -0.35, 0.35);
      } else {
        tr.steer = THREE.MathUtils.damp(tr.steer, 0, 8, dt);
      }
    }

    // Hard 2-circle separation pass across traffic vehicles, parked patrols, convoy, and VIP car (never overlap!)
    for (let i = 0; i < this.trafficVehicles.length; i++) {
      const trA = this.trafficVehicles[i];
      const extA = getVehicleExtent(trA.kind);

      for (let j = i + 1; j < this.trafficVehicles.length; j++) {
        const trB = this.trafficVehicles[j];
        const extB = getVehicleExtent(trB.kind);
        if (resolveVehicleCapsulePair(trA.position.x, trA.position.z, trA.yaw, extA, trB.position.x, trB.position.z, trB.yaw, extB, 0.5, 0.5)) {
          trA.position.x = _tmpSepOut.ax;
          trA.position.z = _tmpSepOut.az;
          trB.position.x = _tmpSepOut.bx;
          trB.position.z = _tmpSepOut.bz;
          trA.currentSpeed *= 0.45;
          trB.currentSpeed *= 0.45;
        }
      }

      if (resolveVehicleCapsulePair(trA.position.x, trA.position.z, trA.yaw, extA, this.vipPos.x, this.vipPos.z, this.vipYaw, vipExt, 1.0, 0.0)) {
        trA.position.x = _tmpSepOut.ax;
        trA.position.z = _tmpSepOut.az;
        trA.currentSpeed = 0;
      }

      for (const patrol of this.parkedPatrolCars) {
        if (
          resolveVehicleCapsulePair(
            trA.position.x,
            trA.position.z,
            trA.yaw,
            extA,
            patrol.group.position.x,
            patrol.group.position.z,
            patrol.group.rotation.y,
            polExt,
            1.0,
            0.0
          )
        ) {
          trA.position.x = _tmpSepOut.ax;
          trA.position.z = _tmpSepOut.az;
          trA.currentSpeed = 0;
        }
      }

      if (this.convoyActive) {
        for (const car of this.convoyCars) {
          if (resolveVehicleCapsulePair(trA.position.x, trA.position.z, trA.yaw, extA, car.position.x, car.position.z, car.yaw, polExt, 0.85, 0.15)) {
            trA.position.x = _tmpSepOut.ax;
            trA.position.z = _tmpSepOut.az;
            car.position.x = _tmpSepOut.bx;
            car.position.z = _tmpSepOut.bz;
            car.rig.group.position.copy(car.position);
            trA.currentSpeed = 0;
          }
        }
      }

      const safeBuildings = this.resolveCollisions(trA.position.x, trA.position.z, extA.rad);
      trA.position.x = safeBuildings.x;
      trA.position.z = safeBuildings.z;
      trA.rig.group.position.copy(trA.position);
      trA.rig.group.rotation.y = trA.yaw;
      animateVehicleRig(trA.rig, trA.currentSpeed, trA.steer, dt, elapsed, trA.kind === 'press_van');
    }

    // 2. Arabian Sea Harbor Ferry & Coast Guard Cutter
    for (const v of this.seaVessels) {
      v.z += v.dir * v.speed * dt;
      if (v.z >= v.zMax) {
        v.z = v.zMax;
        v.dir = -1;
      } else if (v.z <= v.zMin) {
        v.z = v.zMin;
        v.dir = 1;
      }
      v.rig.group.position.set(v.x, -0.1 + Math.sin(elapsed * 1.4 + v.phase) * 0.12, v.z);
      v.rig.group.rotation.y = v.dir > 0 ? 0 : Math.PI;
      v.rig.bodyPivot.rotation.z = Math.sin(elapsed * 1.2 + v.phase) * 0.03;
      v.rig.bodyPivot.rotation.x = Math.cos(elapsed * 1.5 + v.phase) * 0.02;
      if (v.rig.radarPivot) {
        v.rig.radarPivot.rotation.y += dt * 3.8;
      }
    }

    // 3. State VIP Helicopter Orbit & Spinning Rotors
    if (this.vipHelicopter) {
      const orbitAngle = elapsed * 0.14;
      const cx = 18;
      const cz = 4;
      const rx = 56;
      const rz = 74;
      const nextX = cx + Math.cos(orbitAngle) * rx;
      const nextZ = cz + Math.sin(orbitAngle) * rz;
      const dx = nextX - this.heliPos.x;
      const dz = nextZ - this.heliPos.z;
      if (dx * dx + dz * dz > 0.0001) {
        this.heliYaw = Math.atan2(dx, dz);
      }
      this.heliPos.set(nextX, 24 + Math.sin(elapsed * 0.9) * 1.2, nextZ);
      this.vipHelicopter.group.position.copy(this.heliPos);
      this.vipHelicopter.group.rotation.y = this.heliYaw;
      this.vipHelicopter.group.rotation.z = -0.09;
      this.vipHelicopter.mainRotor.rotation.y += dt * 24;
      this.vipHelicopter.tailRotor.rotation.x += dt * 32;
      this.vipHelicopter.strobeMat.emissiveIntensity = Math.sin(elapsed * 8) > 0 ? 2.4 : 0.3;
    }
  }

  private updateRoadshowMilestones(elapsed: number): void {
    if (!this.roadshowActive || !this.inVehicle || this.vehiclePhase !== 'driving') return;
    if (Math.abs(this.vipSpeed) < 1.2) return;
    for (const z of this.cityZones) {
      if (z.position.distanceTo(this.vipPos) <= 13.5) {
        const lastTime = this.roadshowVisited.get(z.id) ?? -999;
        if (elapsed - lastTime > 36) {
          this.roadshowVisited.set(z.id, elapsed);
          this.callbacks.onRoadshowMilestone?.(z.label);
          break;
        }
      }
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
        const safeCars = this.resolveHumanAroundVehicles(safe.x, safe.z, 0.48, !isDrivingFast);
        ped.position.set(safeCars.x, 0, safeCars.z);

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
        if (this.postProcessing && this.postProcessing.enabled) {
          this.postProcessing.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }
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

    this.postProcessing?.dispose();
    this.skySystem?.dispose();
    this.atmosphereVfx?.dispose();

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
