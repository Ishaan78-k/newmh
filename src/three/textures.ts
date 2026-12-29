import * as THREE from 'three';

function setupCanvasTexture(canvas: HTMLCanvasElement, maxAniso: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

export function createAsphaltTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#252932';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle aggregate grain
  for (let i = 0; i < 1600; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Center dashed divider
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(124, 16, 8, 84);
  ctx.fillRect(124, 148, 8, 84);

  // Road edges
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(10, 0, 4, 256);
  ctx.fillRect(242, 0, 4, 256);

  return setupCanvasTexture(canvas, maxAniso, 1, 1);
}

export function createPavementTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#B8B0A2';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(71, 65, 58, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  return setupCanvasTexture(canvas, maxAniso, 8, 8);
}

export function createFacadeTexture(
  baseColor: string,
  windowColor: string,
  trimColor: string,
  rows: number,
  cols: number,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  const cellW = 256 / cols;
  const cellH = 256 / rows;

  for (let r = 0; r < rows; r++) {
    // Floor cornice line
    ctx.fillStyle = trimColor;
    ctx.fillRect(0, r * cellH, 256, 3);

    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + cellW * 0.22;
      const wy = r * cellH + cellH * 0.22;
      const ww = cellW * 0.56;
      const wh = cellH * 0.58;

      ctx.fillStyle = windowColor;
      ctx.fillRect(wx, wy, ww, wh);

      // Subtle glass reflection diagonal
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(wx + 2, wy + 2, ww * 0.35, wh - 4);
    }
  }

  return setupCanvasTexture(canvas, maxAniso, 1, 1);
}

export function createPartyBannerTexture(
  shortName: string,
  fullName: string,
  primaryColor: string,
  secondaryColor: string,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 160);
  grad.addColorStop(0, primaryColor);
  grad.addColorStop(1, secondaryColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(14, 14, 484, 132);

  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 476, 124);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(shortName.toUpperCase(), 256, 76);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 18px sans-serif';
  const clipped = fullName.length > 38 ? fullName.slice(0, 36) + '…' : fullName;
  ctx.fillText(clipped, 256, 114);

  return setupCanvasTexture(canvas, maxAniso, 1, 1);
}

export function createLandmarkSignTexture(title: string, subtitle: string, accent: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 118, 512, 10);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 62);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 18px sans-serif';
  ctx.fillText(subtitle, 256, 96);

  return setupCanvasTexture(canvas, maxAniso, 1, 1);
}

export function createWarRoomScreenTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070E1A';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  for (let x = 0; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  ctx.fillStyle = '#F59E0B';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('MAHARASHTRA ELECTION WAR ROOM · 288 VS / 48 LS', 22, 34);

  // Stylized Maharashtra seat matrix grid
  const colors = ['#F97316', '#0EA5E9', '#DC2626', '#2563EB', '#EA580C', '#10B981'];
  for (let r = 0; r < 12; r++) {
    for (let c = 0; c < 24; c++) {
      ctx.fillStyle = colors[(r * 7 + c * 3) % colors.length];
      ctx.fillRect(24 + c * 14, 54 + r * 14, 10, 10);
    }
  }

  // Right chart bars
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(375, 54, 115, 175);
  colors.forEach((col, i) => {
    ctx.fillStyle = col;
    const h = 40 + ((i * 37) % 100);
    ctx.fillRect(386 + i * 16, 218 - h, 10, h);
  });

  return setupCanvasTexture(canvas, maxAniso, 1, 1);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.48)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createMumbaiPoliceLiveryTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Pearl white SUV body base
  ctx.fillStyle = '#F3F4F6';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle metallic highlight band
  const sheen = ctx.createLinearGradient(0, 0, 0, 256);
  sheen.addColorStop(0, 'rgba(255,255,255,0.45)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(15,23,42,0.12)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 256);

  // Thin yellow upper accent + bold red beltline stripe (matching reference Thar)
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 86, 512, 10);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, 96, 512, 22);

  // Yellow and Royal Blue Battenburg checkerboard lower panels
  const cols = 8;
  const cellW = 512 / cols;
  for (let c = 0; c < cols; c++) {
    ctx.fillStyle = c % 2 === 0 ? '#1D4ED8' : '#FACC15';
    ctx.fillRect(c * cellW, 172, cellW, 38);
    ctx.fillStyle = c % 2 === 0 ? '#FACC15' : '#1D4ED8';
    ctx.fillRect(c * cellW, 210, cellW, 46);
  }

  // White door panel inset for crisp Devanagari Mumbai Police lettering
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(150, 120, 210, 50);

  ctx.fillStyle = '#DC2626';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('मुंबई पोलीस', 256, 154);

  // Dial 100 badge on front fender
  ctx.fillStyle = '#1D4ED8';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('डायल १००', 85, 76);

  return setupCanvasTexture(canvas, maxAniso, 1, 1);
}

