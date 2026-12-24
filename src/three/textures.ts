import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeat?: [number, number],
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Teplá realistická pracovní deska stolu z medového dubu / třešně (podle předlohy) */
export function createDeskTexture(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(1024, 512);
  ctx.fillStyle = '#bc6729';
  ctx.fillRect(0, 0, 1024, 512);

  // Sytá teplá dřevěná vlákna (medově jantarová / třešeň)
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.08) * 6 + Math.sin(y * 0.21) * 2.5;
    const tone = Math.floor(Math.sin(y * 0.035 + wave * 0.1) * 14 + (Math.random() - 0.5) * 6);
    const r = Math.min(255, Math.max(0, 192 + tone));
    const g = Math.min(255, Math.max(0, 104 + Math.floor(tone * 0.72)));
    const b = Math.min(255, Math.max(0, 40 + Math.floor(tone * 0.35)));
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, y, 1024, 2);
  }
  // Realistické tmavší i světlejší letokruhy
  for (let i = 0; i < 110; i++) {
    const y = Math.random() * 512;
    const alpha = 0.08 + Math.random() * 0.1;
    ctx.strokeStyle =
      Math.random() > 0.35
        ? `rgba(110, 46, 12, ${alpha})`
        : `rgba(242, 168, 96, ${alpha * 0.85})`;
    ctx.lineWidth = 1 + Math.random() * 3.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      320,
      y + (Math.random() - 0.5) * 18,
      700,
      y + (Math.random() - 0.5) * 18,
      1024,
      y,
    );
    ctx.stroke();
  }

  const [bc, bctx] = makeCanvas(512, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y++) {
    const v = 120 + Math.floor(Math.sin(y * 0.25) * 8 + (Math.random() - 0.5) * 10);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(0, y, 512, 1);
  }

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 1);

  return {
    map: finalizeColorTexture(c, anisotropy, [2, 1]),
    bumpMap,
  };
}

/** Tmavá antistatická / herní podložka s fialovými geometrickými liniemi (styl předlohy) */
export function createESDMatTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  ctx.fillStyle = '#24212e';
  ctx.fillRect(0, 0, 1024, 512);

  // Jemná technická mřížka
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1024; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Subtilní diagonální geometrické pruhy inspirované podložkou myši v předloze
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, 420);
  ctx.lineTo(240, 140);
  ctx.lineTo(420, 260);
  ctx.moveTo(740, 38);
  ctx.lineTo(950, 190);
  ctx.moveTo(810, 480);
  ctx.lineTo(990, 340);
  ctx.stroke();

  // Zóna pro komponenty Fáze 1 vepředu
  ctx.strokeStyle = 'rgba(168, 85, 247, 0.42)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(280, 355, 595, 125);
  ctx.setLineDash([]);

  // Obrysový lem podložky
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.48)';
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, 1004, 492);

  // Technické značení na spodní hraně
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.font = '600 13px "IBM Plex Mono", monospace';
  ctx.fillText('ANTISTATICKÁ PODLOŽKA · ESD SAFE WORKBENCH', 26, 488);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(216, 180, 254, 0.85)';
  ctx.fillText('FÁZE 1: KOMPONENTY', 862, 346);
  ctx.textAlign = 'left';

  return finalizeColorTexture(c, anisotropy);
}

