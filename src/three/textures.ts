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