export function createPoliceHoodTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#F3F4F6';
  ctx.fillRect(0, 0, 256, 256);

  // Side red/yellow hood stripes
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(10, 0, 14, 256);
  ctx.fillRect(232, 0, 14, 256);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(24, 0, 6, 256);
  ctx.fillRect(226, 0, 6, 256);

  // Dial 100 & Police crest
  ctx.fillStyle = '#1E3A8A';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('डायल १००', 128, 175);
  ctx.fillStyle = '#DC2626';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('MUMBAI POLICE', 128, 212);

  return setupCanvasTexture(canvas, maxAniso, 1, 1);
}

export function createKhadiLinenTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Olive-khaki raw silk/linen kurta tone matching reference photo
  ctx.fillStyle = '#877B5B';
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal & vertical handloom slub threads
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(46, 39, 24, 0.22)' : 'rgba(226, 216, 185, 0.14)';
    ctx.fillRect(0, y, 256, 1);
  }
  for (let x = 0; x < 256; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(30, 25, 16, 0.1)' : 'rgba(255, 250, 235, 0.06)';
    ctx.fillRect(x, 0, 1, 256);
  }

  return setupCanvasTexture(canvas, maxAniso, 2, 2);
}

export function createPoliceUniformTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141923';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle twill fabric weave
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(0, y, 256, 1);
  }

  // Uniform pocket flaps & stitching
  ctx.strokeStyle = '#273244';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 70, 56, 60);
  ctx.strokeRect(164, 70, 56, 60);

  return setupCanvasTexture(canvas, maxAniso, 1, 1);
}

export function createWoodParquetTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7C5338';
  ctx.fillRect(0, 0, 256, 256);

  const plankH = 32;
  const tones = ['#7C5338', '#8B5E3C', '#6E472D', '#936642'];
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 64;
    for (let col = -1; col < 3; col++) {
      ctx.fillStyle = tones[(row * 3 + col + 4) % tones.length];
      ctx.fillRect(col * 128 + offset + 1, row * plankH + 1, 126, plankH - 2);

      // Subtle wood grain lines
      ctx.fillStyle = 'rgba(42, 24, 12, 0.14)';
      ctx.fillRect(col * 128 + offset + 8, row * plankH + 9, 110, 2);
      ctx.fillRect(col * 128 + offset + 14, row * plankH + 20, 95, 1.5);
    }
  }

  return setupCanvasTexture(canvas, maxAniso, 4, 4);
}

export function createMarbleTileTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F5F1E8';
  ctx.fillRect(0, 0, 256, 256);

  // Delicate marble veins
  ctx.strokeStyle = 'rgba(180, 165, 145, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i++) {
    ctx.beginPath();
    ctx.moveTo((i * 47) % 256, 0);
    ctx.bezierCurveTo((i * 83) % 256, 85, (i * 129) % 256, 170, (i * 71 + 60) % 256, 256);
    ctx.stroke();
  }

  // Tile grout lines
  ctx.strokeStyle = 'rgba(148, 138, 122, 0.32)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 256; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }

  return setupCanvasTexture(canvas, maxAniso, 5, 4);
}