/** Detailní realistická PCB textura základní desky (klasický zelený laminát s měděnými cestami) */
export function createMotherboardTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 1024);
  // Klasická realistická sytě zelená nepájivá maska (jasně odlišená od černé skříně)
  const bgGrad = ctx.createLinearGradient(0, 0, 1024, 1024);
  bgGrad.addColorStop(0, '#216b4c');
  bgGrad.addColorStop(0.5, '#1d5d42');
  bgGrad.addColorStop(1, '#195039');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Jemná šachovnicová struktura sklolaminátu FR-4
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < 1024; i += 8) {
    ctx.fillRect(i, 0, 1, 1024);
    ctx.fillRect(0, i, 1024, 1);
  }

  // Tenký kontrastní obrys okraje desky
  ctx.strokeStyle = 'rgba(187, 247, 208, 0.35)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 1008, 1008);

  // Realistické měděné, světle zelené a stříbrné vodivé dráhy PCB
  const traceColors = ['#3b9c72', '#52b788', '#d4a156', '#86efac'];
  for (let i = 0; i < 130; i++) {
    ctx.strokeStyle = traceColors[i % traceColors.length];
    ctx.globalAlpha = i % 4 === 2 ? 0.65 : 0.42;
    ctx.lineWidth = i % 7 === 0 ? 3.2 : 1.7;
    let x = 70 + Math.random() * 880;
    let y = 55 + Math.random() * 910;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 3 + Math.floor(Math.random() * 4);
    for (let s = 0; s < steps; s++) {
      const dir = Math.floor(Math.random() * 4);
      const len = 30 + Math.random() * 110;
      if (dir === 0) x += len;
      else if (dir === 1) y += len;
      else if (dir === 2) {
        x += len * 0.7;
        y += len * 0.7;
      } else {
        x -= len * 0.7;
        y += len * 0.7;
      }
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Drobné prokovené otvory (vias) po ploše desky
  ctx.fillStyle = '#e5be5c';
  for (let i = 0; i < 65; i++) {
    const vx = 80 + Math.random() * 860;
    const vy = 80 + Math.random() * 860;
    ctx.beginPath();
    ctx.arc(vx, vy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Zlaté montážní otvory (standoffs)
  const holes = [
    [48, 48],
    [512, 48],
    [970, 48],
    [48, 512],
    [512, 512],
    [970, 512],
    [48, 970],
    [512, 970],
    [970, 970],
  ];
  holes.forEach(([hx, hy]) => {
    ctx.fillStyle = '#efc965';
    ctx.beginPath();
    ctx.arc(hx, hy, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#182420';
    ctx.beginPath();
    ctx.arc(hx, hy, 9, 0, Math.PI * 2);
    ctx.fill();
  });

  // Výrazný bílý potisk zón přímo na PCB
  ctx.fillStyle = 'rgba(248, 250, 252, 0.95)';
  ctx.font = '700 24px "IBM Plex Mono", monospace';
  ctx.fillText('ATX · PRO B760', 600, 952);
  ctx.font = '700 19px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CPU SOCKET', 435, 192);
  ctx.fillText('DDR5 DIMM', 748, 155);
  ctx.fillText('M.2 NVMe', 455, 510);
  ctx.fillText('PCIe x16', 145, 650);

  // Vyznačený obvod patice
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 3;
  ctx.strokeRect(365, 210, 290, 240);

  return finalizeColorTexture(c, anisotropy);
}

/** Laserem leptaný povrch rozvaděče tepla procesoru (CPU IHS) */
export function createCPUTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#eef2f6');
  grad.addColorStop(0.5, '#d2dae2');
  grad.addColorStop(1, '#e7edf2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 400; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(71,85,105,0.06)';
    ctx.beginPath();
    ctx.moveTo(0, Math.random() * 512);
    ctx.lineTo(512, Math.random() * 512);
    ctx.stroke();
  }

  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, 464, 464);

  ctx.fillStyle = '#1e293b';
  ctx.textAlign = 'center';
  ctx.font = '700 44px "Outfit", sans-serif';
  ctx.fillText('CORE i7', 256, 200);
  ctx.font = '600 28px "IBM Plex Mono", monospace';
  ctx.fillText('PROCESOR · CPU', 256, 260);
  ctx.fillStyle = '#334155';
  ctx.font = '500 24px "IBM Plex Mono", monospace';
  ctx.fillText('16 JADER · 5.2 GHz', 256, 320);

  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(46, 466);
  ctx.lineTo(86, 466);
  ctx.lineTo(46, 426);
  ctx.closePath();
  ctx.fill();

  return finalizeColorTexture(c, anisotropy);
}

/** Textura štítku M.2 NVMe SSD disku (pastelová mátová) */
export function createSSDTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = '#d1fae5';
  ctx.fillRect(0, 0, 512, 160);

  ctx.fillStyle = '#10b981';
  ctx.fillRect(0, 0, 18, 160);

  ctx.fillStyle = '#064e3b';
  ctx.font = '700 32px "Outfit", sans-serif';
  ctx.fillText('NVMe SSD · 1 TB', 36, 72);
  ctx.fillStyle = '#047857';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText('M.2 2280 · PCIe 4.0 · 7000 MB/s', 36, 112);

  ctx.fillStyle = '#e5be5c';
  for (let y = 18; y < 142; y += 12) {
    ctx.fillRect(468, y, 36, 6);
  }
  return finalizeColorTexture(c, anisotropy);
}

