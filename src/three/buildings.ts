import * as THREE from 'three';
import { InfrastructureProjectId, InfrastructureProjectStatus } from '../types/game';
import {
  createAsphaltPbrMaps,
  createFacadePbrMaps,
  createGrassPbrMaps,
  createLandmarkSignTexture,
  createMaharashtraWallMapTexture,
  createMarbleTileTexture,
  createPartyBannerTexture,
  createPavementPbrMaps,
  createPersianRugTexture,
  createStonePbrMaps,
  createWarRoomScreenTexture,
  createWoodParquetTexture,
  PbrMapSet,
} from './textures';

import { InteractiveTargetInfo } from '../types/game';

export interface SeaShaderUniforms {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyTop: { value: THREE.Color };
  uSkyHorizon: { value: THREE.Color };
  uDeepColor: { value: THREE.Color };
  uShallowColor: { value: THREE.Color };
  uFogColor: { value: THREE.Color };
  uFogDensity: { value: number };
}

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
  actionType: InteractiveTargetInfo['actionType'];
  roomName?: string;
}

export interface InfraNodePair {
  construction: THREE.Group;
  completed: THREE.Group;
  status: InfrastructureProjectStatus;
}

export interface CityBuildResult {
  cityGroup: THREE.Group;
  colliders: BuildingCollider[];
  zones: InteractiveZonePoint[];
  clickableMeshes: THREE.Object3D[];
  partyBannerMat: THREE.MeshStandardMaterial;
  partyTrimMat: THREE.MeshStandardMaterial;
  seaMaterial: THREE.ShaderMaterial;
  seaUniforms: SeaShaderUniforms;
  infraNodes?: never;
  infrastructureNodes: Record<InfrastructureProjectId, InfraNodePair>;
  metroTrainGroup: THREE.Group;
  setCompoundSecurityVisuals: (residenceGatesClosed: boolean, hqGatesClosed: boolean, cctvActive: boolean) => void;
  setNightLightingFactor: (nightFactor: number) => void;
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
  const facadeEmissiveMats: THREE.MeshStandardMaterial[] = [];

  const attachUv2 = (geo: THREE.BufferGeometry) => {
    const uv = geo.attributes.uv;
    if (uv && !geo.attributes.uv1) {
      geo.setAttribute('uv1', uv);
    }
    if (uv && !geo.attributes.uv2) {
      geo.setAttribute('uv2', uv);
    }
    return geo;
  };