export function createPersianRugTexture(maxAniso: number, accentColor = '#F59E0B'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6B1D28';
  ctx.fillRect(0, 0, 256, 256);

  // Outer gold border
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 228);

  // Inner cream border
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 200, 200);

  // Central medallion diamond
  ctx.fillStyle = '#8C2736';
  ctx.beginPath();
  ctx.moveTo(128, 54);
  ctx.lineTo(194, 128);
  ctx.lineTo(128, 202);
  ctx.lineTo(62, 128);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FCD34D';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Inner rosette
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(128, 128, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  return setupCanvasTexture(canvas, maxAniso, 1, 1);
}

export function createMaharashtraWallMapTexture(maxAniso: number, partyShortName: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1B2432';
  ctx.fillRect(0, 0, 512, 288);

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 268);

  // Stylized Maharashtra silhouette
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.moveTo(118, 214);
  ctx.lineTo(110, 138);
  ctx.lineTo(148, 84);
  ctx.lineTo(245, 76);
  ctx.lineTo(395, 68);
  ctx.lineTo(418, 118);
  ctx.lineTo(366, 154);
  ctx.lineTo(295, 194);
  ctx.lineTo(212, 224);
  ctx.lineTo(154, 244);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MAHARASHTRA · 36 DISTRICTS', 256, 146);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`${partyShortName.toUpperCase()} OFFICIAL RESIDENCE`, 256, 46);

  return setupCanvasTexture(canvas, maxAniso, 1, 1);
}

export function createBestBusSignTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#FACC15';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BEST 101 · COLABA', 128, 40);
  return setupCanvasTexture(canvas, maxAniso, 1, 1);
}

export function createPressVanLiveryTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(0, 0, 256, 26);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, 96, 256, 32);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MUMBAI LIVE', 128, 68);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('OB NEWS UNIT', 128, 117);
  return setupCanvasTexture(canvas, maxAniso, 1, 1);
}

// =========================================================================
// PROCEDURAL NOISE, NORMAL, ROUGHNESS, AO & EMISSIVE PBR MAP GENERATORS
// =========================================================================

export interface PbrMapSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

function hash2D(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function tileableValueNoise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;

  const n00 = hash2D(x0, y0, seed);
  const n10 = hash2D(x1, y0, seed);
  const n01 = hash2D(x0, y1, seed);
  const n11 = hash2D(x1, y1, seed);

  const nx0 = n00 + (n10 - n00) * u;
  const nx1 = n01 + (n11 - n01) * u;
  return nx0 + (nx1 - nx0) * v;
}

export function tileableFbm2D(
  u: number,
  v: number,
  basePeriod = 4,
  octaves = 4,
  seed = 17
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += tileableValueNoise(u * freq, v * freq, freq, seed + o * 31) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / Math.max(0.0001, norm);
}

function setupLinearDataTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