/** Štítek na bočnici stříbrného napájecího zdroje (styl P650B z předlohy) */
export function createPSUTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#1f2329';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, 476, 220);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 58px "Outfit", sans-serif';
  ctx.fillText('650 W', 46, 112);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 26px "IBM Plex Mono", monospace';
  ctx.fillText('80+ GOLD · PSU', 46, 158);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillText('INPUT: 230 V AC  ·  OUTPUT: +12V / +5V / +3.3V', 46, 202);

  return finalizeColorTexture(c, anisotropy);
}

/** Textura bočního krytu grafické karty (černý kov + růžový/fialový akcent jako v předloze) */
export function createGPUSideTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, 512, 128);
  // Diagonální purpurový a modro-fialový pruh
  ctx.fillStyle = '#7c3aed';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(56, 0);
  ctx.lineTo(30, 128);
  ctx.lineTo(0, 128);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(36, 18, 10, 92);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 34px "Outfit", sans-serif';
  ctx.fillText('GEFORCE RTX 4070', 64, 72);
  ctx.fillStyle = '#a3e635';
  ctx.font = '600 17px "IBM Plex Mono", monospace';
  ctx.fillText('12 GB GDDR6X · GPU', 64, 102);
  return finalizeColorTexture(c, anisotropy);
}

/** Textura mechanické RGB klávesnice (černé klávesy s barevným podsvícením podle předlohy) */
export function createKeyboardTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 384);
  ctx.fillStyle = '#191d24';
  ctx.fillRect(0, 0, 1024, 384);

  const rgbColors = ['#38bdf8', '#a855f7', '#f43f5e', '#f59e0b', '#22c55e', '#06b6d4'];
  const rows = [
    { y: 24, keys: 15, h: 48 },
    { y: 88, keys: 14, h: 52 },
    { y: 152, keys: 14, h: 52 },
    { y: 216, keys: 13, h: 52 },
    { y: 280, keys: 12, h: 52 },
    { y: 344, keys: 0, h: 0 },
  ];
  rows.forEach((row, rIdx) => {
    if (row.keys === 0) return;
    let x = 28;
    const gap = 8;
    const avail = 968 - gap * (row.keys - 1);
    const kw = avail / row.keys;
    for (let k = 0; k < row.keys; k++) {
      let w = kw;
      if (rIdx === 4 && k === 4) {
        w = kw * 4.5;
        k += 3;
      }
      const glowColor = rgbColors[(k + rIdx) % rgbColors.length];
      // Jemná RGB záře kolem každé klávesy
      ctx.fillStyle = glowColor;
      ctx.fillRect(x - 1, row.y - 1, w + 2, row.h + 2);
      // Tmavá matná klávesa
      ctx.fillStyle = '#1e242c';
      ctx.fillRect(x + 2, row.y + 2, w - 4, row.h - 4);
      // Svítící legenda klávesy
      ctx.fillStyle = glowColor;
      ctx.fillRect(x + 10, row.y + 10, Math.min(18, w * 0.35), 4);
      x += w + gap;
    }
  });

  return finalizeColorTexture(c, anisotropy);
}