  const makeFacadePbrMat = (
    pbr: PbrMapSet,
    roughness = 0.72,
    metalness = 0.14
  ): THREE.MeshStandardMaterial => {
    const mat = new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: pbr.roughnessMap,
      aoMap: pbr.aoMap,
      aoMapIntensity: 0.72,
      emissive: '#FFE8B6',
      emissiveMap: pbr.emissiveMap,
      emissiveIntensity: 0.04,
      roughness,
      metalness,
    });
    facadeEmissiveMats.push(mat);
    return mat;
  };

  // Shared Procedural PBR Map Sets (zero external assets!)
  const pavementPbr = createPavementPbrMaps(maxAniso, 22, 22);
  const asphaltPbr = createAsphaltPbrMaps(maxAniso, 0.0);
  const marineRoadPbr = createAsphaltPbrMaps(maxAniso, 0.68);
  const stonePbr = createStonePbrMaps(maxAniso, '#C9A87C', 2, 2);
  const seaWallPbr = createStonePbrMaps(maxAniso, '#A8A29E', 1, 24);
  const grassPbr = createGrassPbrMaps(maxAniso, 5, 4);

  // Silence unused parameter lint while honoring signature
  void pavementTex;
  void asphaltTex;

  // 1. Continuous Ground & Coastal Marine Drive Base (PBR normal + roughness + AO)
  const groundMat = new THREE.MeshStandardMaterial({
    map: pavementPbr.map,
    normalMap: pavementPbr.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: pavementPbr.roughnessMap,
    aoMap: pavementPbr.aoMap,
    aoMapIntensity: 0.65,
    color: '#D9D3C7',
    roughness: 1.0,
    metalness: 0.04,
  });
  const groundGeo = attachUv2(new THREE.PlaneGeometry(440, 440));
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  cityGroup.add(ground);

  // =========================================================
  // CUSTOM GLSL ARABIAN SEA WATER SHADER (Waves + Fresnel + Sun Path + Foam)
  // =========================================================
  const seaUniforms: SeaShaderUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.55, 0.68, 0.42).normalize() },
    uSunColor: { value: new THREE.Color('#FFF2CC') },
    uSkyTop: { value: new THREE.Color('#2B6CB0') },
    uSkyHorizon: { value: new THREE.Color('#CBE0F5') },
    uDeepColor: { value: new THREE.Color('#07334A') },
    uShallowColor: { value: new THREE.Color('#137A8A') },
    uFogColor: { value: new THREE.Color('#C7DCF0') },
    uFogDensity: { value: 0.0044 },
  };

  const seaMat = new THREE.ShaderMaterial({
    uniforms: seaUniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWaveHeight;

      float waveHeight(vec2 p, float t) {
        float w1 = sin(p.x * 0.24 + t * 1.35 + p.y * 0.06) * 0.24;
        float w2 = cos(p.y * 0.19 - t * 1.05 + p.x * 0.11) * 0.19;
        float w3 = sin((p.x * 0.46 + p.y * 0.34) + t * 2.1) * 0.09;
        float w4 = cos((p.x * 0.78 - p.y * 0.62) + t * 2.8) * 0.045;
        return w1 + w2 + w3 + w4;
      }

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        float h = waveHeight(worldPos.xz, uTime);
        worldPos.y += h;
        vWorldPos = worldPos.xyz;
        vWaveHeight = h;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec3 vWorldPos;
      varying float vWaveHeight;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float waterField(vec2 p, float t) {
        float h = sin(p.x * 0.24 + t * 1.35 + p.y * 0.06) * 0.24;
        h += cos(p.y * 0.19 - t * 1.05 + p.x * 0.11) * 0.19;
        h += (vnoise(p * 0.45 + vec2(t * 0.28, t * 0.12)) - 0.5) * 0.34;
        h += (vnoise(p * 1.35 - vec2(t * 0.42, -t * 0.25)) - 0.5) * 0.14;
        return h;
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        float eps = 0.25;
        float hc = waterField(xz, uTime);
        float hx = waterField(xz + vec2(eps, 0.0), uTime);
        float hz = waterField(xz + vec2(0.0, eps), uTime);
        vec3 N = normalize(vec3(hc - hx, eps * 0.95, hc - hz));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Fresnel reflection blend between deep Arabian Sea & procedural HDR sky
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        fresnel = clamp(0.06 + fresnel * 0.88, 0.0, 1.0);

        float shoreDist = max(0.0, -45.2 - vWorldPos.x);
        float shallowMask = exp(-shoreDist * 0.055);
        vec3 waterBody = mix(uDeepColor, uShallowColor, shallowMask * 0.82);

        vec3 R = reflect(-V, N);
        float skyGrad = clamp(R.y * 0.85 + 0.15, 0.0, 1.0);
        vec3 skyRefl = mix(uSkyHorizon, uSkyTop, pow(skyGrad, 0.6));

        // Crisp sun specular glitter path over the Arabian Sea
        vec3 H = normalize(L + V);
        float specTight = pow(max(dot(N, H), 0.0), 220.0) * 2.4;
        float specBroad = pow(max(dot(N, H), 0.0), 24.0) * 0.36;

        vec3 col = mix(waterBody, skyRefl, fresnel * 0.78);
        col += uSunColor * (specTight + specBroad);

        // Subtle warm Queen's Necklace reflection shimmer along the shore!
        float lampBand = exp(-shoreDist * 0.085);
        float lampSpark = pow(max(0.0, sin(vWorldPos.z * 0.314 + hc * 4.0)), 6.0);
        float nightHint = clamp(1.0 - dot(uSkyHorizon, vec3(0.333)), 0.0, 1.0);
        col += vec3(1.0, 0.72, 0.25) * lampBand * (0.15 + lampSpark * 0.55) * nightHint;

        // Animated Shoreline Foam along Marine Drive tetrapods & seawall
        float foamNoise = vnoise(vec2(xz.x * 0.85 + uTime * 0.45, xz.y * 0.55));
        float waveSurge = sin(uTime * 1.9 + xz.y * 0.14) * 1.4;
        float shoreFoam = smoothstep(5.4 + waveSurge, 0.4, shoreDist + foamNoise * 2.8);
        float crestFoam = smoothstep(0.24, 0.46, vWaveHeight + foamNoise * 0.14) * 0.35;
        float foam = clamp(shoreFoam * 0.85 + crestFoam, 0.0, 1.0);
        col = mix(col, mix(vec3(0.84, 0.93, 0.98), uSunColor, 0.18), foam);

        // Match exponential scene fog seamlessly
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.FrontSide,
  });

  const sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 460, 96, 128), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-175, -0.35, 0);
  cityGroup.add(sea);

  // =========================================================
  // MARINE DRIVE PROMENADE, ART DECO BALUSTRADE & INSTANCED TETRAPODS
  // =========================================================
  const promenadeMat = new THREE.MeshStandardMaterial({
    map: seaWallPbr.map,
    normalMap: seaWallPbr.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: seaWallPbr.roughnessMap,
    aoMap: seaWallPbr.aoMap,
    aoMapIntensity: 0.78,
    color: '#BEB6A9',
    roughness: 1.0,
    metalness: 0.05,
  });
  const seaWall = new THREE.Mesh(attachUv2(new THREE.BoxGeometry(3.4, 1.35, 280)), promenadeMat);
  seaWall.position.set(-45, 0.55, 0);
  seaWall.castShadow = true;
  seaWall.receiveShadow = true;
  cityGroup.add(seaWall);

  // Ornate Art Deco curved promenade top rail & bollards
  const parapetRail = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.28, 280),
    new THREE.MeshStandardMaterial({ color: '#E7E0D4', roughness: 0.65, metalness: 0.05 })
  );
  parapetRail.position.set(-46.1, 1.36, 0);
  parapetRail.castShadow = true;
  cityGroup.add(parapetRail);

  // Sidewalk walking promenade paving adjacent to Marine Drive
  const walkSlab = new THREE.Mesh(
    attachUv2(new THREE.BoxGeometry(5.6, 0.18, 260)),
    new THREE.MeshStandardMaterial({
      map: pavementPbr.map,
      normalMap: pavementPbr.normalMap,
      roughnessMap: pavementPbr.roughnessMap,
      color: '#D5CBB8',
      roughness: 0.92,
    })
  );
  walkSlab.position.set(-42.0, 0.09, 0);
  walkSlab.receiveShadow = true;
  cityGroup.add(walkSlab);

  // Iconic Marine Drive Concrete Tetrapods (Instanced 4-legged armor cluster along the seawall!)
  const tetraLegGeo = new THREE.CylinderGeometry(0.32, 0.56, 2.25, 7);
  tetraLegGeo.translate(0, 0.92, 0);
  const tetraMat = new THREE.MeshStandardMaterial({
    map: seaWallPbr.map,
    normalMap: seaWallPbr.normalMap,
    roughness: 0.88,
    metalness: 0.04,
    color: '#9C968B',
  });
  const tetraClusterCount = 96;
  const tetraLegs = new THREE.InstancedMesh(tetraLegGeo, tetraMat, tetraClusterCount * 4);
  const legDirs = [
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0.94, -0.33, 0).normalize(),
    new THREE.Vector3(-0.47, -0.33, 0.815).normalize(),
    new THREE.Vector3(-0.47, -0.33, -0.815).normalize(),
  ];
  const upVec = new THREE.Vector3(0, 1, 0);
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const tmpQuatCluster = new THREE.Quaternion();
  const tmpQuatLeg = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler();
  const tmpMat = new THREE.Matrix4();
  const tColor = new THREE.Color();

  for (let i = 0; i < tetraClusterCount; i++) {
    const z = -132 + (i / (tetraClusterCount - 1)) * 264 + ((i * 17) % 10 - 5) * 0.25;
    const x = -47.6 - (i % 3) * 1.15 - ((i * 23) % 7) * 0.14;
    const y = -0.15 + (i % 2) * 0.34;
    const sc = 0.78 + ((i * 31) % 30) / 100;
    tmpEuler.set(((i * 13) % 360) * 0.017, ((i * 47) % 360) * 0.017, ((i * 29) % 360) * 0.017);
    tmpQuatCluster.setFromEuler(tmpEuler);
    tmpPos.set(x, y, z);
    tmpScale.setScalar(sc);
    const shade = 0.76 + ((i * 19) % 24) / 100;
    tColor.setRGB(shade * 1.0, shade * 0.98, shade * 0.94);

    for (let l = 0; l < 4; l++) {
      tmpQuatLeg.setFromUnitVectors(upVec, legDirs[l]);
      tmpQuatLeg.premultiply(tmpQuatCluster);
      tmpMat.compose(tmpPos, tmpQuatLeg, tmpScale);
      const idx = i * 4 + l;
      tetraLegs.setMatrixAt(idx, tmpMat);
      tetraLegs.setColorAt(idx, tColor);
    }
  }
  tetraLegs.computeBoundingSphere();
  tetraLegs.castShadow = true;
  tetraLegs.receiveShadow = true;
  cityGroup.add(tetraLegs);

  // Iconic Promenade Seating Benches facing the Arabian Sea
  const benchMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.75 });
  const benchGeo = new THREE.BoxGeometry(0.62, 0.45, 2.2);
  const benchCount = 24;
  const benches = new THREE.InstancedMesh(benchGeo, benchMat, benchCount);
  const benchDummy = new THREE.Object3D();
  for (let i = 0; i < benchCount; i++) {
    benchDummy.position.set(-43.2, 0.35, -110 + i * 9.5);
    benchDummy.rotation.set(0, 0, 0);
    benchDummy.scale.set(1, 1, 1);
    benchDummy.updateMatrix();
    benches.setMatrixAt(i, benchDummy.matrix);
  }
  benches.computeBoundingSphere();
  benches.castShadow = true;
  cityGroup.add(benches);

  addCollider(colliders, -45, 0, 2.2, 140);

  // Marine Drive Boulevard & Extended Cross Streets (PBR normal + roughness + AO!)
  const makeRoad = (x: number, z: number, w: number, d: number, rotY = 0, coastal = false) => {
    const src = coastal ? marineRoadPbr : asphaltPbr;
    const repY = Math.max(1, Math.round(d / 16));
    const mapC = src.map.clone();
    mapC.repeat.set(1, repY);
    mapC.needsUpdate = true;
    const normC = src.normalMap.clone();
    normC.repeat.set(1, repY);
    normC.needsUpdate = true;
    const roughC = src.roughnessMap.clone();
    roughC.repeat.set(1, repY);
    roughC.needsUpdate = true;
    const aoC = src.aoMap.clone();
    aoC.repeat.set(1, repY);
    aoC.needsUpdate = true;

    const m = new THREE.MeshStandardMaterial({
      map: mapC,
      normalMap: normC,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: roughC,
      aoMap: aoC,
      aoMapIntensity: 0.7,
      roughness: 1.0,
      metalness: coastal ? 0.14 : 0.08,
    });
    const mesh = new THREE.Mesh(attachUv2(new THREE.PlaneGeometry(w, d)), m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = rotY;
    mesh.position.set(x, 0.025, z);
    mesh.receiveShadow = true;
    cityGroup.add(mesh);
  };

  // Main North-South Avenues (Marine Drive gets glossy wet coastal reflections!)
  makeRoad(-34, 0, 11, 240, 0, true);
  makeRoad(0, 0, 10, 230);
  makeRoad(38, 0, 10, 230);
  makeRoad(74, 0, 10, 230);
  // East-West Cross Streets + North & South Outer Ring Boulevards
  makeRoad(26, -76, 10, 134, Math.PI / 2);
  makeRoad(26, -34, 10, 134, Math.PI / 2);
  makeRoad(26, 26, 10, 134, Math.PI / 2);
  makeRoad(26, 76, 10, 134, Math.PI / 2);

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

  const vbFacadePbr = createFacadePbrMaps('#F3EFE6', '#1E3A5F', '#D4CBB8', 4, 8, maxAniso, 19);
  const vbWingMat = makeFacadePbrMat(vbFacadePbr, 0.85, 0.14);
  const vbMain = new THREE.Mesh(attachUv2(new THREE.BoxGeometry(17, 7.5, 13)), vbWingMat);
  vbMain.position.y = 5.15;
  vbMain.castShadow = true;
  vbMain.receiveShadow = true;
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
  const manPbr = createFacadePbrMaps('#D6D3CD', '#1E293B', '#94A3B8', 6, 8, maxAniso, 23);
  const manBody = new THREE.Mesh(
    attachUv2(new THREE.BoxGeometry(18, 12.5, 11)),
    makeFacadePbrMat(manPbr, 0.88, 0.18)
  );
  manBody.position.y = 6.25;
  manBody.castShadow = true;
  manBody.receiveShadow = true;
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

  const hqPbr = createFacadePbrMaps('#F8FAFC', '#0F172A', primaryColor, 4, 6, maxAniso, 31);
  const hqBody = new THREE.Mesh(
    attachUv2(new THREE.BoxGeometry(15, 9.2, 11.5)),
    makeFacadePbrMat(hqPbr, 0.78, 0.18)
  );
  hqBody.position.y = 5.5;
  hqBody.castShadow = true;
  hqBody.receiveShadow = true;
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

  const hqGatePivot = new THREE.Group();
  hqGatePivot.position.set(14.5, 0, -9.8);
  const gateBarMat = new THREE.MeshStandardMaterial({ color: '#1E293B', metalness: 0.78, roughness: 0.25 });
  const hqGateLeaf = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.85, 0.16), gateBarMat);
  hqGateLeaf.position.set(3.5, 0.92, 0);
  hqGateLeaf.castShadow = true;
  hqGatePivot.add(hqGateLeaf);
  cityGroup.add(hqGatePivot);

  const cctvLedMats: THREE.MeshBasicMaterial[] = [];
  const addCctvPole = (cx: number, cz: number) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.6, 8), gateBarMat);
    post.position.set(cx, 1.8, cz);
    const camBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.34), hqStoneMat);
    camBox.position.set(cx, 3.65, cz + 0.15);
    const ledMat = new THREE.MeshBasicMaterial({ color: '#22C55E' });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), ledMat);
    led.position.set(cx + 0.08, 3.7, cz + 0.32);
    cctvLedMats.push(ledMat);
    cityGroup.add(post, camBox, led);
  };
  addCctvPole(13.2, -9.4);
  addCctvPole(22.8, -9.4);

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
  const heritageStone = new THREE.MeshStandardMaterial({
    map: stonePbr.map,
    normalMap: stonePbr.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: stonePbr.roughnessMap,
    aoMap: stonePbr.aoMap,
    color: '#D4B48C',
    roughness: 1.0,
    metalness: 0.06,
  });
  const heritageDark = new THREE.MeshStandardMaterial({ color: '#7C5E3C', roughness: 0.65, metalness: 0.08 });
  const bmcPbr = createFacadePbrMaps('#D2B48C', '#292524', '#85603F', 4, 7, maxAniso, 41);

  const bmcBase = new THREE.Mesh(
    attachUv2(new THREE.BoxGeometry(17, 7.8, 12)),
    makeFacadePbrMat(bmcPbr, 0.92, 0.1)
  );
  bmcBase.position.y = 3.9;
  bmcBase.castShadow = true;
  bmcBase.receiveShadow = true;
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
  const stPbr = createFacadePbrMaps('#C79C72', '#1C1917', '#78350F', 3, 9, maxAniso, 43);
  const stBody = new THREE.Mesh(
    attachUv2(new THREE.BoxGeometry(16, 9, 26)),
    makeFacadePbrMat(stPbr, 0.9, 0.12)
  );
  stBody.position.y = 4.5;
  stBody.castShadow = true;
  stBody.receiveShadow = true;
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
    attachUv2(new THREE.PlaneGeometry(36, 26)),
    new THREE.MeshStandardMaterial({
      map: grassPbr.map,
      normalMap: grassPbr.normalMap,
      roughnessMap: grassPbr.roughnessMap,
      aoMap: grassPbr.aoMap,
      color: '#5CA65F',
      roughness: 1.0,
      metalness: 0.02,
    })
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
  // 8. AAA SEA-VIEW LEADER LIVING BUNGALOW COMPOUND (-17, 46)
  // =========================================================
  const bungalowExt = new THREE.Group();
  bungalowExt.position.set(-17, 0, 46);

  const creamStuccoMat = new THREE.MeshStandardMaterial({ color: '#F6F0E4', roughness: 0.65, metalness: 0.04 });
  const terracottaTileMat = new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.58, metalness: 0.08 });
  const gardenLawnMat = new THREE.MeshStandardMaterial({ color: '#3F7D3E', roughness: 0.9 });
  const pavedDriveMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.72 });
  const bungWhiteMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.5 });
  const warmGlassMat = new THREE.MeshStandardMaterial({
    color: '#FDE68A',
    emissive: '#F59E0B',
    emissiveIntensity: 0.35,
    roughness: 0.15,
    metalness: 0.4,
  });

  // Landscaped compound lawn & paved VIP driveway
  const bungalowLawn = new THREE.Mesh(new THREE.BoxGeometry(22, 0.14, 20), gardenLawnMat);
  bungalowLawn.position.set(0, 0.07, 0);
  bungalowLawn.receiveShadow = true;
  bungalowExt.add(bungalowLawn);

  const driveway = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.17, 13), pavedDriveMat);
  driveway.position.set(-4.5, 0.085, -3.5);
  driveway.receiveShadow = true;
  bungalowExt.add(driveway);

  // Compound heritage stone perimeter walls (North entrance wide open for VIP cars)
  const wallStoneMat = new THREE.MeshStandardMaterial({ color: '#D6C7B2', roughness: 0.78 });
  [
    { x: 5.5, z: -9.8, w: 11, d: 0.5 }, // North-East wall (leaves driveway opening at West!)
    { x: 0, z: 9.8, w: 22, d: 0.5 }, // South wall
    { x: 10.8, z: 0, w: 0.5, d: 20 }, // East wall
    { x: -10.8, z: 4.5, w: 0.5, d: 11 }, // West South wall (leaves Marine Drive side gate!)
  ].forEach((w) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w.w, 1.5, w.d), wallStoneMat);
    wall.position.set(w.x, 0.75, w.z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    bungalowExt.add(wall);
  });

  // Main Two-Storey Bungalow Residence Mass
  const mainHouse = new THREE.Mesh(new THREE.BoxGeometry(14.4, 7.6, 10.2), creamStuccoMat);
  mainHouse.position.set(2.0, 3.8, 2.2);
  mainHouse.castShadow = true;
  mainHouse.receiveShadow = true;
  bungalowExt.add(mainHouse);

  // Sloped Terracotta Mangalore-Tile Hip Roof
  const hipRoof = new THREE.Mesh(new THREE.ConeGeometry(10.8, 3.4, 4), terracottaTileMat);
  hipRoof.rotation.y = Math.PI / 4;
  hipRoof.scale.set(1.25, 1, 0.9);
  hipRoof.position.set(2.0, 9.2, 2.2);
  hipRoof.castShadow = true;
  bungalowExt.add(hipRoof);

  // Fluted Entrance Portico & Upper Balcony facing Driveway
  const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.45, 4.4), creamStuccoMat);
  porticoRoof.position.set(-2.5, 4.1, -4.6);
  porticoRoof.castShadow = true;
  bungalowExt.add(porticoRoof);

  [-5.2, -2.5, 0.2].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 4.0, 12), bungWhiteMat);
    col.position.set(cx, 2.0, -6.3);
    col.castShadow = true;
    bungalowExt.add(col);
  });

  // Balcony parapet rail upstairs
  const balconyRail = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.9, 0.16), bungWhiteMat);
  balconyRail.position.set(-2.5, 4.75, -6.7);
  bungalowExt.add(balconyRail);

  // Warm illuminated arched windows on front & sides
  [-3.2, 0.2, 3.6, 6.8].forEach((wx) => {
    const win1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 0.18), warmGlassMat);
    win1.position.set(wx, 2.1, -2.92);
    const win2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.0, 0.18), warmGlassMat);
    win2.position.set(wx, 5.5, -2.92);
    bungalowExt.add(win1, win2);
  });

  const bungalowSign = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 1.5),
    new THREE.MeshBasicMaterial({
      map: createLandmarkSignTexture('OFFICIAL LIVING BUNGALOW', 'SEA-VIEW RESIDENCE & PRIVATE LOUNGE', primaryColor, maxAniso),
    })
  );
  bungalowSign.position.set(2.0, 7.2, -3.0);
  bungalowExt.add(bungalowSign);

  // Ornamental garden shrubs flanking steps
  [-6.8, 1.2].forEach((hx) => {
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 1.2), gardenLawnMat);
    hedge.position.set(hx, 0.45, -3.4);
    bungalowExt.add(hedge);
  });

  // Compound Iron Security Gate across Bungalow Driveway + CCTV Cameras
  const resGatePivot = new THREE.Group();
  resGatePivot.position.set(-25.4, 0, 36.2);
  const resGateLeaf = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.9, 0.18), gateBarMat);
  resGateLeaf.position.set(4.1, 0.95, 0);
  resGateLeaf.castShadow = true;
  resGatePivot.add(resGateLeaf);
  cityGroup.add(resGatePivot);
  addCctvPole(-26.0, 36.4);
  addCctvPole(-16.2, 36.4);

  const bungalowBeacon = createBeaconRing('#22C55E');
  bungalowBeacon.position.set(-3.5, 0.18, -6.8);
  bungalowExt.add(bungalowBeacon);

  clickableMeshes.push(mainHouse, porticoRoof, bungalowBeacon, bungalowSign);
  cityGroup.add(bungalowExt);
  addCollider(colliders, -15, 48.2, 7.6, 5.4);
  zones.push({
    id: 'zone_living_bungalow',
    position: new THREE.Vector3(-20.5, 0, 39.2),
    radius: 4.5,
    label: 'Enter Official Living Bungalow',
    subtitle: 'Step inside your Luxury Sea-View Residence & Meeting Lounge (E)',
    actionType: 'enter_bungalow',
  });

  // =========================================================
  // 8B. MLA/MP OFFICE, CORRUPTION DESK & OPPOSITION HQ ANNEX (56, 44)
  // =========================================================
  const mlaComplex = new THREE.Group();
  mlaComplex.position.set(56, 0, 44);
  const mlaPbr = createFacadePbrMaps('#E2E8F0', '#1E293B', '#475569', 4, 5, maxAniso, 53);
  const mlaBody = new THREE.Mesh(
    attachUv2(new THREE.BoxGeometry(14, 11.5, 16)),
    makeFacadePbrMat(mlaPbr, 0.85, 0.16)
  );
  mlaBody.position.y = 5.75;
  mlaBody.castShadow = true;
  mlaBody.receiveShadow = true;
  mlaComplex.add(mlaBody);

  const mlaSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 2.1),
    new THREE.MeshBasicMaterial({
      map: createLandmarkSignTexture('MLA / MP OFFICE & PRESS', 'Corruption Probe & Opposition HQ', '#F59E0B', maxAniso),
    })
  );
  mlaSign.rotation.y = -Math.PI / 2;
  mlaSign.position.set(-7.15, 5.4, 0);
  mlaComplex.add(mlaSign);

  const mlaBeacon = createBeaconRing('#EF4444');
  mlaBeacon.position.set(-9.5, 0.06, -3.0);
  const oppBeacon = createBeaconRing('#38BDF8');
  oppBeacon.position.set(-9.5, 0.06, 4.0);
  mlaComplex.add(mlaBeacon, oppBeacon);
  clickableMeshes.push(mlaBody, mlaSign, mlaBeacon, oppBeacon);
  cityGroup.add(mlaComplex);
  addCollider(colliders, 56, 44, 7.4, 8.4);

  zones.push(
    {
      id: 'zone_mla_office',
      position: new THREE.Vector3(46.5, 0, 41),
      radius: 4.5,
      label: 'MLA / MP Office & Investigation Scene',
      subtitle: 'Inspect Corruption Case, Question Police Investigators & Press',
      actionType: 'open_corruption_console',
    },
    {
      id: 'zone_opposition_hq',
      position: new THREE.Vector3(46.5, 0, 48),
      radius: 4.5,
      label: 'Opposition Headquarters & Press Wing',
      subtitle: 'Shadow Cabinet, Question Hour & Comeback Mobilization',
      actionType: 'open_opposition_hq',
    }
  );

  // =========================================================
  // 8C. EXTENDED MUMBAI LANDMARKS (RAJ BHAVAN, HIGH COURT, BKC, GATEWAY, HELIPAD)
  // =========================================================

  // 1. RAJ BHAVAN (Governor's Sea-Cliff Mansion) at (x: -17, z: -95)
  const rajBhavan = new THREE.Group();
  rajBhavan.position.set(-17, 0, -95);
  const rbLawn = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), gardenLawnMat);
  rbLawn.rotation.x = -Math.PI / 2;
  rbLawn.position.y = 0.03;
  const rbMain = new THREE.Mesh(new THREE.BoxGeometry(18, 6.2, 10), creamStuccoMat);
  rbMain.position.set(0, 3.1, -1.5);
  rbMain.castShadow = true;
  const rbVeranda = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.5, 3.2), marbleMat);
  rbVeranda.position.set(0, 3.3, 4.4);
  for (let cx = -7.5; cx <= 7.5; cx += 3.0) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.2, 10), bungWhiteMat);
    col.position.set(cx, 1.6, 5.5);
    rajBhavan.add(col);
  }
  const rbDome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), terracottaTileMat);
  rbDome.position.set(0, 6.2, -1.5);
  const rbSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 1.8),
    new THREE.MeshBasicMaterial({
      map: createLandmarkSignTexture('RAJ BHAVAN', 'Governor Residence & Oath Ceremonies', '#F59E0B', maxAniso),
    })
  );
  rbSign.position.set(0, 4.9, 3.65);
  const rbBeacon = createBeaconRing('#F59E0B');
  rbBeacon.position.set(0, 0.07, 9.5);
  rajBhavan.add(rbLawn, rbMain, rbVeranda, rbDome, rbSign, rbBeacon);
  clickableMeshes.push(rbMain, rbBeacon, rbSign);
  cityGroup.add(rajBhavan);
  addCollider(colliders, -17, -96.5, 9.5, 5.8);
  zones.push({
    id: 'zone_raj_bhavan',
    position: new THREE.Vector3(-17, 0, -85.5),
    radius: 4.6,
    label: 'Raj Bhavan (Governor Estate)',
    subtitle: 'Oath Briefing, Floor Test & Government Formation (E)',
    actionType: 'open_government',
  });

  // 2. BOMBAY HIGH COURT & ANTI-CORRUPTION BENCH at (x: 19, z: -95)
  const highCourt = new THREE.Group();
  highCourt.position.set(19, 0, -95);
  const hcBody = new THREE.Mesh(new THREE.BoxGeometry(17, 10.5, 11), heritageStone);
  hcBody.position.set(0, 5.25, -1);
  hcBody.castShadow = true;
  const hcTower = new THREE.Mesh(new THREE.BoxGeometry(4.6, 17, 4.6), heritageStone);
  hcTower.position.set(0, 8.5, 1.5);
  hcTower.castShadow = true;
  const hcSpire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.5, 4), heritageDark);
  hcSpire.rotation.y = Math.PI / 4;
  hcSpire.position.set(0, 19.2, 1.5);
  const hcSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 2.0),
    new THREE.MeshBasicMaterial({
      map: createLandmarkSignTexture('BOMBAY HIGH COURT', 'Judicial Review & ACB Trials', '#EF4444', maxAniso),
    })
  );
  hcSign.position.set(0, 5.6, 4.65);
  const hcBeacon = createBeaconRing('#EF4444');
  hcBeacon.position.set(0, 0.07, 9.5);
  highCourt.add(hcBody, hcTower, hcSpire, hcSign, hcBeacon);
  clickableMeshes.push(hcBody, hcTower, hcBeacon);
  cityGroup.add(highCourt);
  addCollider(colliders, 19, -96, 8.8, 5.8);
  zones.push({
    id: 'zone_high_court',
    position: new THREE.Vector3(19, 0, -85.5),
    radius: 4.6,
    label: 'Bombay High Court',
    subtitle: 'Inspect Corruption Cases, Warrants & Judicial Orders (E)',
    actionType: 'open_corruption_console',
  });

  // 3. BANDRA-KURLA MEGA CONVENTION & ALLIANCE CENTER (BKC) at (x: 94, z: -8)
  const bkc = new THREE.Group();
  bkc.position.set(94, 0, -8);
  const bkcGlassMat = new THREE.MeshStandardMaterial({ color: '#0369A1', roughness: 0.14, metalness: 0.82 });
  const bkcMain = new THREE.Mesh(new THREE.BoxGeometry(15, 14, 20), bkcGlassMat);
  bkcMain.position.set(1.5, 7, 0);
  bkcMain.castShadow = true;
  const bkcDome = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 3.2, 24), marbleMat);
  bkcDome.position.set(1.5, 15.6, 0);
  const bkcSign = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 2.1),
    new THREE.MeshBasicMaterial({
      map: createLandmarkSignTexture('BKC SUMMIT HALL', 'Mega Alliance & National Media', '#0EA5E9', maxAniso),
    })
  );
  bkcSign.rotation.y = -Math.PI / 2;
  bkcSign.position.set(-6.15, 6.2, 0);
  const bkcBeacon = createBeaconRing('#0EA5E9');
  bkcBeacon.position.set(-10.5, 0.07, 0);
  bkc.add(bkcMain, bkcDome, bkcSign, bkcBeacon);
  clickableMeshes.push(bkcMain, bkcDome, bkcBeacon);
  cityGroup.add(bkc);
  addCollider(colliders, 95.5, -8, 8.0, 10.5);
  zones.push({
    id: 'zone_bkc_summit',
    position: new THREE.Vector3(83.5, 0, -8),
    radius: 4.8,
    label: 'BKC Convention & Summit Center',
    subtitle: 'Coalition Summits, Seat Sharing & Alliance Treaties (E)',
    actionType: 'open_alliance',
  });

  // 4. GATEWAY OF INDIA WATERFRONT PLAZA & HARBOR PIER at (x: -18, z: 95)
  const concretePierMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.72, metalness: 0.08 });
  const gateway = new THREE.Group();
  gateway.position.set(-18, 0, 95);
  const basaltMat = new THREE.MeshStandardMaterial({ color: '#C7A97C', roughness: 0.72, metalness: 0.08 });
  const gwPlaza = new THREE.Mesh(new THREE.BoxGeometry(26, 0.16, 18), pavedDriveMat);
  gwPlaza.position.set(0, 0.08, 0);
  gwPlaza.receiveShadow = true;
  // Twin Pier Pillars & Central Triumphal Arch
  [-5.2, 5.2].forEach((px) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(4.2, 11.5, 4.8), basaltMat);
    leg.position.set(px, 5.75, 2.5);
    leg.castShadow = true;
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 3.2, 12), basaltMat);
    turret.position.set(px, 12.8, 2.5);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), heritageDark);
    dome.position.set(px, 14.3, 2.5);
    gateway.add(leg, turret, dome);
  });
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(14.8, 3.6, 4.8), basaltMat);
  archTop.position.set(0, 10.4, 2.5);
  archTop.castShadow = true;
  // Harbor Ferry Pier extending west into the Arabian Sea
  const harborPier = new THREE.Mesh(new THREE.BoxGeometry(18, 0.65, 6.2), concretePierMat);
  harborPier.position.set(-28, 0.6, 2.5);
  const gwSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 1.8),
    new THREE.MeshBasicMaterial({
      map: createLandmarkSignTexture('GATEWAY OF INDIA', 'Harbor Plaza & Public Outreach', '#F59E0B', maxAniso),
    })
  );
  gwSign.position.set(0, 10.6, 5.05);
  const gwBeacon = createBeaconRing('#F59E0B');
  gwBeacon.position.set(0, 0.2, -7.8);
  gateway.add(gwPlaza, archTop, harborPier, gwSign, gwBeacon);
  clickableMeshes.push(archTop, gwBeacon, gwSign);
  cityGroup.add(gateway);
  addCollider(colliders, -23.2, 97.5, 2.3, 2.6);
  addCollider(colliders, -12.8, 97.5, 2.3, 2.6);
  zones.push({
    id: 'zone_gateway_india',
    position: new THREE.Vector3(-18, 0, 87.2),
    radius: 5.0,
    label: 'Gateway of India Waterfront',
    subtitle: 'Public Manifesto Outreach & Mumbai Maritime Heritage (E)',
    actionType: 'open_manifesto',
  });

  // 5. COASTAL VIP HELIPAD & PRESS BROADCAST HUB at (x: 56, z: 95)
  const helipadHub = new THREE.Group();
  helipadHub.position.set(56, 0, 95);
  const padConcrete = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.8, 0.28, 28), concretePierMat);
  padConcrete.position.set(0, 0.14, 1.5);
  padConcrete.receiveShadow = true;
  const padMarkRing = new THREE.Mesh(
    new THREE.RingGeometry(6.8, 7.6, 28),
    new THREE.MeshBasicMaterial({ color: '#FACC15', side: THREE.DoubleSide })
  );
  padMarkRing.rotation.x = -Math.PI / 2;
  padMarkRing.position.set(0, 0.3, 1.5);
  const hLeft = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 5.4), new THREE.MeshBasicMaterial({ color: '#FACC15', side: THREE.DoubleSide }));
  hLeft.rotation.x = -Math.PI / 2;
  hLeft.position.set(-1.8, 0.3, 1.5);
  const hRight = hLeft.clone();
  hRight.position.x = 1.8;
  const hMid = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.1), new THREE.MeshBasicMaterial({ color: '#FACC15', side: THREE.DoubleSide }));
  hMid.rotation.x = -Math.PI / 2;
  hMid.position.set(0, 0.3, 1.5);
  const atcTower = new THREE.Mesh(new THREE.BoxGeometry(4.5, 11.5, 4.5), hqGlassMat);
  atcTower.position.set(11.5, 5.75, 2.5);
  atcTower.castShadow = true;
  const atcCab = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.2, 5.8), techGlassMatSafe());
  atcCab.position.set(11.5, 12.2, 2.5);
  const heliBeacon = createBeaconRing('#38BDF8');
  heliBeacon.position.set(0, 0.1, -9.5);
  helipadHub.add(padConcrete, padMarkRing, hLeft, hRight, hMid, atcTower, atcCab, heliBeacon);
  clickableMeshes.push(padConcrete, atcTower, heliBeacon);
  cityGroup.add(helipadHub);
  addCollider(colliders, 67.5, 97.5, 2.6, 2.6);
  zones.push({
    id: 'zone_vip_helipad',
    position: new THREE.Vector3(56, 0, 85.5),
    radius: 4.8,
    label: 'Mumbai VIP Helipad & Press Tower',
    subtitle: 'Media Center, Leader Comms & Aerial Chopper Hub (E)',
    actionType: 'open_comms',
  });

  function techGlassMatSafe() {
    return new THREE.MeshStandardMaterial({ color: '#0EA5E9', roughness: 0.16, metalness: 0.8 });
  }

  // =========================================================
  // 8D. COMMERCIAL & RESIDENTIAL CITY BLOCKS + DISTANT SKYLINE
  // =========================================================
  const blockSpecs = [
    { x: 18, z: -50, w: 16, h: 19, d: 14, base: '#94A3B8', win: '#0F172A' },
    { x: 92, z: -54, w: 16, h: 24, d: 16, base: '#64748B', win: '#0F172A' },
    { x: 92, z: 50, w: 16, h: 22, d: 16, base: '#475569', win: '#0F172A' },
    // Distant background skyline cleanly beyond new extended bounds
    { x: 124, z: -55, w: 18, h: 34, d: 18, base: '#64748B', win: '#0F172A' },
    { x: 124, z: 0, w: 18, h: 28, d: 20, base: '#475569', win: '#0F172A' },
    { x: 124, z: 52, w: 18, h: 30, d: 18, base: '#64748B', win: '#0F172A' },
    { x: 14, z: 126, w: 24, h: 26, d: 16, base: '#475569', win: '#0F172A' },
    { x: 56, z: 126, w: 22, h: 32, d: 16, base: '#64748B', win: '#0F172A' },
    { x: 14, z: -126, w: 22, h: 28, d: 16, base: '#475569', win: '#0F172A' },
    { x: 56, z: -126, w: 22, h: 24, d: 16, base: '#64748B', win: '#0F172A' },
  ];

  blockSpecs.forEach((b, bi) => {
    const pbr = createFacadePbrMaps(b.base, b.win, '#64748B', Math.max(3, Math.round(b.h / 3)), 5, maxAniso, 61 + bi * 7);
    const mesh = new THREE.Mesh(
      attachUv2(new THREE.BoxGeometry(b.w, b.h, b.d)),
      makeFacadePbrMat(pbr, 0.82, 0.2)
    );
    mesh.position.set(b.x, b.h / 2, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    cityGroup.add(mesh);
    // Rooftop Art Deco parapet crown for richer Mumbai skyline silhouette
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(b.w + 0.6, 0.75, b.d + 0.6),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.65, metalness: 0.15 })
    );
    crown.position.set(b.x, b.h + 0.35, b.z);
    cityGroup.add(crown);
    if (Math.abs(b.x) < 108 && Math.abs(b.z) < 108) {
      addCollider(colliders, b.x, b.z, b.w / 2 + 0.4, b.d / 2 + 0.4);
    }
  });

  // =========================================================
  // 9. MULTI-FROND PROCEDURAL PALM TREES & QUEEN'S NECKLACE LAMPS (Instanced)
  // =========================================================
  const treeCoords: [number, number][] = [];
  for (let z = -105; z <= 105; z += 15) {
    treeCoords.push([-41, z]); // Marine Drive palms
    if (Math.abs(z) > 10 && Math.abs(z) < 70) treeCoords.push([-6, z]);
    if (Math.abs(z) < 65) treeCoords.push([81, z]);
  }
  // Curved tapering palm trunk via TubeGeometry
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.22, 1.8, 0.06),
    new THREE.Vector3(0.45, 3.6, 0.1),
    new THREE.Vector3(0.32, 5.15, 0.04),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 7, 0.21, 7, false);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#78573B', roughness: 0.92, metalness: 0.02 });
  // Graceful arched palm frond blade geometry
  const frondGeo = new THREE.PlaneGeometry(0.68, 2.55, 2, 5);
  const fPos = frondGeo.attributes.position;
  for (let vi = 0; vi < fPos.count; vi++) {
    const fx = fPos.getX(vi);
    const fy = fPos.getY(vi);
    const t = (fy + 1.275) / 2.55; // 0 at base, 1 at tip
    const taper = Math.sin(t * Math.PI * 0.92) * 0.9 + 0.12;
    const archY = t * 1.9 - t * t * 1.45;
    const droopZ = t * 2.25;
    fPos.setXYZ(vi, fx * taper, archY, droopZ);
  }
  frondGeo.computeVertexNormals();
  const frondMat = new THREE.MeshStandardMaterial({
    color: '#2E7D44',
    roughness: 0.72,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const frondsPerPalm = 7;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const fronds = new THREE.InstancedMesh(frondGeo, frondMat, treeCoords.length * frondsPerPalm);
  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();

  treeCoords.forEach(([tx, tz], i) => {
    const scale = 0.88 + ((i * 19) % 28) / 100;
    const yaw = i * 1.13;
    dummy.position.set(tx, 0, tz);
    dummy.scale.set(scale, scale, scale);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    const crownX = tx + (Math.cos(yaw) * 0.32 - Math.sin(yaw) * 0.04) * scale;
    const crownZ = tz + (-Math.sin(yaw) * 0.32 - Math.cos(yaw) * 0.04) * scale;
    const crownY = 5.1 * scale;

    for (let f = 0; f < frondsPerPalm; f++) {
      dummy.position.set(crownX, crownY, crownZ);
      dummy.rotation.set(0.08 + (f % 2) * 0.16, yaw + (f / frondsPerPalm) * Math.PI * 2, 0);
      dummy.scale.setScalar(scale * (0.86 + (f % 3) * 0.09));
      dummy.updateMatrix();
      const idx = i * frondsPerPalm + f;
      fronds.setMatrixAt(idx, dummy.matrix);
      cColor.setHSL(0.34 + ((i + f) % 5) * 0.012, 0.48, 0.28 + ((i + f) % 3) * 0.045);
      fronds.setColorAt(idx, cColor);
    }
  });
  trunks.computeBoundingSphere();
  fronds.computeBoundingSphere();
  trunks.castShadow = true;
  fronds.castShadow = true;
  cityGroup.add(trunks, fronds);

  // Iconic "Queen's Necklace" Curved Art Deco Street Lamps (Instanced Base, Pole, Arm & Glow Globe)
  const lampCoords: { x: number; z: number; faceDir: number }[] = [];
  for (let z = -100; z <= 100; z += 20) {
    lampCoords.push({ x: -40.2, z, faceDir: 1 });
    lampCoords.push({ x: -28, z, faceDir: -1 });
    lampCoords.push({ x: 5.5, z, faceDir: -1 });
    lampCoords.push({ x: 32, z, faceDir: 1 });
    lampCoords.push({ x: 68, z, faceDir: 1 });
  }
  const baseGeo = new THREE.CylinderGeometry(0.18, 0.28, 0.55, 8);
  const poleGeo = new THREE.CylinderGeometry(0.075, 0.115, 4.45, 8);
  const armGeo = new THREE.CylinderGeometry(0.045, 0.06, 1.35, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1B2533', metalness: 0.78, roughness: 0.28 });
  const bulbGeo = new THREE.SphereGeometry(0.28, 10, 10);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#FFFBEB',
    emissive: '#FBBF24',
    emissiveIntensity: 0.45,
    roughness: 0.18,
  });

  const lampBases = new THREE.InstancedMesh(baseGeo, poleMat, lampCoords.length);
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCoords.length);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, lampCoords.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCoords.length);

  lampCoords.forEach(({ x: lx, z: lz, faceDir }, i) => {
    dummy.position.set(lx, 0.28, lz);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    lampBases.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, 2.45, lz);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx + faceDir * 0.48, 4.82, lz);
    dummy.rotation.set(0, 0, -faceDir * 1.15);
    dummy.updateMatrix();
    arms.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx + faceDir * 0.98, 4.96, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
  });
  lampBases.computeBoundingSphere();
  poles.computeBoundingSphere();
  arms.computeBoundingSphere();
  bulbs.computeBoundingSphere();
  cityGroup.add(lampBases, poles, arms, bulbs);

  // =========================================================
  // 10. REAL BUILDABLE 3D MUMBAI INFRASTRUCTURE MEGA-PROJECTS
  // =========================================================
  const makeTowerCrane = (cx: number, cz: number, height = 18): THREE.Group => {
    const crane = new THREE.Group();
    crane.position.set(cx, 0, cz);
    const yellowMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.42, metalness: 0.35 });
    const steelDarkMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.65 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 2.6), steelDarkMat);
    base.position.y = 0.4;
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.9, height, 0.9), yellowMat);
    mast.position.y = height / 2;
    mast.castShadow = true;
    const jib = new THREE.Mesh(new THREE.BoxGeometry(11, 0.65, 0.7), yellowMat);
    jib.position.set(2.2, height + 0.35, 0);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 1.4), steelDarkMat);
    counter.position.set(-2.6, height + 0.3, 0);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5.5, 6), steelDarkMat);
    cable.position.set(5.8, height - 2.6, 0);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.9), yellowMat);
    hook.position.set(5.8, height - 5.4, 0);
    crane.add(base, mast, jib, counter, cable, hook);
    return crane;
  };

  const makeSiteBarriers = (x: number, z: number, w: number, d: number): THREE.Group => {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    const orangeMat = new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.55 });
    const padMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.9 });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), padMat);
    pad.position.y = 0.07;
    pad.receiveShadow = true;
    grp.add(pad);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(w, 0.75, 0.35), orangeMat);
    b1.position.set(0, 0.4, d / 2 - 0.3);
    const b2 = b1.clone();
    b2.position.set(0, 0.4, -d / 2 + 0.3);
    grp.add(b1, b2);
    return grp;
  };

  const infraRoadMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.85, metalness: 0.05 });
  const aquaMetroMat = new THREE.MeshStandardMaterial({ color: '#0EA5E9', roughness: 0.25, metalness: 0.5 });
  const metroBodyMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.22, metalness: 0.45 });
  const darkWindowMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.15, metalness: 0.75 });
  const cableGoldMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.3, metalness: 0.8 });

  // 1. METRO CORRIDOR (Elevated viaduct along x=38, z=-64..64, overhead clearance 6.8m)
  const metroConst = new THREE.Group();
  [-40, 0, 40].forEach((mz) => {
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 6.2, 12), concretePierMat);
    pier.position.set(38, 3.1, mz);
    pier.castShadow = true;
    metroConst.add(pier);
  });
  metroConst.add(makeTowerCrane(34.5, -16, 15));
  metroConst.visible = false;
  cityGroup.add(metroConst);

  const metroComp = new THREE.Group();
  const viaduct = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.9, 132), concretePierMat);
  viaduct.position.set(38, 6.8, 0);
  viaduct.castShadow = true;
  viaduct.receiveShadow = true;
  metroComp.add(viaduct);
  const railBed = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 132), infraRoadMat);
  railBed.position.set(38, 7.32, 0);
  metroComp.add(railBed);
  for (let mz = -56; mz <= 56; mz += 22) {
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 6.6, 12), concretePierMat);
    pier.position.set(38, 3.3, mz);
    pier.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.7, 1.4), concretePierMat);
    cap.position.set(38, 6.2, mz);
    metroComp.add(pier, cap);
  }
  // Elevated Metro Station Canopy at z = -16
  const stCanopy = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.35, 18), aquaMetroMat);
  stCanopy.position.set(38, 10.6, -16);
  const stPlatform = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.5, 18), concretePierMat);
  stPlatform.position.set(38, 7.15, -16);
  metroComp.add(stCanopy, stPlatform);

  // Live 3-Car Mumbai Metro Train
  const metroTrainGroup = new THREE.Group();
  metroTrainGroup.position.set(38, 7.4, 0);
  [-7.4, 0, 7.4].forEach((cz) => {
    const coach = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.2, 6.8), metroBodyMat);
    coach.position.set(0, 1.25, cz);
    coach.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.35, 6.82), aquaMetroMat);
    stripe.position.set(0, 0.65, cz);
    const winStrip = new THREE.Mesh(new THREE.BoxGeometry(2.33, 0.75, 5.9), darkWindowMat);
    winStrip.position.set(0, 1.5, cz);
    metroTrainGroup.add(coach, stripe, winStrip);
  });
  metroComp.add(metroTrainGroup);
  metroComp.visible = false;
  cityGroup.add(metroComp);

  // 2. COASTAL ROAD & FLYOVER (x=-50, z=-58..42, elevated over sea edge)
  const coastalConst = new THREE.Group();
  for (let cz = -46; cz <= 34; cz += 20) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 3.8, 12), concretePierMat);
    p.position.set(-51, 1.9, cz);
    coastalConst.add(p);
  }
  coastalConst.add(makeTowerCrane(-47, -12, 13));
  coastalConst.visible = false;
  cityGroup.add(coastalConst);

  const coastalComp = new THREE.Group();
  const cDeck = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.7, 104), infraRoadMat);
  cDeck.position.set(-51, 4.1, -8);
  cDeck.castShadow = true;
  cDeck.receiveShadow = true;
  coastalComp.add(cDeck);
  const cSide = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.45, 104), concretePierMat);
  cSide.position.set(-51, 3.65, -8);
  coastalComp.add(cSide);
  const cDivider = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.45, 104), concretePierMat);
  cDivider.position.set(-51, 4.65, -8);
  coastalComp.add(cDivider);
  for (let cz = -52; cz <= 36; cz += 14) {
    const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 4.2, 10), concretePierMat);
    leg1.position.set(-53.4, 1.7, cz);
    const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 4.2, 10), concretePierMat);
    leg2.position.set(-48.6, 1.7, cz);
    coastalComp.add(leg1, leg2);
  }
  coastalComp.visible = false;
  cityGroup.add(coastalComp);

  // 3. ATAL SETU CABLE-STAYED SEA LINK (x=-46..-125 over Arabian Sea, z=4)
  const seaLinkConst = new THREE.Group();
  const coffer = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 2.2, 14), concretePierMat);
  coffer.position.set(-82, 0.8, 4);
  const pylonBase = new THREE.Mesh(new THREE.BoxGeometry(2.5, 12, 5.2), concretePierMat);
  pylonBase.position.set(-82, 6, 4);
  seaLinkConst.add(coffer, pylonBase, makeTowerCrane(-76, 8, 18));
  seaLinkConst.visible = false;
  cityGroup.add(seaLinkConst);

  const seaLinkComp = new THREE.Group();
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(82, 0.85, 8.2), infraRoadMat);
  bridgeDeck.position.set(-86, 4.3, 4);
  bridgeDeck.castShadow = true;
  seaLinkComp.add(bridgeDeck);
  const bridgeTrim = new THREE.Mesh(new THREE.BoxGeometry(82, 0.4, 8.8), concretePierMat);
  bridgeTrim.position.set(-86, 3.8, 4);
  seaLinkComp.add(bridgeTrim);
  [-72, -102].forEach((px) => {
    const legN = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.35, 26, 12), concretePierMat);
    legN.position.set(px, 12.5, 0.2);
    legN.rotation.x = 0.14;
    const legS = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.35, 26, 12), concretePierMat);
    legS.position.set(px, 12.5, 7.8);
    legS.rotation.x = -0.14;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 5.4), concretePierMat);
    cross.position.set(px, 21.5, 4);
    const beaconTop = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 10), new THREE.MeshBasicMaterial({ color: '#F59E0B' }));
    beaconTop.position.set(px, 25.8, 4);
    seaLinkComp.add(legN, legS, cross, beaconTop);

    // Cable stays fanning from pylon top to deck
    [-12, -7, 7, 12].forEach((dx) => {
      const start = new THREE.Vector3(px, 24.2, 4);
      const end = new THREE.Vector3(px + dx, 4.7, dx % 2 === 0 ? 0.5 : 7.5);
      const dir = end.clone().sub(start);
      const len = dir.length();
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len, 6), cableGoldMat);
      cable.position.copy(start).addScaledVector(dir, 0.5);
      cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      seaLinkComp.add(cable);
    });
  });
  seaLinkComp.visible = false;
  cityGroup.add(seaLinkComp);

  // 4. CIVIC SUPER-SPECIALTY HOSPITAL at (-17, 0, -48)
  const hospConst = new THREE.Group();
  hospConst.add(makeSiteBarriers(-17, -48, 18, 14), makeTowerCrane(-13, -44, 16));
  const hospFrame = new THREE.Mesh(
    new THREE.BoxGeometry(13, 6.5, 9),
    new THREE.MeshStandardMaterial({ color: '#94A3B8', wireframe: true })
  );
  hospFrame.position.set(-17, 3.25, -48);
  hospConst.add(hospFrame);
  hospConst.visible = false;
  cityGroup.add(hospConst);

  const hospComp = new THREE.Group();
  hospComp.position.set(-17, 0, -48);
  const hospWhite = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.42, metalness: 0.08 });
  const hospTeal = new THREE.MeshStandardMaterial({ color: '#0D9488', roughness: 0.28, metalness: 0.35 });
  const crossRed = new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.35 });
  const hospMain = new THREE.Mesh(new THREE.BoxGeometry(16, 11.5, 11), hospWhite);
  hospMain.position.y = 5.75;
  hospMain.castShadow = true;
  const hospAtrium = new THREE.Mesh(new THREE.BoxGeometry(6.5, 13.5, 4.5), hospTeal);
  hospAtrium.position.set(0, 6.75, 4.2);
  const hospBay = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 4.2), hospWhite);
  hospBay.position.set(0, 3.2, 7.2);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.0, 0.3), crossRed);
  crossV.position.set(0, 10.2, 6.55);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 0.3), crossRed);
  crossH.position.set(0, 10.2, 6.55);
  const heliPad = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.2, 20), infraRoadMat);
  heliPad.position.set(0, 11.65, -1.5);
  hospComp.add(hospMain, hospAtrium, hospBay, crossV, crossH, heliPad);
  hospComp.visible = false;
  cityGroup.add(hospComp);
  addCollider(colliders, -17, -48, 8.6, 6.2);

  // 5. WATER & SOLAR ENERGY PARK at (56, 0, -48)
  const waterConst = new THREE.Group();
  waterConst.add(makeSiteBarriers(56, -48, 17, 15), makeTowerCrane(52, -45, 14));
  waterConst.visible = false;
  cityGroup.add(waterConst);

  const waterComp = new THREE.Group();
  waterComp.position.set(56, 0, -48);
  const solarMat = new THREE.MeshStandardMaterial({ color: '#1D4ED8', roughness: 0.14, metalness: 0.82 });
  const tankMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.45, metalness: 0.2 });
  [-4.2, 4.2].forEach((tx) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 6.5, 16), concretePierMat);
    stem.position.set(tx, 3.25, -3.2);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 2.8, 3.8, 20), tankMat);
    tank.position.set(tx, 8.2, -3.2);
    tank.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.16, 8, 24), aquaMetroMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(tx, 8.8, -3.2);
    waterComp.add(stem, tank, ring);
  });
  [-5, 0, 5].forEach((sx) => {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.8, 8), concretePierMat);
    stand.position.set(sx, 0.9, 3.8);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 2.6), solarMat);
    panel.position.set(sx, 1.9, 3.8);
    panel.rotation.x = 0.42;
    waterComp.add(stand, panel);
  });
  waterComp.visible = false;
  cityGroup.add(waterComp);
  addCollider(colliders, 56, -48, 8.6, 7.6);

  // 6. IT & INDUSTRIAL INNOVATION HUB at (56, 0, 20)
  const itConst = new THREE.Group();
  itConst.add(makeSiteBarriers(56, 20, 15, 15), makeTowerCrane(51, 23, 21));
  const itCore = new THREE.Mesh(new THREE.BoxGeometry(8, 12, 8), concretePierMat);
  itCore.position.set(56, 6, 20);
  itConst.add(itCore);
  itConst.visible = false;
  cityGroup.add(itConst);

  const itComp = new THREE.Group();
  itComp.position.set(56, 0, 20);
  const techGlassMat = new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.12, metalness: 0.85 });
  const towerA = new THREE.Mesh(new THREE.BoxGeometry(6.8, 21, 6.8), techGlassMat);
  towerA.position.set(-3.4, 10.5, -2.5);
  towerA.castShadow = true;
  const towerB = new THREE.Mesh(new THREE.BoxGeometry(6.5, 16, 6.5), techGlassMat);
  towerB.position.set(3.6, 8, 3.2);
  towerB.castShadow = true;
  const skyBridge = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.2, 3.2), metroBodyMat);
  skyBridge.position.set(0.1, 12.2, 0.4);
  const crownRing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 7.2), cableGoldMat);
  crownRing.position.set(-3.4, 21.2, -2.5);
  itComp.add(towerA, towerB, skyBridge, crownRing);
  itComp.visible = false;
  cityGroup.add(itComp);
  addCollider(colliders, 56, 20, 8.2, 8.2);

  const infrastructureNodes: Record<InfrastructureProjectId, InfraNodePair> = {
    metro_corridor: { construction: metroConst, completed: metroComp, status: 'planned' },
    coastal_road: { construction: coastalConst, completed: coastalComp, status: 'planned' },
    sea_link: { construction: seaLinkConst, completed: seaLinkComp, status: 'planned' },
    civic_hospital: { construction: hospConst, completed: hospComp, status: 'planned' },
    water_solar_grid: { construction: waterConst, completed: waterComp, status: 'planned' },
    it_industrial_hub: { construction: itConst, completed: itComp, status: 'planned' },
  };

  clickableMeshes.push(viaduct, bridgeDeck, hospMain, itComp, waterComp, coastalComp);

  const setCompoundSecurityVisuals = (
    residenceGatesClosed: boolean,
    hqGatesClosed: boolean,
    cctvActive: boolean
  ) => {
    resGatePivot.rotation.y = residenceGatesClosed ? 0 : -Math.PI * 0.48;
    hqGatePivot.rotation.y = hqGatesClosed ? 0 : -Math.PI * 0.48;
    cctvLedMats.forEach((m) => m.color.set(cctvActive ? '#22C55E' : '#EF4444'));
  };

  const setNightLightingFactor = (nightFactor: number) => {
    bulbMat.emissiveIntensity = 0.42 + nightFactor * 3.1;
    warmGlassMat.emissiveIntensity = 0.25 + nightFactor * 1.9;
    const winIntensity = 0.04 + nightFactor * 1.65;
    for (let i = 0; i < facadeEmissiveMats.length; i++) {
      facadeEmissiveMats[i].emissiveIntensity = winIntensity;
    }
  };

  return {
    cityGroup,
    colliders,
    zones,
    clickableMeshes,
    partyBannerMat,
    partyTrimMat,
    seaMaterial: seaMat,
    seaUniforms,
    infrastructureNodes,
    metroTrainGroup,
    setCompoundSecurityVisuals,
    setNightLightingFactor,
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

export interface LivingBungalowBuildResult {
  bungalowGroup: THREE.Group;
  colliders: BuildingCollider[];
  zones: InteractiveZonePoint[];
  clickableMeshes: THREE.Object3D[];
}

export function buildLivingBungalowInterior(
  maxAniso: number,
  primaryColor: string,
  partyShortName: string
): LivingBungalowBuildResult {
  const bungalowGroup = new THREE.Group();
  const colliders: BuildingCollider[] = [];
  const zones: InteractiveZonePoint[] = [];
  const clickableMeshes: THREE.Object3D[] = [];

  const marbleTex = createMarbleTileTexture(maxAniso);
  const woodParquetTex = createWoodParquetTexture(maxAniso);
  const rugTex = createPersianRugTexture(maxAniso, primaryColor);
  const wallMapTex = createMaharashtraWallMapTexture(maxAniso, partyShortName);

  // Luxury Base Floor (Veined Cream Italian Marble) + Parquet Lounge Zones
  const mainFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 32),
    new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.24, metalness: 0.06 })
  );
  mainFloor.rotation.x = -Math.PI / 2;
  mainFloor.receiveShadow = true;
  bungalowGroup.add(mainFloor);

  const studyWoodFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 12),
    new THREE.MeshStandardMaterial({ map: woodParquetTex, roughness: 0.38, metalness: 0.05 })
  );
  studyWoodFloor.rotation.x = -Math.PI / 2;
  studyWoodFloor.position.set(-13, 0.015, -9);
  studyWoodFloor.receiveShadow = true;
  bungalowGroup.add(studyWoodFloor);

  const bedroomWoodFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 12),
    new THREE.MeshStandardMaterial({ map: woodParquetTex, roughness: 0.38, metalness: 0.05 })
  );
  bedroomWoodFloor.rotation.x = -Math.PI / 2;
  bedroomWoodFloor.position.set(13, 0.015, -9);
  bedroomWoodFloor.receiveShadow = true;
  bungalowGroup.add(bedroomWoodFloor);

  // Materials (Warm Luxury Coastal Residence Palette)
  const warmWallMat = new THREE.MeshStandardMaterial({ color: '#EFE8DC', roughness: 0.72 });
  const wainscotingMat = new THREE.MeshStandardMaterial({ color: '#5A3A24', roughness: 0.45, metalness: 0.08 });
  const teakMat = new THREE.MeshStandardMaterial({ color: '#4B2E1B', roughness: 0.42, metalness: 0.06 });
  const creamVelvetMat = new THREE.MeshStandardMaterial({ color: '#F5EFE6', roughness: 0.85 });
  const accentVelvetMat = new THREE.MeshStandardMaterial({ color: primaryColor, roughness: 0.75 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.22, metalness: 0.88 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: '#FEF3C7',
    emissive: '#FBBF24',
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#BAE6FD',
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.42,
  });
  const plantLeafMat = new THREE.MeshStandardMaterial({ color: '#2D6A4F', roughness: 0.75 });

  // Warm Interior Lighting (Non-shadow-casting so GPU/mobile stays 60fps smooth!)
  const livingWarmLight = new THREE.PointLight('#FFE8C2', 1.6, 36, 1.4);
  livingWarmLight.position.set(-2, 4.8, 0);
  const studyLight = new THREE.PointLight('#FDE68A', 1.1, 22, 1.5);
  studyLight.position.set(-12, 4.4, -9);
  const masterLight = new THREE.PointLight('#FED7AA', 1.1, 22, 1.5);
  masterLight.position.set(12, 4.4, -9);
  bungalowGroup.add(livingWarmLight, studyLight, masterLight);

  // Architectural Outer Walls with Wooden Wainscoting Baseboard
  const addWall = (x: number, z: number, w: number, h: number, d: number, collider = true) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), warmWallMat);
    wall.position.set(x, h / 2, z);
    wall.receiveShadow = true;
    wall.castShadow = true;
    bungalowGroup.add(wall);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.95, d + 0.04), wainscotingMat);
    trim.position.set(x, 0.48, z);
    bungalowGroup.add(trim);

    if (collider) addCollider(colliders, x, z, w / 2, d / 2);
  };

  addWall(0, -15.6, 42, 5.2, 0.6); // North Wall
  addWall(20.6, 0, 0.6, 5.2, 31.5); // East Wall
  addWall(-11, 15.6, 20, 5.2, 0.6); // South-West Wall
  addWall(11, 15.6, 20, 5.2, 0.6); // South-East Wall (leaves grand foyer doorway at x=0, z=15.6)

  // West Wall features Panoramic Arabian Sea Veranda Windows!
  addWall(-20.6, -11, 0.6, 5.2, 9.5);
  addWall(-20.6, 11, 0.6, 5.2, 9.5);
  const seaWindowBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 4.5),
    new THREE.MeshBasicMaterial({ color: '#38BDF8' })
  );
  seaWindowBackdrop.rotation.y = Math.PI / 2;
  seaWindowBackdrop.position.set(-22.2, 2.5, 0);
  bungalowGroup.add(seaWindowBackdrop);
  // Veranda French glass panes & balustrade rail
  const westGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.8, 12.6), glassMat);
  westGlass.position.set(-20.4, 2.5, 0);
  bungalowGroup.add(westGlass);
  addCollider(colliders, -20.6, 0, 0.5, 15.8);

  // Subtle interior room archway columns (wide walk-through openings)
  [-6.5, 6.5].forEach((px) => {
    const colN = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 5.2, 12), warmWallMat);
    colN.position.set(px, 2.6, -3.5);
    bungalowGroup.add(colN);
    addCollider(colliders, px, -3.5, 0.4, 0.4);
  });

  // 1. GRAND LIVING LOUNGE & CHANDELIER (Center-West: -4, 0)
  const mainRug = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 6.4),
    new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.9 })
  );
  mainRug.rotation.x = -Math.PI / 2;
  mainRug.position.set(-3.5, 0.025, 0);
  bungalowGroup.add(mainRug);

  // Plush L-Shaped Velvet Sofa + Cushions
  const sofaBase1 = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.52, 1.35), creamVelvetMat);
  sofaBase1.position.set(-3.5, 0.26, -2.1);
  sofaBase1.castShadow = true;
  const sofaBack1 = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.65, 0.32), creamVelvetMat);
  sofaBack1.position.set(-3.5, 0.68, -2.65);
  const sofaBase2 = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.52, 3.8), creamVelvetMat);
  sofaBase2.position.set(-6.2, 0.26, -0.4);
  sofaBase2.castShadow = true;
  const sofaBack2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.65, 3.8), creamVelvetMat);
  sofaBack2.position.set(-6.75, 0.68, -0.4);
  bungalowGroup.add(sofaBase1, sofaBack1, sofaBase2, sofaBack2);
  addCollider(colliders, -3.5, -2.1, 2.4, 0.75);
  addCollider(colliders, -6.2, -0.4, 0.75, 1.9);

  [-4.9, -3.5, -2.1].forEach((cx) => {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.22), accentVelvetMat);
    cushion.position.set(cx, 0.72, -2.36);
    cushion.rotation.x = -0.18;
    bungalowGroup.add(cushion);
  });

  // Brass & Glass Coffee Table with Chai Pot Service
  const coffeeBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.38, 1.25), teakMat);
  coffeeBase.position.set(-3.1, 0.2, 0.15);
  const coffeeGlass = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.06, 1.38), glassMat);
  coffeeGlass.position.set(-3.1, 0.44, 0.15);
  const teaTray = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.04, 16), brassMat);
  teaTray.position.set(-3.1, 0.49, 0.15);
  const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), brassMat);
  teapot.position.set(-3.18, 0.62, 0.15);
  bungalowGroup.add(coffeeBase, coffeeGlass, teaTray, teapot);
  addCollider(colliders, -3.1, 0.15, 1.2, 0.7);

  // Two Upholstered Armchairs facing Sofa
  [-1.2, 0.1].forEach((ax) => {
    const chair = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.58, 1.1), creamVelvetMat);
    chair.position.set(ax, 0.29, 1.85);
    const cBack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.24), creamVelvetMat);
    cBack.position.set(ax, 0.68, 2.3);
    bungalowGroup.add(chair, cBack);
    addCollider(colliders, ax, 1.95, 0.65, 0.65);
  });

  // Hanging Brass & Crystal Chandelier above Living Lounge
  const chandRod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8), brassMat);
  chandRod.position.set(-3.1, 4.75, -0.2);
  const chandRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 24), brassMat);
  chandRing.rotation.x = Math.PI / 2;
  chandRing.position.set(-3.1, 4.1, -0.2);
  bungalowGroup.add(chandRod, chandRing);
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), lampGlowMat);
    bulb.position.set(-3.1 + Math.cos(a) * 0.95, 4.22, -0.2 + Math.sin(a) * 0.95);
    bungalowGroup.add(bulb);
  }

  // Indoor Brass Planters with Lush Potted Plants
  [
    [-17.5, -4.5],
    [-17.5, 4.5],
    [-4.8, 13.8],
    [4.8, 13.8],
  ].forEach(([px, pz]) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.34, 0.75, 12), brassMat);
    pot.position.set(px, 0.375, pz);
    const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), plantLeafMat);
    foliage.position.set(px, 1.35, pz);
    bungalowGroup.add(pot, foliage);
  });

  // Interactive Living Lounge Zone (Chai / Comms / Summoned Leader Seating Area)
  const loungeBeacon = createBeaconRing('#F59E0B');
  loungeBeacon.position.set(-3.2, 0.04, 3.8);
  bungalowGroup.add(loungeBeacon);
  clickableMeshes.push(coffeeBase, sofaBase1, loungeBeacon);
  zones.push({
    id: 'bungalow_lounge',
    position: new THREE.Vector3(-3.2, 0, 3.8),
    radius: 3.2,
    label: 'Living Lounge & Chai Area',
    subtitle: 'Check Leader Messages, Social Media & Host Visiting Party Leaders',
    actionType: 'open_comms',
    roomName: 'Main Living Lounge',
  });

  // 2. EXECUTIVE STUDY & MAHARASHTRA LIBRARY (North-West: -13, -10)
  const studyDesk = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.86, 1.7), teakMat);
  studyDesk.position.set(-13, 0.43, -10.5);
  studyDesk.castShadow = true;
  const deskLamp = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.3, 12), lampGlowMat);
  deskLamp.position.set(-11.6, 1.25, -10.5);
  const monitor = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.65, 0.08),
    new THREE.MeshStandardMaterial({ color: '#0F172A', emissive: '#38BDF8', emissiveIntensity: 0.3 })
  );
  monitor.position.set(-13, 1.22, -10.9);
  const bookshelf = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.4, 0.75), teakMat);
  bookshelf.position.set(-13, 1.7, -14.8);
  const mapBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 2.7),
    new THREE.MeshBasicMaterial({ map: wallMapTex })
  );
  mapBoard.position.set(0, 2.75, -15.2);
  bungalowGroup.add(studyDesk, deskLamp, monitor, bookshelf, mapBoard);
  addCollider(colliders, -13, -10.5, 2.0, 0.95);
  addCollider(colliders, -13, -14.8, 3.3, 0.5);

  const studyBeacon = createBeaconRing('#3B82F6');
  studyBeacon.position.set(-13, 0.04, -7.8);
  bungalowGroup.add(studyBeacon);
  clickableMeshes.push(studyDesk, mapBoard, studyBeacon);
  zones.push({
    id: 'bungalow_study',
    position: new THREE.Vector3(-13, 0, -7.8),
    radius: 3.1,
    label: 'Private Study & Strategy Desk',
    subtitle: 'Manage Party Leaders, Cabinet & State Governance',
    actionType: 'open_party',
    roomName: 'Private Executive Study',
  });

  // 3. MASTER BEDROOM SUITE (North-East: 13, -10)
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.55, 4.4), teakMat);
  bedFrame.position.set(13, 0.275, -11.5);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.35, 4.1), creamVelvetMat);
  mattress.position.set(13, 0.68, -11.4);
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(3.9, 1.8, 0.28), accentVelvetMat);
  headboard.position.set(13, 1.1, -13.7);
  const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.5, 4.8), teakMat);
  wardrobe.position.set(19.6, 1.75, -10.2);
  [-10.6, 15.4].forEach((nx) => {
    const nightTable = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 0.8), teakMat);
    nightTable.position.set(nx > 0 ? 15.6 : 10.4, 0.35, -13.1);
    const nLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.38, 12), lampGlowMat);
    nLamp.position.set(nx > 0 ? 15.6 : 10.4, 0.92, -13.1);
    bungalowGroup.add(nightTable, nLamp);
  });
  bungalowGroup.add(bedFrame, mattress, headboard, wardrobe);
  addCollider(colliders, 13, -11.5, 2.0, 2.3);
  addCollider(colliders, 19.6, -10.2, 0.65, 2.5);

  // 4. FORMAL DINING & CONSULTATION WING (South-East: 11.5, 6.2)
  const diningRug = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 5.2),
    new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.9 })
  );
  diningRug.rotation.x = -Math.PI / 2;
  diningRug.position.set(11.5, 0.025, 6.2);
  const diningTable = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.88, 2.0), teakMat);
  diningTable.position.set(11.5, 0.44, 6.2);
  diningTable.castShadow = true;
  const centerpiece = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.24, 0.26, 12), brassMat);
  centerpiece.position.set(11.5, 0.98, 6.2);
  bungalowGroup.add(diningRug, diningTable, centerpiece);
  addCollider(colliders, 11.5, 6.2, 2.4, 1.1);

  for (let s = -1; s <= 1; s++) {
    [-1.4, 1.4].forEach((dz) => {
      const chair = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.95, 0.65), creamVelvetMat);
      chair.position.set(11.5 + s * 1.35, 0.475, 6.2 + dz);
      bungalowGroup.add(chair);
    });
  }

  const diningBeacon = createBeaconRing('#0EA5E9');
  diningBeacon.position.set(11.5, 0.04, 2.8);
  bungalowGroup.add(diningBeacon);
  clickableMeshes.push(diningTable, diningBeacon);
  zones.push({
    id: 'bungalow_dining',
    position: new THREE.Vector3(11.5, 0, 2.8),
    radius: 3.1,
    label: 'Bungalow Consultation Dining',
    subtitle: 'Alliance Talks, CM Cabinet & Coalition Strategy',
    actionType: 'open_alliance',
    roomName: 'Formal Dining & Consultation Hall',
  });

  // 5. MAIN FOYER EXIT DOOR TO MUMBAI DRIVEWAY (South-Center: 0, 14.0)
  const exitBeacon = createBeaconRing('#22C55E');
  exitBeacon.position.set(0, 0.05, 14.0);
  bungalowGroup.add(exitBeacon);
  clickableMeshes.push(exitBeacon);
  zones.push({
    id: 'bungalow_exit_door',
    position: new THREE.Vector3(0, 0, 14.0),
    radius: 3.2,
    label: 'Step Out to Bungalow Driveway',
    subtitle: 'Exit onto Marine Drive & Mumbai Civic District (E)',
    actionType: 'exit_bungalow',
    roomName: 'Grand Residence Foyer',
  });

  return { bungalowGroup, colliders, zones, clickableMeshes };
}