function buildNormalCanvasFromHeight(height: Float32Array, size: number, strength = 2.6): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const tl = height[ym * size + xm];
      const tc = height[ym * size + x];
      const tr = height[ym * size + xp];
      const ml = height[y * size + xm];
      const mr = height[y * size + xp];
      const bl = height[yp * size + xm];
      const bc = height[yp * size + x];
      const br = height[yp * size + xp];

      const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength;
      const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function buildGrayscaleCanvas(values: Float32Array, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)));
    const idx = i * 4;
    data[idx] = v;
    data[idx + 1] = v;
    data[idx + 2] = v;
    data[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function createAsphaltPbrMaps(maxAniso: number, coastalWetness = 0.0): PbrMapSet {
  const size = 256;
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const macro = tileableFbm2D(u, v, 4, 3, 11);
      const grain = tileableFbm2D(u, v, 16, 3, 47);
      const micro = hash2D(x, y, 101);
      const h = macro * 0.35 + grain * 0.45 + micro * 0.2;

      // Subtle polished tire wear lanes near u=0.28 and u=0.72
      const laneL = Math.exp(-Math.pow((u - 0.28) / 0.11, 2));
      const laneR = Math.exp(-Math.pow((u - 0.72) / 0.11, 2));
      const wear = Math.min(1, laneL + laneR);

      // Occasional damp coastal patch on Marine Drive
      const puddleMask =
        coastalWetness > 0
          ? Math.max(0, Math.min(1, (macro - 0.56) * 4.5)) * coastalWetness
          : 0;

      const idx = y * size + x;
      height[idx] = h * (1 - puddleMask * 0.8);
      rough[idx] = Math.max(0.14, 0.86 - wear * 0.16 + (grain - 0.5) * 0.14 - puddleMask * 0.62);
      ao[idx] = 0.72 + macro * 0.28 - (1 - grain) * 0.1;

      const base = 34 + (macro - 0.5) * 14 + (grain - 0.5) * 18 + (micro - 0.5) * 10 - wear * 5 - puddleMask * 10;
      const p = idx * 4;
      data[p] = Math.max(16, Math.min(255, base));
      data[p + 1] = Math.max(18, Math.min(255, base + 3));
      data[p + 2] = Math.max(22, Math.min(255, base + 8 + puddleMask * 6));
      data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Road markings painted crisp atop asphalt
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(124, 14, 8, 86);
  ctx.fillRect(124, 146, 8, 86);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(10, 0, 5, 256);
  ctx.fillRect(241, 0, 5, 256);

  // Smooth roughness slightly over painted lines
  for (let y = 0; y < size; y++) {
    for (let x = 10; x < 15; x++) rough[y * size + x] = 0.55;
    for (let x = 241; x < 246; x++) rough[y * size + x] = 0.55;
  }

  return {
    map: setupCanvasTexture(albedoCanvas, maxAniso, 1, 1),
    normalMap: setupLinearDataTexture(buildNormalCanvasFromHeight(height, size, 2.2), maxAniso, 1, 1),
    roughnessMap: setupLinearDataTexture(buildGrayscaleCanvas(rough, size), maxAniso, 1, 1),
    aoMap: setupLinearDataTexture(buildGrayscaleCanvas(ao, size), maxAniso, 1, 1),
  };
}

export function createPavementPbrMaps(maxAniso: number, repeatX = 12, repeatY = 12): PbrMapSet {
  const size = 256;
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const tiles = 8;
  const tilePx = size / tiles;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const ty = Math.floor(y / tilePx);
    const ly = y % tilePx;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const tx = Math.floor(x / tilePx);
      const lx = x % tilePx;

      const isSeam = lx < 2 || ly < 2 || lx > tilePx - 1 || ly > tilePx - 1;
      const nearSeam = lx < 4 || ly < 4 || lx > tilePx - 3 || ly > tilePx - 3;
      const tileVar = (hash2D(tx, ty, 33) - 0.5) * 0.08;
      const n = tileableFbm2D(u, v, 8, 3, 29);

      const idx = y * size + x;
      height[idx] = isSeam ? 0.12 : 0.72 + (n - 0.5) * 0.25 + tileVar;
      rough[idx] = isSeam ? 0.96 : Math.max(0.55, Math.min(0.95, 0.8 + (n - 0.5) * 0.18));
      ao[idx] = isSeam ? 0.45 : nearSeam ? 0.78 : 0.88 + (n - 0.5) * 0.12;

      const p = idx * 4;
      const base = isSeam ? 115 : 186 + tileVar * 165 + (n - 0.5) * 26;
      data[p] = Math.max(40, Math.min(255, base));
      data[p + 1] = Math.max(40, Math.min(255, base - 7));
      data[p + 2] = Math.max(40, Math.min(255, base - 16));
      data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: setupCanvasTexture(albedoCanvas, maxAniso, repeatX, repeatY),
    normalMap: setupLinearDataTexture(buildNormalCanvasFromHeight(height, size, 3.0), maxAniso, repeatX, repeatY),
    roughnessMap: setupLinearDataTexture(buildGrayscaleCanvas(rough, size), maxAniso, repeatX, repeatY),
    aoMap: setupLinearDataTexture(buildGrayscaleCanvas(ao, size), maxAniso, repeatX, repeatY),
  };
}