/** Měkký kontaktní stín pod objekty na teplém dřevěném stole */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(20, 12, 8, 0.48)');
  grad.addColorStop(0.55, 'rgba(20, 12, 8, 0.22)');
  grad.addColorStop(1, 'rgba(20, 12, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Dynamická obrazovka 3D monitoru (pastelová pohotovostní / boot / běžící systém) */
export interface MonitorScreenController {
  texture: THREE.CanvasTexture;
  drawStandby: () => void;
  drawBootProgress: (progress: number) => void;
  drawDesktop: (timeSec: number) => void;
}

export function createMonitorScreenController(
  anisotropy: number,
): MonitorScreenController {
  const [c, ctx] = makeCanvas(1024, 576);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;

  const drawStandby = () => {
    const grad = ctx.createLinearGradient(0, 0, 1024, 576);
    grad.addColorStop(0, '#3a8497');
    grad.addColorStop(0.45, '#4b4566');
    grad.addColorStop(1, '#d85f91');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 576);

    // Jemná textura povrchu obrazovky inspirovaná předlohou
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(Math.random() * 1024, Math.random() * 576, 3, 3);
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.textAlign = 'center';
    ctx.font = '600 24px "IBM Plex Mono", monospace';
    ctx.fillText('ŽÁDNÝ SIGNÁL · PŘIPOJ HDMI A ZAPNI PC', 512, 294);
    ctx.textAlign = 'left';
    texture.needsUpdate = true;
  };

  const drawBootProgress = (progress: number) => {
    const grad = ctx.createLinearGradient(0, 0, 1024, 576);
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(1, '#f3e8ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 576);

    ctx.textAlign = 'center';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 6;
    ctx.strokeRect(452, 165, 120, 120);
    ctx.fillStyle = '#0284c7';
    ctx.font = '700 44px "Outfit", sans-serif';
    ctx.fillText('PC', 512, 240);

    ctx.fillStyle = '#0f172a';
    ctx.font = '600 28px "Outfit", sans-serif';
    ctx.fillText('Spouštění systému...', 512, 342);

    ctx.fillStyle = '#475569';
    ctx.font = '500 18px "IBM Plex Mono", monospace';
    const stageText =
      progress < 0.35
        ? 'POST: Kontrola CPU a RAM (OK)'
        : progress < 0.7
          ? 'Načítání z NVMe SSD (OK)'
          : 'Inicializace grafické karty RTX 4070...';
    ctx.fillText(stageText, 512, 382);

    const bw = 420;
    const bx = 512 - bw / 2;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(bx, 412, bw, 14);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(bx, 412, bw * Math.min(1, Math.max(0, progress)), 14);

    ctx.textAlign = 'left';
    texture.needsUpdate = true;
  };

  const drawDesktop = (timeSec: number) => {
    // Světlá pastelová duhově-modrá tapeta
    const bg = ctx.createLinearGradient(0, 0, 1024, 576);
    bg.addColorStop(0, '#bae6fd');
    bg.addColorStop(0.5, '#d1fae5');
    bg.addColorStop(1, '#e9d5ff');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 576);

    const shift = Math.sin(timeSec * 0.4) * 28;
    const glow1 = ctx.createRadialGradient(280 + shift, 220, 20, 280 + shift, 220, 260);
    glow1.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
    glow1.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, 1024, 576);

    // Ikony na ploše
    const icons = [
      { label: 'Tento PC', color: '#38bdf8', y: 42 },
      { label: 'Dokumenty', color: '#fbbf24', y: 128 },
      { label: 'Výuka IT', color: '#34d399', y: 214 },
    ];
    icons.forEach((ic) => {
      ctx.fillStyle = ic.color;
      ctx.fillRect(36, ic.y, 44, 36);
      ctx.fillStyle = '#1e293b';
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ic.label, 58, ic.y + 54);
    });
    ctx.textAlign = 'left';

    // Hlavní diagnostické okno uprostřed obrazovky
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillRect(210, 96, 614, 340);
    ctx.strokeStyle = 'rgba(14, 165, 233, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(210, 96, 614, 340);

    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(210, 96, 614, 42);
    ctx.fillStyle = '#0f172a';
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Počítač úspěšně sestaven a spuštěn', 232, 123);

    const lines = [
      ['CPU', '16 jader · 38 °C · OK'],
      ['RAM', '32 GB DDR5 Dual-Channel · OK'],
      ['SSD', '1 TB NVMe M.2 · OK'],
      ['GPU', 'RTX 4070 · HDMI signál · OK'],
      ['PSU', '650 W 80+ Gold · Napětí stabilní'],
    ];
    lines.forEach(([k, v], i) => {
      const y = 186 + i * 44;
      ctx.fillStyle = '#0284c7';
      ctx.font = '600 17px "IBM Plex Mono", monospace';
      ctx.fillText(k, 246, y);
      ctx.fillStyle = '#1e293b';
      ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(v, 330, y);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(770, y - 13, 14, 14);
    });

    // Spodní hlavní panel (taskbar)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.fillRect(0, 524, 1024, 52);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(460, 538, 24, 24);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(500, 538, 24, 24);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(540, 538, 24, 24);

    ctx.fillStyle = '#0f172a';
    ctx.font = '600 16px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('SYSTÉM BĚŽÍ', 996, 556);
    ctx.textAlign = 'left';

    texture.needsUpdate = true;
  };

  drawStandby();

  return { texture, drawStandby, drawBootProgress, drawDesktop };
}

