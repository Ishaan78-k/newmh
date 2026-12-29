import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GraphicsQuality, TimeOfDayMode } from '../types/game';
import { createSoftParticleTexture } from './textures';

export interface SkySystem {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uZenithColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uGroundColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uCloudColor: { value: THREE.Color };
    uNightFactor: { value: number };
  };
  envMapDay: THREE.Texture;
  envMapSunset: THREE.Texture;
  envMapNight: THREE.Texture;
  setMode: (mode: TimeOfDayMode, scene: THREE.Scene) => void;
  update: (elapsed: number, cameraPos: THREE.Vector3) => void;
  dispose: () => void;
}

const SKY_VERT = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const SKY_FRAG = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uZenithColor;
uniform vec3 uHorizonColor;
uniform vec3 uGroundColor;
uniform vec3 uSunColor;
uniform vec3 uCloudColor;
uniform float uNightFactor;

varying vec3 vWorldDir;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float val = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    val += amp * noise2(p);
    p *= 2.03;
    amp *= 0.5;
  }
  return val;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  vec3 sunDir = normalize(uSunDir);

  float h = clamp(dir.y, 0.0, 1.0);
  float grad = pow(h, 0.52);
  vec3 col = mix(uHorizonColor, uZenithColor, grad);

  if (dir.y < 0.0) {
    col = mix(uHorizonColor, uGroundColor, clamp(-dir.y * 2.8, 0.0, 1.0));
  }

  // Rayleigh / Mie solar scattering halo + crisp HDR solar disc
  float sunCos = max(dot(dir, sunDir), 0.0);
  float mieGlow = pow(sunCos, 6.0) * 0.42 + pow(sunCos, 42.0) * 0.65;
  float sunDisc = smoothstep(0.9985, 0.9996, sunCos) * (1.0 - uNightFactor * 0.55);
  col += uSunColor * (mieGlow * (1.0 - uNightFactor * 0.45) + sunDisc * 3.8);

  // Horizon atmospheric warm band over Arabian Sea
  float horizonBand = exp(-abs(dir.y) * 9.5);
  col += uSunColor * horizonBand * 0.14 * (1.0 - uNightFactor * 0.72);

  // Procedural drifting fBM clouds above horizon
  if (dir.y > 0.03) {
    vec2 cloudUv = dir.xz / (dir.y + 0.18) * 1.15 + vec2(uTime * 0.012, uTime * 0.004);
    float c1 = fbm(cloudUv);
    float c2 = fbm(cloudUv * 2.1 - vec2(uTime * 0.008, 0.0));
    float density = smoothstep(0.46, 0.78, c1 * 0.72 + c2 * 0.28);
    float cloudFade = smoothstep(0.03, 0.24, dir.y);
    float rimLight = pow(sunCos, 4.0) * 0.65;
    vec3 cloudShade = mix(uCloudColor * 0.84, uCloudColor + uSunColor * (0.35 + rimLight), 0.45 + 0.55 * sunCos);
    col = mix(col, cloudShade, density * cloudFade * (0.68 - uNightFactor * 0.36));
  }

  // Twinkling night stars over Mumbai skyline
  if (uNightFactor > 0.05 && dir.y > 0.05) {
    vec2 starGrid = floor(dir.xz / (dir.y + 0.25) * 90.0);
    float rnd = hash21(starGrid);
    if (rnd > 0.986) {
      float twinkle = 0.65 + 0.35 * sin(uTime * (2.5 + rnd * 4.0) + rnd * 30.0);
      float starAlpha = smoothstep(0.05, 0.28, dir.y) * uNightFactor * twinkle;
      col += vec3(0.88, 0.93, 1.0) * starAlpha * 1.65;
    }
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

export function createSkySystem(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  isSoftwareGl: boolean
): SkySystem {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.55, 0.68, 0.42).normalize() },
    uZenithColor: { value: new THREE.Color('#2B6CB0') },
    uHorizonColor: { value: new THREE.Color('#CBE0F5') },
    uGroundColor: { value: new THREE.Color('#6E7A85') },
    uSunColor: { value: new THREE.Color('#FFF2CC') },
    uCloudColor: { value: new THREE.Color('#FFFFFF') },
    uNightFactor: { value: 0.0 },
  };

  const skyGeo = new THREE.SphereGeometry(380, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(skyGeo, skyMat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  scene.add(mesh);

  // Bake crisp HDR-style PMREM environment reflections per lighting mood
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const bakeEnv = (zenith: string, horizon: string, ground: string, sunHex: string, sunDir: THREE.Vector3, night: number) => {
    if (isSoftwareGl) {
      // Lightweight fallback using RoomEnvironment on software WebGL
      return pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    }
    const envScene = new THREE.Scene();
    const envMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: {
        uTime: { value: 12.0 },
        uSunDir: { value: sunDir.clone().normalize() },
        uZenithColor: { value: new THREE.Color(zenith) },
        uHorizonColor: { value: new THREE.Color(horizon) },
        uGroundColor: { value: new THREE.Color(ground) },
        uSunColor: { value: new THREE.Color(sunHex) },
        uCloudColor: { value: new THREE.Color(night > 0.7 ? '#1E293B' : '#FFFFFF') },
        uNightFactor: { value: night },
      },
      side: THREE.BackSide,
      depthWrite: false,
    });
    const envDome = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), envMat);
    envScene.add(envDome);
    // Subtle studio floor bounce so undersides of cars/chrome have clean metallic read
    const groundCard = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshBasicMaterial({ color: ground })
    );
    groundCard.rotation.x = -Math.PI / 2;
    groundCard.position.y = -12;
    envScene.add(groundCard);

    const rt = pmrem.fromScene(envScene, 0.025);
    envDome.geometry.dispose();
    envMat.dispose();
    groundCard.geometry.dispose();
    (groundCard.material as THREE.Material).dispose();
    return rt.texture;
  };

  const envMapDay = bakeEnv('#2B6CB0', '#CBE0F5', '#5C646B', '#FFF2CC', new THREE.Vector3(0.55, 0.68, 0.42), 0.0);
  const envMapSunset = bakeEnv('#1E3A5F', '#F48A5A', '#3D3540', '#FFB366', new THREE.Vector3(-0.78, 0.24, 0.56), 0.22);
  const envMapNight = bakeEnv('#050B18', '#14243D', '#0B0F1A', '#93C5FD', new THREE.Vector3(-0.4, 0.62, -0.35), 1.0);
  pmrem.dispose();

  const setMode = (mode: TimeOfDayMode, targetScene: THREE.Scene) => {
    if (mode === 'day') {
      uniforms.uZenithColor.value.set('#2B6CB0');
      uniforms.uHorizonColor.value.set('#CBE0F5');
      uniforms.uGroundColor.value.set('#6E7A85');
      uniforms.uSunColor.value.set('#FFF2CC');
      uniforms.uCloudColor.value.set('#FFFFFF');
      uniforms.uSunDir.value.set(0.55, 0.68, 0.42).normalize();
      uniforms.uNightFactor.value = 0.0;
      targetScene.environment = envMapDay;
      targetScene.environmentIntensity = 0.92;
    } else if (mode === 'sunset') {
      uniforms.uZenithColor.value.set('#1E3A5F');
      uniforms.uHorizonColor.value.set('#F48A5A');
      uniforms.uGroundColor.value.set('#40303B');
      uniforms.uSunColor.value.set('#FFB366');
      uniforms.uCloudColor.value.set('#FED7AA');
      uniforms.uSunDir.value.set(-0.78, 0.24, 0.56).normalize();
      uniforms.uNightFactor.value = 0.24;
      targetScene.environment = envMapSunset;
      targetScene.environmentIntensity = 0.85;
    } else {
      uniforms.uZenithColor.value.set('#050B18');
      uniforms.uHorizonColor.value.set('#14243D');
      uniforms.uGroundColor.value.set('#090D16');
      uniforms.uSunColor.value.set('#93C5FD');
      uniforms.uCloudColor.value.set('#1E293B');
      uniforms.uSunDir.value.set(-0.4, 0.62, -0.35).normalize();
      uniforms.uNightFactor.value = 1.0;
      targetScene.environment = envMapNight;
      targetScene.environmentIntensity = 0.65;
    }
  };

  setMode('day', scene);

  return {
    mesh,
    uniforms,
    envMapDay,
    envMapSunset,
    envMapNight,
    setMode,
    update: (elapsed: number, cameraPos: THREE.Vector3) => {
      uniforms.uTime.value = elapsed;
      mesh.position.copy(cameraPos);
    },
    dispose: () => {
      skyGeo.dispose();
      skyMat.dispose();
      envMapDay.dispose();
      if (envMapSunset !== envMapDay) envMapSunset.dispose();
      if (envMapNight !== envMapDay) envMapNight.dispose();
    },
  };
}