export function createStonePbrMaps(
  maxAniso: number,
  baseHex: string,
  repeatX = 2,
  repeatY = 2
): PbrMapSet {
  const size = 256;
  const baseColor = new THREE.Color(baseHex);
  const br = baseColor.r * 255;
  const bg = baseColor.g * 255;
  const bb = baseColor.b * 255;

  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const row = Math.floor(v * 8);
    const rowFrac = (v * 8) - row;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const offset = (row % 2) * 0.5;
      const colFrac = ((u * 4 + offset) % 1 + 1) % 1;
      const seam = rowFrac < 0.06 || colFrac < 0.04;
      const fbm = tileableFbm2D(u, v, 6, 4, 71);
      const blockVar = (hash2D(Math.floor(u * 4 + offset), row, 91) - 0.5) * 0.14;

      const idx = y * size + x;
      height[idx] = seam ? 0.15 : 0.65 + (fbm - 0.5) * 0.35 + blockVar;
      rough[idx] = seam ? 0.96 : 0.66 + (fbm - 0.5) * 0.25;
      ao[idx] = seam ? 0.48 : 0.86 + (fbm - 0.5) * 0.16;

      const mult = seam ? 0.62 : 0.94 + blockVar + (fbm - 0.5) * 0.22;
      const p = idx * 4;
      data[p] = Math.max(0, Math.min(255, br * mult));
      data[p + 1] = Math.max(0, Math.min(255, bg * mult));
      data[p + 2] = Math.max(0, Math.min(255, bb * mult));
      data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: setupCanvasTexture(albedoCanvas, maxAniso, repeatX, repeatY),
    normalMap: setupLinearDataTexture(buildNormalCanvasFromHeight(height, size, 3.2), maxAniso, repeatX, repeatY),
    roughnessMap: setupLinearDataTexture(buildGrayscaleCanvas(rough, size), maxAniso, repeatX, repeatY),
    aoMap: setupLinearDataTexture(buildGrayscaleCanvas(ao, size), maxAniso, repeatX, repeatY),
  };
}

export function createGrassPbrMaps(maxAniso: number, repeatX = 4, repeatY = 4): PbrMapSet {
  const size = 256;
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const patch = tileableFbm2D(u, v, 4, 3, 55);
      const blade = tileableFbm2D(u, v, 24, 2, 123);
      const idx = y * size + x;
      height[idx] = patch * 0.4 + blade * 0.6;
      rough[idx] = 0.85 + (1 - blade) * 0.12;
      ao[idx] = 0.62 + blade * 0.38;

      const p = idx * 4;
      data[p] = Math.round(46 + patch * 32 + blade * 16);
      data[p + 1] = Math.round(98 + patch * 44 + blade * 28);
      data[p + 2] = Math.round(42 + patch * 20 + blade * 12);
      data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  return {
    map: setupCanvasTexture(albedoCanvas, maxAniso, repeatX, repeatY),
    normalMap: setupLinearDataTexture(buildNormalCanvasFromHeight(height, size, 2.5), maxAniso, repeatX, repeatY),
    roughnessMap: setupLinearDataTexture(buildGrayscaleCanvas(rough, size), maxAniso, repeatX, repeatY),
    aoMap: setupLinearDataTexture(buildGrayscaleCanvas(ao, size), maxAniso, repeatX, repeatY),
  };
}