/** Čelní štítek zadního I/O panelu základní desky (USB, LAN, Audio popisky a ikony) */
export function createRearIOShieldTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 1024);

  // Jemný broušený světle stříbrný podklad
  const bg = ctx.createLinearGradient(0, 0, 512, 1024);
  bg.addColorStop(0, '#cfd9e3');
  bg.addColorStop(0.5, '#dde5ed');
  bg.addColorStop(1, '#c5d1dd');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 1024);

  // Horizontální kartáčování hliníku
  for (let y = 0; y < 1024; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(51,65,85,0.04)';
    ctx.fillRect(0, y, 512, 1);
  }

  // Vnitřní rámeček
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 1004);

  // Pomocná funkce: jednoduchý štítek zóny
  const drawBadge = (text: string, y: number, color: string) => {
    ctx.fillStyle = color;
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(text, 256, y);
  };

  // Horní hlavička
  ctx.fillStyle = '#334155';
  ctx.fillRect(34, 34, 444, 48);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 26px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ZADNÍ I/O PANEL', 256, 67);

  // USB 3.2 popisek pro port_usb1 (střed ~y=298) a USB symbol vpravo
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 128, 440, 472);
  drawBadge('USB 3.2 · PORT 1', 168, '#0369a1');
  drawBadge('USB 3.2 · PORT 2', 416, '#0369a1');

  // Zjednodušený trojzubec USB ikony na levé i pravé straně USB bloků
  const drawUsbGlyph = (cx: number, cy: number) => {
    ctx.strokeStyle = '#0284c7';
    ctx.fillStyle = '#0284c7';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 28);
    ctx.lineTo(cx, cy - 26);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + 28, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, cy + 8);
    ctx.lineTo(cx - 16, cy - 8);
    ctx.lineTo(cx - 16, cy - 18);
    ctx.stroke();
    ctx.fillRect(cx - 21, cy - 26, 10, 10);
    ctx.beginPath();
    ctx.moveTo(cx, cy + 2);
    ctx.lineTo(cx + 16, cy - 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 16, cy - 16, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 24);
    ctx.lineTo(cx + 6, cy - 24);
    ctx.lineTo(cx, cy - 34);
    ctx.closePath();
    ctx.fill();
  };
  drawUsbGlyph(68, 286);
  drawUsbGlyph(444, 286);
  drawUsbGlyph(68, 534);
  drawUsbGlyph(444, 534);

  // LAN / RJ-45 popisek (y=624..770)
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 618, 440, 182);
  drawBadge('LAN · RJ-45', 654, '#334155');

  // Audio popisek (spodní část)
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 816, 440, 174);
  drawBadge('AUDIO 3.5 mm', 852, '#334155');
  ctx.font = '600 19px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#047857';
  ctx.fillText('OUT', 152, 974);
  ctx.fillStyle = '#be123c';
  ctx.fillText('MIC', 256, 974);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillText('IN', 360, 974);
  ctx.textAlign = 'left';

  return finalizeColorTexture(c, anisotropy);
}