// =========================================================================
// POST-PROCESSING: BLOOM + VELOCITY MOTION BLUR + COLOR GRADING + VIGNETTE
// =========================================================================

const MotionBlurColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uMotionAmount: { value: 0.0 },
    uMotionDir: { value: new THREE.Vector2(0, 0) },
    uContrast: { value: 1.06 },
    uSaturation: { value: 1.08 },
    uTint: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
    uLift: { value: new THREE.Vector3(0.0, 0.0, 0.0) },
    uVignette: { value: 0.22 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uMotionAmount;
    uniform vec2 uMotionDir;
    uniform float uContrast;
    uniform float uSaturation;
    uniform vec3 uTint;
    uniform vec3 uLift;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec2 centered = vUv - vec2(0.5);
      float dist = length(centered);

      // Subtle velocity/radial motion blur during high-speed driving or camera whip
      vec3 col;
      if (uMotionAmount > 0.001) {
        vec2 blurVec = normalize(centered + vec2(0.0001)) * (uMotionAmount * dist * 0.022)
                     + uMotionDir * (uMotionAmount * 0.008);
        col  = texture2D(tDiffuse, vUv - blurVec * 1.5).rgb * 0.14;
        col += texture2D(tDiffuse, vUv - blurVec * 0.75).rgb * 0.22;
        col += texture2D(tDiffuse, vUv).rgb * 0.28;
        col += texture2D(tDiffuse, vUv + blurVec * 0.75).rgb * 0.22;
        col += texture2D(tDiffuse, vUv + blurVec * 1.5).rgb * 0.14;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // Cinematic Color Grading (linear space before OutputPass tone mapping)
      col = max(vec3(0.0), col + uLift);
      col *= uTint;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col = pow(max(vec3(0.0), col), vec3(1.0 / uContrast));

      // Gentle optical vignette
      float vig = smoothstep(0.95, 0.36, dist);
      col *= mix(1.0 - uVignette, 1.0, vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export interface PostProcessingPipeline {
  enabled: boolean;
  setSize: (w: number, h: number) => void;
  setQuality: (quality: GraphicsQuality, isSoftwareGl: boolean) => void;
  setTimeOfDay: (mode: TimeOfDayMode) => void;
  updateMotion: (motionAmount: number, dirX: number, dirY: number) => void;
  render: () => void;
  dispose: () => void;
}

export function createPostProcessingPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  isSoftwareGl: boolean
): PostProcessingPipeline {
  const w = Math.max(1, width);
  const h = Math.max(1, height);

  if (isSoftwareGl) {
    return {
      enabled: false,
      setSize: () => {},
      setQuality: () => {},
      setTimeOfDay: () => {},
      updateMotion: () => {},
      render: () => renderer.render(scene, camera),
      dispose: () => {},
    };
  }

  const renderTarget = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    samples: 0,
  });
  const composer = new EffectComposer(renderer, renderTarget);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.34, 0.45, 0.92);
  composer.addPass(bloomPass);

  const gradePass = new ShaderPass(MotionBlurColorGradeShader);
  composer.addPass(gradePass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  let enabled = true;
  let currentMode: TimeOfDayMode = 'day';

  const applyMood = (mode: TimeOfDayMode) => {
    currentMode = mode;
    if (mode === 'day') {
      bloomPass.strength = 0.24;
      bloomPass.threshold = 1.05;
      bloomPass.radius = 0.38;
      gradePass.uniforms.uContrast.value = 1.04;
      gradePass.uniforms.uSaturation.value = 1.08;
      gradePass.uniforms.uTint.value.set(1.01, 1.0, 0.985);
      gradePass.uniforms.uLift.value.set(0.0, 0.0, 0.004);
      gradePass.uniforms.uVignette.value = 0.16;
    } else if (mode === 'sunset') {
      bloomPass.strength = 0.42;
      bloomPass.threshold = 0.86;
      bloomPass.radius = 0.52;
      gradePass.uniforms.uContrast.value = 1.08;
      gradePass.uniforms.uSaturation.value = 1.14;
      gradePass.uniforms.uTint.value.set(1.06, 0.97, 0.91);
      gradePass.uniforms.uLift.value.set(0.006, 0.001, 0.008);
      gradePass.uniforms.uVignette.value = 0.24;
    } else {
      bloomPass.strength = 0.56;
      bloomPass.threshold = 0.72;
      bloomPass.radius = 0.58;
      gradePass.uniforms.uContrast.value = 1.1;
      gradePass.uniforms.uSaturation.value = 1.1;
      gradePass.uniforms.uTint.value.set(0.95, 0.98, 1.06);
      gradePass.uniforms.uLift.value.set(0.0, 0.002, 0.008);
      gradePass.uniforms.uVignette.value = 0.28;
    }
  };
  applyMood('day');

  return {
    get enabled() {
      return enabled;
    },
    setSize: (nw: number, nh: number) => {
      const rw = Math.max(1, nw);
      const rh = Math.max(1, nh);
      composer.setSize(rw, rh);
      bloomPass.resolution.set(rw, rh);
    },
    setQuality: (quality: GraphicsQuality, swGl: boolean) => {
      enabled = !swGl && quality !== 'low';
      bloomPass.enabled = !swGl && (quality === 'high' || quality === 'medium');
      if (quality === 'medium') {
        bloomPass.strength *= 0.78;
      } else if (quality === 'high') {
        applyMood(currentMode);
      }
    },
    setTimeOfDay: applyMood,
    updateMotion: (motionAmount: number, dirX: number, dirY: number) => {
      gradePass.uniforms.uMotionAmount.value = THREE.MathUtils.clamp(motionAmount, 0, 1);
      gradePass.uniforms.uMotionDir.value.set(dirX, dirY);
    },
    render: () => {
      if (enabled) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    },
    dispose: () => {
      renderTarget.dispose();
      bloomPass.dispose();
      composer.dispose();
    },
  };
}