export function createFacadePbrMaps(
  baseColor: string,
  windowColor: string,
  trimColor: string,
  rows: number,
  cols: number,
  maxAniso: number,
  seed = 13
): PbrMapSet {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;
  const eCtx = emissiveCanvas.getContext('2d')!;
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);
  height.fill(0.75);
  rough.fill(0.72);
  ao.fill(0.95);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural plaster fBM noise tint overlay
  const wallTint = ctx.getImageData(0, 0, size, size);
  const wData = wallTint.data;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n = tileableFbm2D(u, v, 8, 3, seed);
      const delta = (n - 0.5) * 26;
      const p = (y * size + x) * 4;
      wData[p] = Math.max(0, Math.min(255, wData[p] + delta));
      wData[p + 1] = Math.max(0, Math.min(255, wData[p + 1] + delta));
      wData[p + 2] = Math.max(0, Math.min(255, wData[p + 2] + delta));
      height[y * size + x] = 0.72 + (n - 0.5) * 0.16;
    }
  }
  ctx.putImageData(wallTint, 0, 0);

  const cellW = size / cols;
  const cellH = size / rows;

  for (let r = 0; r < rows; r++) {
    const cy = Math.floor(r * cellH);
    ctx.fillStyle = trimColor;
    ctx.fillRect(0, cy, size, 4);
    for (let y = cy; y < Math.min(size, cy + 4); y++) {
      for (let x = 0; x < size; x++) {
        height[y * size + x] = 0.96;
        rough[y * size + x] = 0.58;
        ao[y * size + x] = 0.85;
      }
    }
    for (let y = Math.min(size - 1, cy + 4); y < Math.min(size, cy + 8); y++) {
      for (let x = 0; x < size; x++) ao[y * size + x] = 0.62;
    }

    for (let c = 0; c < cols; c++) {
      const wx = Math.floor(c * cellW + cellW * 0.2);
      const wy = Math.floor(r * cellH + cellH * 0.22);
      const ww = Math.floor(cellW * 0.6);
      const wh = Math.floor(cellH * 0.56);

      ctx.fillStyle = windowColor;
      ctx.fillRect(wx, wy, ww, wh);
      // Window frame & glass sheen diagonal
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.fillStyle = 'rgba(210, 232, 255, 0.22)';
      ctx.fillRect(wx + 2, wy + 2, ww * 0.36, wh - 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(wx + ww * 0.5, wy + 2, 2, wh - 4);

      for (let y = wy; y < Math.min(size, wy + wh); y++) {
        for (let x = wx; x < Math.min(size, wx + ww); x++) {
          height[y * size + x] = 0.22;
          rough[y * size + x] = 0.12;
          ao[y * size + x] = 0.65;
        }
      }

      // Deterministic lit windows for warm Mumbai night skyline!
      const litRoll = hash2D(c, r, seed * 7 + 5);
      if (litRoll > 0.38) {
        const hueWarm = litRoll > 0.72 ? '#FDE68A' : litRoll > 0.52 ? '#F59E0B' : '#BAE6FD';
        eCtx.fillStyle = hueWarm;
        eCtx.globalAlpha = 0.5 + (litRoll - 0.38) * 0.8;
        eCtx.fillRect(wx + 2, wy + 2, Math.max(2, ww - 4), Math.max(2, wh - 4));
        eCtx.globalAlpha = 1;
      }
    }
  }

  return {
    map: setupCanvasTexture(albedoCanvas, maxAniso, 1, 1),
    normalMap: setupLinearDataTexture(buildNormalCanvasFromHeight(height, size, 3.4), maxAniso, 1, 1),
    roughnessMap: setupLinearDataTexture(buildGrayscaleCanvas(rough, size), maxAniso, 1, 1),
    aoMap: setupLinearDataTexture(buildGrayscaleCanvas(ao, size), maxAniso, 1, 1),
    emissiveMap: setupCanvasTexture(emissiveCanvas, maxAniso, 1, 1),
  };
}

export function createKhadiPbrMaps(maxAniso: number): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 128;
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const warp = Math.sin(x * 1.4) * 0.5 + 0.5;
      const weft = Math.sin(y * 1.4) * 0.5 + 0.5;
      const checker = ((Math.floor(x / 2) + Math.floor(y / 2)) & 1) === 0 ? warp : weft;
      const micro = hash2D(x, y, 211) * 0.16;
      const idx = y * size + x;
      height[idx] = 0.35 + checker * 0.49 + micro;
      rough[idx] = 0.78 + (1 - checker) * 0.18;
    }
  }
  return {
    normalMap: setupLinearDataTexture(buildNormalCanvasFromHeight(height, size, 1.9), maxAniso, 3, 3),
    roughnessMap: setupLinearDataTexture(buildGrayscaleCanvas(rough, size), maxAniso, 3, 3),
  };
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.68)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