/** Zadní štítek grafické karty s popisy HDMI a DisplayPort (DP) */
export function createGPURearBracketTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 320);

  ctx.fillStyle = '#9aaec2';
  ctx.fillRect(0, 0, 1024, 320);

  for (let y = 0; y < 320; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.06)';
    ctx.fillRect(0, y, 1024, 1);
  }

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 1008, 304);

  // Větrací otvory ve spodní polovině záslepky
  ctx.fillStyle = '#253344';
  for (let i = 0; i < 11; i++) {
    ctx.fillRect(56 + i * 84, 224, 58, 42);
  }

  // Zvýrazněný štítek pro prostřední HDMI port (odpovídá z=-1.16)
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(468, 22, 186, 50);
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 4;
  ctx.strokeRect(468, 22, 186, 50);
  ctx.fillStyle = '#92400e';
  ctx.font = '700 32px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('HDMI', 561, 58);

  // Popisky DP po stranách
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillText('DP', 260, 56);
  ctx.fillText('DP', 842, 56);

  // Drobný název karty
  ctx.fillStyle = '#334155';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText('GRAFIKA · RTX 4070', 512, 298);
  ctx.textAlign = 'left';

  return finalizeColorTexture(c, anisotropy);
}

/** Zadní stěna napájecího zdroje (PSU) s voštinovou mřížkou a popisy 230 V / I-O */
export function createPSURearTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);

  ctx.fillStyle = '#475a6e';
  ctx.fillRect(0, 0, 1024, 512);

  ctx.strokeStyle = '#2d3e4f';
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, 1004, 492);

  // Voštinová větrací mřížka na pravé polovině (+Z)
  ctx.fillStyle = '#1d2936';
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 7; col++) {
      const cx = 630 + col * 54 + (row % 2 === 1 ? 27 : 0);
      const cy = 92 + row * 52;
      if (cx > 965) continue;
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const a = (Math.PI / 3) * s + Math.PI / 6;
        const px = cx + Math.cos(a) * 20;
        const py = cy + Math.sin(a) * 20;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  // Štítek nad vypínačem (vlevo)
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 32px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('I / O', 155, 86);

  // Štítek nad a pod IEC C14 230V zásuvkou
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(280, 42, 268, 56);
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 4;
  ctx.strokeRect(280, 42, 268, 56);
  ctx.fillStyle = '#92400e';
  ctx.font = '700 32px "IBM Plex Mono", monospace';
  ctx.fillText('230 V ~ AC', 414, 81);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillText('IEC C14 · 650 W', 414, 456);
  ctx.fillText('VYPÍNAČ', 155, 456);
  ctx.textAlign = 'left';

  return finalizeColorTexture(c, anisotropy);
}

/** Textura horního krytu herní myši s voštinovým (honeycomb) vzorem podle předlohy */
export function createMouseHoneycombTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);

  // Bohatý korálovo-červený až purpurový gradient skořepiny
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#f43f5e');
  grad.addColorStop(0.55, '#e11d48');
  grad.addColorStop(1, '#be123c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Jemný saténový lesk podél středu
  const sheen = ctx.createRadialGradient(256, 220, 12, 256, 220, 220);
  sheen.addColorStop(0, 'rgba(255, 228, 230, 0.25)');
  sheen.addColorStop(1, 'rgba(255, 228, 230, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 512);

  // Přesný voštinový (hex) vzor otvorů s tmavým vnitřkem
  const r = 18;
  const dx = r * 2.15;
  const dy = r * 1.88;
  for (let row = 0; row < 14; row++) {
    for (let col = 0; col < 14; col++) {
      const cx = col * dx + (row % 2 === 1 ? dx / 2 : 0) + 12;
      const cy = row * dy + 12;

      // Vnitřní tmavá dutina otvoru
      ctx.fillStyle = '#18141c';
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const a = (Math.PI / 3) * s + Math.PI / 6;
        const px = cx + Math.cos(a) * (r * 0.72);
        const py = cy + Math.sin(a) * (r * 0.72);
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // Jemný vnitřní světlý okraj výřezu pro 3D hloubku
      ctx.strokeStyle = 'rgba(255, 190, 200, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  return finalizeColorTexture(c, anisotropy);
}