// =========================================================================
// ATMOSPHERIC PARTICLES, TIRE/EXHAUST DUST & VOLUMETRIC LIGHT SHAFTS
// =========================================================================

export interface AtmosphereVfxSystem {
  group: THREE.Group;
  setVisible: (visible: boolean) => void;
  setTimeOfDay: (mode: TimeOfDayMode) => void;
  setQuality: (quality: GraphicsQuality) => void;
  update: (
    dt: number,
    elapsed: number,
    vipPos: THREE.Vector3,
    vipSpeed: number,
    vipYaw: number,
    isDriving: boolean
  ) => void;
  dispose: () => void;
}

const VOL_SHAFT_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewDir;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const VOL_SHAFT_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vViewDir;
void main() {
  float vertFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
  float edgeFade = pow(abs(dot(vNormalW, vViewDir)), 1.6);
  float alpha = vertFade * edgeFade * uOpacity;
  gl_FragColor = vec4(uColor, alpha);
}
`;

export function createAtmosphereVfx(scene: THREE.Scene): AtmosphereVfxSystem {
  const group = new THREE.Group();
  const softTex = createSoftParticleTexture();

  // 1. Arabian Sea Spray & Coastal Mist Particles along Marine Drive
  const sprayCount = 180;
  const sprayPos = new Float32Array(sprayCount * 3);
  const spraySpeed = new Float32Array(sprayCount);
  for (let i = 0; i < sprayCount; i++) {
    sprayPos[i * 3] = -46.5 - Math.random() * 14;
    sprayPos[i * 3 + 1] = 0.5 + Math.random() * 4.5;
    sprayPos[i * 3 + 2] = -125 + Math.random() * 250;
    spraySpeed[i] = 0.5 + Math.random() * 1.1;
  }
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const sprayMat = new THREE.PointsMaterial({
    map: softTex,
    color: '#E0F2FE',
    size: 2.2,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const sprayPoints = new THREE.Points(sprayGeo, sprayMat);
  sprayPoints.frustumCulled = false;
  group.add(sprayPoints);

  // 2. Ambient Golden Dust Motes / Sunset Pollen / Night Amber Fireflies
  const moteCount = 220;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = -40 + Math.random() * 130;
    motePos[i * 3 + 1] = 1.2 + Math.random() * 14;
    motePos[i * 3 + 2] = -100 + Math.random() * 200;
    motePhase[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: softTex,
    color: '#FDE68A',
    size: 0.58,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.frustumCulled = false;
  group.add(motePoints);

  // 3. Pooled VIP Vehicle Exhaust & Tire Dust Trail
  const dustCount = 60;
  const dustPos = new Float32Array(dustCount * 3);
  const dustLife = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3 + 1] = -50;
    dustLife[i] = 0;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: softTex,
    color: '#D6D3CD',
    size: 1.55,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  group.add(dustPoints);

  let dustCursor = 0;
  let dustSpawnAccum = 0;

  // 4. Volumetric Sun / Moon God-Ray Light Shafts over Marine Drive & Civic District
  const shaftMat = new THREE.ShaderMaterial({
    vertexShader: VOL_SHAFT_VERT,
    fragmentShader: VOL_SHAFT_FRAG,
    uniforms: {
      uColor: { value: new THREE.Color('#FFE8B3') },
      uOpacity: { value: 0.085 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const shaftGeo = new THREE.CylinderGeometry(3.2, 11.5, 68, 12, 1, true);
  const shaftGroup = new THREE.Group();
  const shaftCoords: [number, number, number][] = [
    [-64, 24, -46],
    [-58, 26, 4],
    [-62, 24, 52],
    [-16, 28, -14],
  ];
  const shafts: THREE.Mesh[] = [];
  shaftCoords.forEach(([sx, sy, sz], i) => {
    const m = new THREE.Mesh(shaftGeo, shaftMat);
    m.position.set(sx, sy, sz);
    m.rotation.z = -0.52;
    m.rotation.x = 0.22 + (i % 2) * 0.08;
    shafts.push(m);
    shaftGroup.add(m);
  });
  group.add(shaftGroup);

  // 5. Marine Drive Queen's Necklace Warm Volumetric Lamp Halos (glow richly at Sunset/Night)
  const lampConeGeo = new THREE.ConeGeometry(2.6, 5.2, 10, 1, true);
  const lampConeMat = new THREE.ShaderMaterial({
    vertexShader: VOL_SHAFT_VERT,
    fragmentShader: VOL_SHAFT_FRAG,
    uniforms: {
      uColor: { value: new THREE.Color('#FBBF24') },
      uOpacity: { value: 0.0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const lampConeGroup = new THREE.Group();
  for (let z = -100; z <= 100; z += 20) {
    const cone = new THREE.Mesh(lampConeGeo, lampConeMat);
    cone.position.set(-39.22, 2.38, z);
    lampConeGroup.add(cone);
  }
  group.add(lampConeGroup);

  scene.add(group);

  const setTimeOfDay = (mode: TimeOfDayMode) => {
    if (mode === 'day') {
      shaftMat.uniforms.uColor.value.set('#FFF2CC');
      shaftMat.uniforms.uOpacity.value = 0.065;
      shafts.forEach((s) => { s.rotation.z = -0.5; s.rotation.x = 0.2; });
      lampConeMat.uniforms.uOpacity.value = 0.0;
      moteMat.color.set('#FEF3C7');
      moteMat.opacity = 0.36;
      sprayMat.color.set('#E0F2FE');
      sprayMat.opacity = 0.28;
    } else if (mode === 'sunset') {
      shaftMat.uniforms.uColor.value.set('#FFB366');
      shaftMat.uniforms.uOpacity.value = 0.14;
      shafts.forEach((s) => { s.rotation.z = 0.88; s.rotation.x = -0.18; });
      lampConeMat.uniforms.uOpacity.value = 0.14;
      moteMat.color.set('#FDBA74');
      moteMat.opacity = 0.56;
      sprayMat.color.set('#FED7AA');
      sprayMat.opacity = 0.34;
    } else {
      shaftMat.uniforms.uColor.value.set('#93C5FD');
      shaftMat.uniforms.uOpacity.value = 0.05;
      shafts.forEach((s) => { s.rotation.z = 0.32; s.rotation.x = 0.26; });
      lampConeMat.uniforms.uOpacity.value = 0.24;
      moteMat.color.set('#FBBF24');
      moteMat.opacity = 0.48;
      sprayMat.color.set('#93C5FD');
      sprayMat.opacity = 0.18;
    }
  };

  setTimeOfDay('day');

  return {
    group,
    setVisible: (visible: boolean) => {
      group.visible = visible;
    },
    setTimeOfDay,
    setQuality: (quality: GraphicsQuality) => {
      shaftGroup.visible = quality !== 'low';
      motePoints.visible = quality !== 'low';
      sprayPoints.visible = quality !== 'low';
      lampConeGroup.visible = quality !== 'low';
    },
    update: (dt, elapsed, vipPos, vipSpeed, vipYaw, isDriving) => {
      if (!group.visible) return;

      // Update sea spray drift
      const sArr = sprayGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < sprayCount; i++) {
        const idx = i * 3;
        sArr[idx] += dt * spraySpeed[i] * 1.4;
        sArr[idx + 1] += Math.sin(elapsed * 1.8 + i) * dt * 0.45;
        if (sArr[idx] > -43.5) {
          sArr[idx] = -58 - (i % 7) * 1.2;
          sArr[idx + 1] = 0.4 + (i % 5) * 0.55;
        }
      }
      sprayGeo.attributes.position.needsUpdate = true;

      // Gentle float on golden dust motes
      const mArr = moteGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < moteCount; i++) {
        const idx = i * 3;
        mArr[idx + 1] += Math.sin(elapsed * 0.9 + motePhase[i]) * dt * 0.28;
        mArr[idx] += Math.cos(elapsed * 0.4 + motePhase[i]) * dt * 0.16;
      }
      moteGeo.attributes.position.needsUpdate = true;

      // Spawn exhaust / tire dust behind moving VIP car
      const dArr = dustGeo.attributes.position.array as Float32Array;
      if (isDriving && Math.abs(vipSpeed) > 3.5) {
        dustSpawnAccum += dt * Math.min(28, Math.abs(vipSpeed) * 1.6);
        while (dustSpawnAccum >= 1) {
          dustSpawnAccum -= 1;
          const idx = dustCursor * 3;
          const backX = -Math.sin(vipYaw) * 2.45;
          const backZ = -Math.cos(vipYaw) * 2.45;
          const sideX = Math.cos(vipYaw) * ((dustCursor % 2 === 0 ? 1 : -1) * 0.72);
          const sideZ = -Math.sin(vipYaw) * ((dustCursor % 2 === 0 ? 1 : -1) * 0.72);
          dArr[idx] = vipPos.x + backX + sideX + (Math.random() - 0.5) * 0.25;
          dArr[idx + 1] = 0.25 + Math.random() * 0.2;
          dArr[idx + 2] = vipPos.z + backZ + sideZ + (Math.random() - 0.5) * 0.25;
          dustLife[dustCursor] = 0.85;
          dustCursor = (dustCursor + 1) % dustCount;
        }
      }
      for (let i = 0; i < dustCount; i++) {
        if (dustLife[i] > 0) {
          dustLife[i] -= dt;
          const idx = i * 3;
          dArr[idx + 1] += dt * 0.85;
          if (dustLife[i] <= 0) dArr[idx + 1] = -50;
        }
      }
      dustGeo.attributes.position.needsUpdate = true;
    },
    dispose: () => {
      softTex.dispose();
      sprayGeo.dispose();
      sprayMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      shaftGeo.dispose();
      shaftMat.dispose();
      lampConeGeo.dispose();
      lampConeMat.dispose();
    },
  };
}
