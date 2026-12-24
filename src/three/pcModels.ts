import * as THREE from 'three';
import type { ComponentId, SlotId } from '../data/components';
import {
  createCPUTexture,
  createContactShadowTexture,
  createDeskTexture,
  createESDMatTexture,
  createGPURearBracketTexture,
  createGPUSideTexture,
  createKeyboardTexture,
  createMonitorScreenController,
  createMotherboardTexture,
  createMouseHoneycombTexture,
  createPSURearTexture,
  createPSUTexture,
  createRearIOShieldTexture,
  createSSDTexture,
  type MonitorScreenController,
} from './textures';

export interface FanRig {
  rotor: THREE.Group;
  axis: 'x' | 'y' | 'z';
  ledRingMat?: THREE.MeshStandardMaterial;
  speedMultiplier: number;
}

export interface BuiltSceneAssets {
  deskGroup: THREE.Group;
  caseGroup: THREE.Group;
  powerButtonMesh: THREE.Mesh;
  powerButtonLedMat: THREE.MeshStandardMaterial;
  internalLedMats: THREE.MeshStandardMaterial[];
  psuCablesGroup: THREE.Group;
  externalCables: Record<'monitor' | 'keyboard_usb1' | 'keyboard_usb2' | 'mouse_usb1' | 'mouse_usb2' | 'power_cable', THREE.Group>;
  componentGroups: Record<ComponentId, THREE.Group>;
  componentContacts: Record<ComponentId, THREE.Mesh>;
  fans: FanRig[];
  monitorScreen: MonitorScreenController;
  installedTransforms: Record<
    ComponentId,
    { pos: THREE.Vector3; rot: THREE.Euler; scale: number }
  >;
  dispose: () => void;
}

/** Sdílená geometrie ventilátoru se 7 tvarovanými lopatkami a nábojem */
function buildFanRotor(
  radius: number,
  depth: number,
  bladeMat: THREE.Material,
  hubMat: THREE.Material,
  bladeCount = 7,
): THREE.Group {
  const rotor = new THREE.Group();
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.28, radius * 0.28, depth * 0.85, 16),
    hubMat,
  );
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);

  const bladeGeo = new THREE.BoxGeometry(radius * 0.72, radius * 0.19, depth * 0.18);
  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.z = angle;
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(radius * 0.56, 0, 0);
    blade.rotation.x = 0.42;
    pivot.add(blade);
    rotor.add(pivot);
  }
  return rotor;
}

/** Vytvoří tenkou průhlednou zónu kontaktního stínu pod objektem na stole */
function makeContactShadow(
  tex: THREE.CanvasTexture,
  w: number,
  d: number,
  y = 0.008,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, d);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.renderOrder = 1;
  return mesh;
}

/** Oplete kabel hladkou TubeGeometry podél CatmullRomCurve3 */
function makeCableTube(
  points: THREE.Vector3[],
  radius: number,
  material: THREE.Material,
  tubularSegments = 28,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, 10, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

/** Přidá zástavbu zadní zásuvky/konektoru k jednomu kabelu */
function makePlugBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  accentMat?: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  g.add(body);
  if (accentMat) {
    const collar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, h * 0.72, d * 0.72), accentMat);
    collar.position.x = w * 0.46;
    g.add(collar);
  }
  return g;
}

export function buildAllPCAssets(maxAnisotropy: number): BuiltSceneAssets {
  const textures: THREE.Texture[] = [];
  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materialsToDispose.push(m);
    return m;
  };

  // --- Procedurální textury ---
  const deskTex = createDeskTexture(maxAnisotropy);
  trackTex(deskTex.map);
  trackTex(deskTex.bumpMap);
  const esdTex = trackTex(createESDMatTexture(maxAnisotropy));
  const moboTex = trackTex(createMotherboardTexture(maxAnisotropy));
  const cpuTex = trackTex(createCPUTexture(maxAnisotropy));
  const ssdTex = trackTex(createSSDTexture(maxAnisotropy));
  const psuTex = trackTex(createPSUTexture(maxAnisotropy));
  const gpuSideTex = trackTex(createGPUSideTexture(maxAnisotropy));
  const rearIOTex = trackTex(createRearIOShieldTexture(maxAnisotropy));
  const gpuRearTex = trackTex(createGPURearBracketTexture(maxAnisotropy));
  const psuRearTex = trackTex(createPSURearTexture(maxAnisotropy));
  const mouseTex = trackTex(createMouseHoneycombTexture(maxAnisotropy));
  const keybTex = trackTex(createKeyboardTexture(maxAnisotropy));
  const shadowTex = trackTex(createContactShadowTexture());
  const monitorScreen = createMonitorScreenController(maxAnisotropy);
  trackTex(monitorScreen.texture);

  // --- Sdílené PBR materiály (realistická barevná paleta podle předlohy) ---
  const matDesk = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: deskTex.map,
      bumpMap: deskTex.bumpMap,
      bumpScale: 0.015,
      roughness: 0.38,
      metalness: 0.04,
    }),
  );
  const matSteelLeg = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b414a,
      roughness: 0.42,
      metalness: 0.45,
    }),
  );
  const matESD = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: esdTex,
      roughness: 0.88,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const matCaseOuter = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2e343d,
      roughness: 0.42,
      metalness: 0.38,
    }),
  );
  const matCaseInner = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16191f,
      roughness: 0.72,
      metalness: 0.18,
    }),
  );
  const matSilverShroud = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb7bec7,
      roughness: 0.38,
      metalness: 0.48,
    }),
  );
  const matBrushedAlum = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbac2cc,
      roughness: 0.30,
      metalness: 0.78,
      clearcoat: 0.14,
    }),
  );
  const matCopper = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc97848,
      roughness: 0.30,
      metalness: 0.82,
    }),
  );
  const matGold = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9ad3c,
      roughness: 0.28,
      metalness: 0.88,
    }),
  );
  const matDarkPlastic = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x23272e,
      roughness: 0.56,
      metalness: 0.08,
    }),
  );
  const matRubber = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c1f24,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const matFanBlade = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x353b45,
      roughness: 0.38,
      metalness: 0.18,
    }),
  );
  const matCableBlack = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1f2329,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const matCableBraidedBlue = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8f98a3,
      roughness: 0.65,
      metalness: 0.18,
    }),
  );
  const matCableYellow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd8a33a,
      roughness: 0.68,
      metalness: 0.08,
    }),
  );

  // Emisní RGB LED materiály (decentní záře, při zapnutí PC se naplno rozzáří)
  const internalLedMats: THREE.MeshStandardMaterial[] = [];
  const makeLedMat = (hex: number) => {
    const m = trackMat(
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.55,
        roughness: 0.28,
        metalness: 0.06,
      }),
    );
    internalLedMats.push(m);
    return m;
  };
  const ledCyan = makeLedMat(0x22d3ee);
  const ledAmber = makeLedMat(0xf59e0b);
  const ledViolet = makeLedMat(0xa855f7);
  const ledRose = makeLedMat(0xf43f5e);
  const ledEmerald = makeLedMat(0x22c55e);

  const fans: FanRig[] = [];

  // =========================================================
  // 1) PRACOVNÍ STŮL, ANTISTATICKÁ PODLOŽKA A DÍLENSKÉ POZADÍ
  // =========================================================
  const deskGroup = new THREE.Group();
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.36, 7.6), matDesk);
  deskTop.position.set(0, -0.18, 0.15);
  deskTop.receiveShadow = true;
  deskGroup.add(deskTop);

  // Tenká zkosená kovová lišta na přední hraně stolu (bez koplanárního překryvu s deskou)
  const deskTrim = new THREE.Mesh(new THREE.BoxGeometry(15.64, 0.065, 0.06), matSteelLeg);
  deskTrim.position.set(0, -0.038, 3.968);
  deskGroup.add(deskTrim);

  // Ocelové nohy stolu
  const legGeo = new THREE.BoxGeometry(0.28, 5.2, 0.28);
  [
    [-7.1, -2.96, -3.1],
    [7.1, -2.96, -3.1],
    [-7.1, -2.96, 3.3],
    [7.1, -2.96, 3.3],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(legGeo, matSteelLeg);
    leg.position.set(lx, ly, lz);
    deskGroup.add(leg);
  });

  // Antistatická ESD podložka (spodní hrana 2 mm nad deskou proti z-fightingu)
  const esdMatMesh = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.018, 6.7), matESD);
  esdMatMesh.position.set(0, 0.011, 0.2);
  esdMatMesh.receiveShadow = true;
  deskGroup.add(esdMatMesh);

  // Olivově-zelená stěna pokoje + béžové akustické panely se zlatavým rámem (podle předlohy)
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8d9f5d,
      roughness: 0.92,
      metalness: 0.01,
    }),
  );
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(38, 18, 0.4), wallMat);
  backWall.position.set(0, 4.0, -7.2);
  backWall.receiveShadow = true;
  deskGroup.add(backWall);

  // Teplé krémově-béžové panely na zdi za stolem se dřevěnou lištou
  const panelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd0c194,
      roughness: 0.92,
      metalness: 0.01,
    }),
  );
  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc29e4a,
      roughness: 0.65,
      metalness: 0.06,
    }),
  );
  const panelBoard = new THREE.Mesh(new THREE.BoxGeometry(11.6, 8.6, 0.14), panelMat);
  panelBoard.position.set(-2.2, 3.6, -6.96);
  panelBoard.receiveShadow = true;
  deskGroup.add(panelBoard);
  // Tenké svislé dřevěné lišty oddělující akustické panely
  [-8.0, -2.2, 3.6].forEach((tx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 8.8, 0.2), trimMat);
    rail.position.set(tx, 3.6, -6.92);
    deskGroup.add(rail);
  });
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(11.78, 0.18, 0.2), trimMat);
  topRail.position.set(-2.2, 7.9, -6.92);
  deskGroup.add(topRail);

  // Decentní magnetická miska na šroubky & šroubovák vpravo vzadu na stole (dílenské detaily)
  const screwTray = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.36, 0.14, 24), matSteelLeg);
  screwTray.position.set(5.65, 0.09, -1.75);
  screwTray.castShadow = true;
  screwTray.receiveShadow = true;
  deskGroup.add(screwTray);
  const screwTrayInner = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 0.04, 24), matCaseInner);
  screwTrayInner.position.set(5.65, 0.155, -1.75);
  deskGroup.add(screwTrayInner);
  [
    [-0.14, -0.08],
    [0.12, -0.11],
    [0.08, 0.14],
    [-0.16, 0.10],
  ].forEach(([sx, sz]) => {
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 10), matBrushedAlum);
    screw.position.set(5.65 + sx, 0.18, -1.75 + sz);
    deskGroup.add(screw);
  });
  deskGroup.add(
    (() => {
      const s = makeContactShadow(shadowTex, 1.2, 1.2, 0.024);
      s.position.set(5.65, 0.024, -1.75);
      return s;
    })(),
  );

  // Křížový šroubovák ležící vedle zdroje
  const driverGroup = new THREE.Group();
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.095, 0.9, 14),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.52, metalness: 0.08 })),
  );
  handle.rotation.z = Math.PI / 2;
  driverGroup.add(handle);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.05, 10), matBrushedAlum);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = -0.95;
  driverGroup.add(shaft);
  driverGroup.position.set(5.85, 0.12, -0.75);
  driverGroup.rotation.y = 0.25;
  deskGroup.add(driverGroup);

  // =========================================================
  // 2) POČÍTAČOVÁ SKŘÍŇ + PEVNĚ OSAZENÁ ZÁKLADNÍ DESKA
  //    X: zadní stěna = -0.52, přední stěna = +3.92
  //    Y: gumové nožky 0..0.12, dno = 0.12, strop = 4.62
  //    Z: zadní plech = -1.96, otevřená bočnice = +0.24
  // =========================================================
  const caseGroup = new THREE.Group();

  // Kontaktní stín pod skříní
  const caseShadow = makeContactShadow(shadowTex, 5.4, 3.0, 0.024);
  caseShadow.position.set(1.7, 0.024, -0.86);
  caseGroup.add(caseShadow);

  // 4 gumové nožičky skříně
  const footGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.12, 16);
  [
    [-0.1, 0.06, -1.62],
    [3.5, 0.06, -1.62],
    [-0.1, 0.06, -0.10],
    [3.5, 0.06, -0.10],
  ].forEach(([fx, fy, fz]) => {
    const foot = new THREE.Mesh(footGeo, matRubber);
    foot.position.set(fx, fy, fz);
    caseGroup.add(foot);
  });

  // Dno a strop skříně (bez koplanárních hran s bočnicemi)
  const bottomPlate = new THREE.Mesh(new THREE.BoxGeometry(4.44, 0.08, 2.10), matCaseOuter);
  bottomPlate.position.set(1.7, 0.16, -0.81);
  bottomPlate.castShadow = true;
  bottomPlate.receiveShadow = true;
  caseGroup.add(bottomPlate);

  const topPlate = new THREE.Mesh(new THREE.BoxGeometry(4.44, 0.10, 2.10), matCaseOuter);
  topPlate.position.set(1.7, 4.57, -0.81);
  topPlate.castShadow = true;
  topPlate.receiveShadow = true;
  caseGroup.add(topPlate);

  // Prachový filtr / mřížka na stropě
  const topMesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.02, 1.45), matDarkPlastic);
  topMesh.position.set(1.5, 4.63, -0.86);
  caseGroup.add(topMesh);

  // Zadní boční stěna (plně kryje zadní hranu bez z-fightingu s bočními plechy)
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(4.494, 4.504, 0.12), matCaseInner);
  backPanel.position.set(1.705, 2.37, -1.92);
  backPanel.receiveShadow = true;
  backPanel.castShadow = true;
  caseGroup.add(backPanel);

  // Zadní čelní stěna skříně (I/O strana vlevo, vnější líc x = -0.54)
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(0.10, 4.316, 2.078), matCaseOuter);
  rearWall.position.set(-0.49, 2.36, -0.819);
  rearWall.castShadow = true;
  rearWall.receiveShadow = true;
  caseGroup.add(rearWall);

  // Přední panel skříně (vpravo, x = 3.86) s elegantním zkosením a sacími mřížkami
  const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.316, 2.078), matCaseOuter);
  frontPanel.position.set(3.86, 2.36, -0.819);
  frontPanel.castShadow = true;
  caseGroup.add(frontPanel);

  // Čelní perforovaná mřížka a dva přední RGB ventilátory
  const frontBezel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.9, 1.62), matDarkPlastic);
  frontBezel.position.set(3.96, 2.38, -0.86);
  caseGroup.add(frontBezel);

  [1.86, 3.22].forEach((fy) => {
    const fGroup = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.042, 10, 28),
      ledCyan,
    );
    ring.rotation.y = Math.PI / 2;
    fGroup.add(ring);
    const rotor = buildFanRotor(0.48, 0.14, matFanBlade, matBrushedAlum, 9);
    rotor.rotation.y = Math.PI / 2;
    fGroup.add(rotor);
    fGroup.position.set(3.74, fy, -0.86);
    caseGroup.add(fGroup);
    fans.push({ rotor, axis: 'z', ledRingMat: ledCyan, speedMultiplier: 1.0 });
  });

  // Zadní výfukový ventilátor uvnitř vlevo nahoře (čistý pohled zevnitř i zezadu)
  const rearFanGroup = new THREE.Group();
  const rearFanFrame = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.04, 10, 24),
    ledViolet,
  );
  rearFanFrame.rotation.y = Math.PI / 2;
  rearFanGroup.add(rearFanFrame);
  const rearRotor = buildFanRotor(0.42, 0.12, matFanBlade, matBrushedAlum, 7);
  rearRotor.rotation.y = Math.PI / 2;
  rearFanGroup.add(rearRotor);
  rearFanGroup.position.set(-0.32, 3.85, -0.78);
  caseGroup.add(rearFanGroup);
  fans.push({ rotor: rearRotor, axis: 'z', ledRingMat: ledViolet, speedMultiplier: 1.15 });

  // Stříbrný tenký rámeček kolem otevřeného otvoru bočnice (mimo rovinu dna/stropu)
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.08, 0.08), matSteelLeg);
  frameTop.position.set(1.7, 4.57, 0.25);
  caseGroup.add(frameTop);
  const frameBottom = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.06, 0.08), matSteelLeg);
  frameBottom.position.set(1.7, 0.16, 0.25);
  caseGroup.add(frameBottom);
  const frameRight = new THREE.Mesh(new THREE.BoxGeometry(0.10, 4.30, 0.08), matSteelLeg);
  frameRight.position.set(3.86, 2.36, 0.25);
  caseGroup.add(frameRight);

  // Světle stříbrná dělící přepážka nad prostorem pro PSU (s vůlí od bočních stěn)
  const psuShelf = new THREE.Mesh(new THREE.BoxGeometry(4.20, 0.06, 1.98), matSilverShroud);
  psuShelf.position.set(1.665, 1.12, -0.855);
  psuShelf.receiveShadow = true;
  caseGroup.add(psuShelf);

  // Jemný stavový LED pásek podél horního okraje interiéru
  const topLedStrip = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.04, 0.06), ledCyan);
  topLedStrip.position.set(1.7, 4.48, -0.35);
  caseGroup.add(topLedStrip);

  // Klikací tlačítko POWER nahoře vpředu na skříni
  const powerHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.05, 24), matSteelLeg);
  powerHousing.position.set(3.42, 4.64, -0.18);
  caseGroup.add(powerHousing);

  const powerButtonLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.2,
      roughness: 0.25,
      metalness: 0.3,
    }),
  );
  const powerButtonMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 0.07, 24),
    powerButtonLedMat,
  );
  powerButtonMesh.position.set(3.42, 4.66, -0.18);
  powerButtonMesh.userData = { isPowerButton: true };
  caseGroup.add(powerButtonMesh);

  // --- ZÁKLADNÍ DESKA (pevná součást skříně) ---
  const moboMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: moboTex,
      roughness: 0.48,
      metalness: 0.14,
    }),
  );
  const mobo = new THREE.Mesh(new THREE.BoxGeometry(2.58, 3.06, 0.07), moboMat);
  mobo.position.set(0.84, 2.77, -1.72);
  mobo.receiveShadow = true;
  caseGroup.add(mobo);

  // Hliníkové chladiče VRM a čipsetu (světlejší broušený kov pro jasné odlišení od zeleného PCB)
  const matMoboHeatsink = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8e99a8,
      roughness: 0.34,
      metalness: 0.62,
    }),
  );
  const vrmLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.32, 0.24), matMoboHeatsink);
  vrmLeft.position.set(0.08, 3.28, -1.58);
  caseGroup.add(vrmLeft);
  const vrmTop = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 0.22), matMoboHeatsink);
  vrmTop.position.set(0.68, 4.02, -1.58);
  caseGroup.add(vrmTop);
  const chipsetHeatsink = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.52, 0.16), matMoboHeatsink);
  chipsetHeatsink.position.set(1.62, 1.72, -1.62);
  caseGroup.add(chipsetHeatsink);

  // Patice procesoru (CPU socket + páčka)
  const socketBase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.08), matBrushedAlum);
  socketBase.position.set(0.82, 3.28, -1.66);
  caseGroup.add(socketBase);
  const socketCenter = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.09), matGold);
  socketCenter.position.set(0.82, 3.28, -1.655);
  caseGroup.add(socketCenter);

  // 2 svislé sloty DIMM pro RAM
  [1.47, 1.65].forEach((rx) => {
    const dimm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.24, 0.12), matDarkPlastic);
    dimm.position.set(rx, 3.28, -1.64);
    caseGroup.add(dimm);
    // Horní a dolní pojistné západky
    [3.92, 2.64].forEach((cy) => {
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.15), matBrushedAlum);
      latch.position.set(rx, cy, -1.63);
      caseGroup.add(latch);
    });
  });

  // M.2 SSD konektor a distanční sloupek
  const m2Conn = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.12), matDarkPlastic);
  m2Conn.position.set(0.44, 2.66, -1.64);
  caseGroup.add(m2Conn);
  const m2Standoff = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.12, 10), matGold);
  m2Standoff.rotation.x = Math.PI / 2;
  m2Standoff.position.set(1.26, 2.66, -1.64);
  caseGroup.add(m2Standoff);

  // Vyztužený dlouhý PCIe x16 slot pro grafickou kartu
  const pcieSlot = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.11, 0.16), matBrushedAlum);
  pcieSlot.position.set(0.68, 2.12, -1.63);
  caseGroup.add(pcieSlot);
  const pcieInner = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.05, 0.17), matDarkPlastic);
  pcieInner.position.set(0.68, 2.12, -1.62);
  caseGroup.add(pcieInner);

  // 24-pin konektor napájení na pravém okraji desky
  const atx24 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.16), matDarkPlastic);
  atx24.position.set(2.00, 3.05, -1.62);
  caseGroup.add(atx24);

  // Drobné kondenzátory kolem VRM
  const capGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.12, 10);
  for (let i = 0; i < 6; i++) {
    const cap = new THREE.Mesh(capGeo, matBrushedAlum);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(0.32, 2.86 + i * 0.17, -1.64);
    caseGroup.add(cap);
  }

  // --- ZADNÍ I/O PANEL KONEKTORŮ (strana x = -0.54, normála -X) ---
  const matPortCavity = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.92, metalness: 0.05 }),
  );
  const matUsbBlue = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38, metalness: 0.12 }),
  );
  const matChrome = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.24, metalness: 0.88 }),
  );
  const matSwitchRed = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.35, metalness: 0.05 }),
  );

  /** Pomocná funkce: vytvoří dutý kovový obdélníkový plášť se 4 tenkými stěnami (směr -X) */
  const buildHollowFrame = (
    outerW: number,
    outerH: number,
    depth: number,
    wall: number,
    shellMat: THREE.Material,
  ): THREE.Group => {
    const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(depth, wall, outerW), shellMat);
    top.position.y = (outerH - wall) / 2;
    g.add(top);
    const bot = new THREE.Mesh(new THREE.BoxGeometry(depth, wall, outerW), shellMat);
    bot.position.y = -(outerH - wall) / 2;
    g.add(bot);
    const left = new THREE.Mesh(new THREE.BoxGeometry(depth, outerH - wall * 2, wall), shellMat);
    left.position.z = -(outerW - wall) / 2;
    g.add(left);
    const right = new THREE.Mesh(new THREE.BoxGeometry(depth, outerH - wall * 2, wall), shellMat);
    right.position.z = (outerW - wall) / 2;
    g.add(right);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.02, outerH - wall * 2, outerW - wall * 2), matPortCavity);
    back.position.x = depth * 0.26;
    g.add(back);
    return g;
  };

  /** Pomocná funkce: vytvoří extrudovaný dutý tvar portu orientovaný směrem k -X */
  const buildExtrudedPort = (
    outerPts: [number, number][],
    holePts: [number, number][],
    depth: number,
    rimMat: THREE.Material,
  ): THREE.Group => {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    outerPts.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
    shape.closePath();

    const hole = new THREE.Path();
    holePts.forEach(([x, y], i) => (i === 0 ? hole.moveTo(x, y) : hole.lineTo(x, y)));
    hole.closePath();
    shape.holes.push(hole);

    const rimGeo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 });
    rimGeo.center();
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.y = -Math.PI / 2;
    g.add(rim);

    // Tmavé dno dutiny
    const cavityShape = new THREE.Shape();
    holePts.forEach(([x, y], i) => (i === 0 ? cavityShape.moveTo(x, y) : cavityShape.lineTo(x, y)));
    cavityShape.closePath();
    const cavityGeo = new THREE.ShapeGeometry(cavityShape);
    const cavity = new THREE.Mesh(cavityGeo, matPortCavity);
    cavity.rotation.y = -Math.PI / 2;
    cavity.position.x = depth * 0.16;
    g.add(cavity);
    return g;
  };

  // Štít I/O základní desky s procedurální texturou popisků a ikon
  const ioShieldBox = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.66, 0.76), matBrushedAlum);
  ioShieldBox.position.set(-0.54, 3.10, -1.48);
  caseGroup.add(ioShieldBox);
  const ioFaceplate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 1.66),
    trackMat(new THREE.MeshStandardMaterial({ map: rearIOTex, roughness: 0.45, metalness: 0.25 })),
  );
  ioFaceplate.rotation.y = -Math.PI / 2;
  ioFaceplate.position.set(-0.575, 3.10, -1.48);
  caseGroup.add(ioFaceplate);

  // Dva výrazné duté USB-A 3.2 porty (modrý jazyk + 4 zlaté kontakty uvnitř)
  [3.44, 3.04].forEach((uy) => {
    const usbGroup = buildHollowFrame(0.28, 0.135, 0.085, 0.018, matChrome);
    usbGroup.position.set(-0.60, uy, -1.48);
    // Modrý jazyk USB 3.0 v dolní polovině dutiny
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.032, 0.215), matUsbBlue);
    tongue.position.set(-0.004, -0.022, 0);
    usbGroup.add(tongue);
    // 4 zlaté kontakty viditelné na horní straně jazyka
    for (let p = 0; p < 4; p++) {
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.01, 0.02), matGold);
      pin.position.set(-0.008, -0.002, -0.072 + p * 0.048);
      usbGroup.add(pin);
    }
    caseGroup.add(usbGroup);
  });

  // RJ-45 Ethernet (LAN) port se stupňovitým zářezem, 8 zlatými piny a 2 LED diodami
  const lanGroup = new THREE.Group();
  lanGroup.position.set(-0.60, 2.74, -1.48);
  const lanShell = buildExtrudedPort(
    [
      [-0.105, -0.09],
      [0.105, -0.09],
      [0.105, 0.09],
      [-0.105, 0.09],
    ],
    [
      [-0.082, -0.038],
      [-0.038, -0.038],
      [-0.038, -0.070],
      [0.038, -0.070],
      [0.038, -0.038],
      [0.082, -0.038],
      [0.082, 0.068],
      [-0.082, 0.068],
    ],
    0.082,
    matChrome,
  );
  lanGroup.add(lanShell);
  for (let p = 0; p < 8; p++) {
    const lPin = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.022, 0.009), matGold);
    lPin.position.set(-0.01, 0.050, -0.06 + p * 0.017);
    lanGroup.add(lPin);
  }
  const lanLedGreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.028, 0.036),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.45, roughness: 0.3 })),
  );
  lanLedGreen.position.set(-0.03, 0.092, -0.075);
  lanGroup.add(lanLedGreen);
  const lanLedAmber = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.028, 0.036),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.3 })),
  );
  lanLedAmber.position.set(-0.03, 0.092, 0.075);
  lanGroup.add(lanLedAmber);
  caseGroup.add(lanGroup);

  // 3× Audio 3.5 mm jack (barevný plastový kroužek + kovový límec + tmavý dutý otvor)
  [
    { hex: 0x22c55e, z: -1.63 },
    { hex: 0xf43f5e, z: -1.48 },
    { hex: 0x3b82f6, z: -1.33 },
  ].forEach(({ hex, z }) => {
    const jGroup = new THREE.Group();
    jGroup.position.set(-0.59, 2.46, z);
    const outerRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.05, 18),
      trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.4, metalness: 0.08 })),
    );
    outerRing.rotation.z = Math.PI / 2;
    jGroup.add(outerRing);
    const metalRim = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.008, 8, 18), matChrome);
    metalRim.rotation.y = Math.PI / 2;
    metalRim.position.x = -0.026;
    jGroup.add(metalRim);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.054, 14), matPortCavity);
    bore.rotation.z = Math.PI / 2;
    bore.position.x = -0.004;
    jGroup.add(bore);
    caseGroup.add(jGroup);
  });

  // Kruhová mřížka zadního výfukového ventilátoru (na vnější stěně skříně)
  const rearGrille = new THREE.Group();
  rearGrille.position.set(-0.556, 3.55, -0.56);
  const grilleBack = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), matPortCavity);
  grilleBack.rotation.y = -Math.PI / 2;
  rearGrille.add(grilleBack);
  [0.14, 0.25, 0.36, 0.44].forEach((rad) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.012, 6, 28), matSteelLeg);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = -0.008;
    rearGrille.add(ring);
  });
  for (let i = 0; i < 4; i++) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.86, 0.018), matSteelLeg);
    strut.rotation.x = (i * Math.PI) / 4;
    strut.position.x = -0.008;
    rearGrille.add(strut);
  }
  caseGroup.add(rearGrille);

  // --- ZADNÍ ZÁSLEPKA GRAFICKÉ KARTY (HDMI lichoběžník + 2× DisplayPort D-tvar) ---
  const gpuBracket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 1.24), matSteelLeg);
  gpuBracket.position.set(-0.54, 2.08, -1.24);
  caseGroup.add(gpuBracket);
  const gpuRearFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.24, 0.44),
    trackMat(new THREE.MeshStandardMaterial({ map: gpuRearTex, roughness: 0.48, metalness: 0.28 })),
  );
  gpuRearFace.rotation.y = -Math.PI / 2;
  gpuRearFace.position.set(-0.575, 2.08, -1.24);
  caseGroup.add(gpuRearFace);

  // Pravý lichoběžníkový tvar portu HDMI (z = -1.16, y = 2.12)
  const hdmiGroup = buildExtrudedPort(
    [
      [-0.125, 0.058],
      [0.125, 0.058],
      [0.125, -0.012],
      [0.088, -0.058],
      [-0.088, -0.058],
      [-0.125, -0.012],
    ],
    [
      [-0.098, 0.036],
      [0.098, 0.036],
      [0.098, -0.008],
      [0.068, -0.036],
      [-0.068, -0.036],
      [-0.098, -0.008],
    ],
    0.072,
    matGold,
  );
  hdmiGroup.position.set(-0.60, 2.12, -1.16);
  const hdmiPinStrip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.014, 0.16), matGold);
  hdmiPinStrip.position.set(-0.006, 0.005, 0);
  hdmiGroup.add(hdmiPinStrip);
  caseGroup.add(hdmiGroup);

  // Dva sousední DisplayPort (DP) porty s typickým asymetrickým zkoseným rohem
  [-1.54, -0.84].forEach((dpZ) => {
    const dpGroup = buildExtrudedPort(
      [
        [-0.115, 0.054],
        [0.115, 0.054],
        [0.115, -0.054],
        [-0.075, -0.054],
        [-0.115, -0.014],
      ],
      [
        [-0.092, 0.034],
        [0.092, 0.034],
        [0.092, -0.034],
        [-0.060, -0.034],
        [-0.092, -0.006],
      ],
      0.068,
      matChrome,
    );
    dpGroup.position.set(-0.598, 2.12, dpZ);
    const dpTongue = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.014, 0.15), matDarkPlastic);
    dpTongue.position.set(-0.006, 0, 0);
    dpGroup.add(dpTongue);
    caseGroup.add(dpGroup);
  });

  // Další 3 rozšiřovací PCIe záslepky pod grafickou kartou
  [1.72, 1.49, 1.26].forEach((sy) => {
    const slotCover = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 1.22), matSteelLeg);
    slotCover.position.set(-0.555, sy, -1.24);
    caseGroup.add(slotCover);
    for (let v = 0; v < 4; v++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.042, 0.22), matPortCavity);
      vent.position.set(-0.558, sy, -1.62 + v * 0.26);
      caseGroup.add(vent);
    }
    const thumbScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 10), matBrushedAlum);
    thumbScrew.rotation.z = Math.PI / 2;
    thumbScrew.position.set(-0.585, sy, -0.68);
    caseGroup.add(thumbScrew);
  });

  // --- ZADNÍ STĚNA ZDROJE (PSU): IEC C14 230V tříkolíková zásuvka + červený vypínač I/O ---
  const psuRearBox = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 1.44), matDarkPlastic);
  psuRearBox.position.set(-0.54, 0.62, -0.78);
  caseGroup.add(psuRearBox);
  const psuRearFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.44, 0.78),
    trackMat(new THREE.MeshStandardMaterial({ map: psuRearTex, roughness: 0.55, metalness: 0.22 })),
  );
  psuRearFace.rotation.y = -Math.PI / 2;
  psuRearFace.position.set(-0.575, 0.62, -0.78);
  caseGroup.add(psuRearFace);

  // IEC C14 zásuvka se zkosenými horními rohy a 3 mosaznými kolíky (střed z = -0.92, y = 0.62)
  const iecGroup = buildExtrudedPort(
    [
      [-0.17, -0.135],
      [0.17, -0.135],
      [0.17, 0.055],
      [0.10, 0.135],
      [-0.10, 0.135],
      [-0.17, 0.055],
    ],
    [
      [-0.132, -0.098],
      [0.132, -0.098],
      [0.132, 0.042],
      [0.075, 0.102],
      [-0.075, 0.102],
      [-0.132, 0.042],
    ],
    0.09,
    matDarkPlastic,
  );
  iecGroup.position.set(-0.605, 0.62, -0.92);
  // Tři mosazné svislé kolíky IEC C14 (horní střed = uzemnění, dolní vlevo a vpravo = L / N)
  [
    { y: 0.042, z: 0 },
    { y: -0.042, z: -0.068 },
    { y: -0.042, z: 0.068 },
  ].forEach((pr) => {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.058, 0.022), matGold);
    prong.position.set(-0.014, pr.y, pr.z);
    iecGroup.add(prong);
  });
  caseGroup.add(iecGroup);

  // Červený kolébkový vypínač I / O vedle zásuvky (z = -1.28, y = 0.62)
  const switchBezel = buildHollowFrame(0.18, 0.24, 0.07, 0.022, matDarkPlastic);
  switchBezel.position.set(-0.598, 0.62, -1.28);
  const switchPaddle = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.18, 0.12), matSwitchRed);
  switchPaddle.position.set(-0.018, 0, 0);
  switchPaddle.rotation.z = -0.18;
  switchBezel.add(switchPaddle);
  caseGroup.add(switchBezel);

  // --- VNITŘNÍ NAPÁJECÍ KABELY (zobrazí se po osazení PSU) ---
  const psuCablesGroup = new THREE.Group();
  psuCablesGroup.visible = false;
  // 24-pin ATX svazek
  psuCablesGroup.add(
    makeCableTube(
      [
        new THREE.Vector3(1.32, 0.64, -1.02),
        new THREE.Vector3(2.26, 0.85, -1.26),
        new THREE.Vector3(2.38, 2.05, -1.42),
        new THREE.Vector3(2.32, 2.95, -1.52),
        new THREE.Vector3(2.02, 3.05, -1.60),
      ],
      0.068,
      matCableBraidedBlue,
    ),
  );
  // 8-pin EPS CPU kabel nahoru
  psuCablesGroup.add(
    makeCableTube(
      [
        new THREE.Vector3(1.26, 0.72, -1.42),
        new THREE.Vector3(0.45, 0.92, -1.66),
        new THREE.Vector3(-0.08, 2.45, -1.70),
        new THREE.Vector3(0.08, 3.92, -1.64),
        new THREE.Vector3(0.24, 4.18, -1.62),
      ],
      0.042,
      matCableBlack,
    ),
  );
  // PCIe napájecí kabel do grafické karty
  psuCablesGroup.add(
    makeCableTube(
      [
        new THREE.Vector3(1.30, 0.76, -0.78),
        new THREE.Vector3(1.88, 1.32, -0.68),
        new THREE.Vector3(1.66, 1.98, -0.72),
        new THREE.Vector3(1.32, 2.12, -0.82),
      ],
      0.046,
      matCableYellow,
    ),
  );
  caseGroup.add(psuCablesGroup);

  // =========================================================
  // 3) 10 DETAILNÍCH 3D KOMPONENT
  // =========================================================
  const componentGroups = {} as Record<ComponentId, THREE.Group>;
  const componentContacts = {} as Record<ComponentId, THREE.Mesh>;

  const registerComponent = (
    id: ComponentId,
    group: THREE.Group,
    shadowW: number,
    shadowD: number,
    deskPos: [number, number, number],
    deskRot: [number, number, number],
  ) => {
    group.position.set(...deskPos);
    group.rotation.set(...deskRot);
    group.userData = { componentId: id };
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.userData.componentId = id;
      }
    });
    const shadow = makeContactShadow(shadowTex, shadowW, shadowD, 0.015);
    shadow.position.set(deskPos[0], 0.021, deskPos[2]);
    componentContacts[id] = shadow;
    deskGroup.add(shadow);
    componentGroups[id] = group;
  };

  // --- CPU (Procesor) ---
  const cpuGroup = new THREE.Group();
  const cpuPcb = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.036, 0.54),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x0e5e46, roughness: 0.48, metalness: 0.25 })),
  );
  cpuPcb.position.y = 0.02;
  cpuGroup.add(cpuPcb);
  const cpuPads = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.012, 0.46), matGold);
  cpuPads.position.y = 0.006;
  cpuGroup.add(cpuPads);
  const cpuIhs = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.048, 0.42),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: cpuTex,
        roughness: 0.26,
        metalness: 0.88,
      }),
    ),
  );
  cpuIhs.position.y = 0.056;
  cpuGroup.add(cpuIhs);
  registerComponent('cpu', cpuGroup, 0.9, 0.9, [-2.65, 0.02, 2.25], [0, 0.14, 0]);

  // --- CPU Cooler (Věžový chladič s měděnými heatpipes a větrákem) ---
  const coolerGroup = new THREE.Group();
  const coolerBase = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.10, 0.50), matCopper);
  coolerBase.position.y = 0.05;
  coolerGroup.add(coolerBase);
  // 4 měděné heatpipes
  [-0.16, -0.06, 0.06, 0.16].forEach((hx) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.58, 10), matCopper);
    pipe.position.set(hx, 0.34, -0.08);
    coolerGroup.add(pipe);
    const pipe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.58, 10), matCopper);
    pipe2.position.set(hx, 0.34, 0.08);
    coolerGroup.add(pipe2);
  });
  // Hliníkové žebroví
  for (let i = 0; i < 9; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.018, 0.46), matBrushedAlum);
    fin.position.y = 0.20 + i * 0.058;
    coolerGroup.add(fin);
  }
  const coolerCap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.48), matDarkPlastic);
  coolerCap.position.y = 0.72;
  coolerGroup.add(coolerCap);
  // Boční rámeček ventilátoru + rotor (na straně +X pro správné proudění vzduchu k zadnímu ventilátoru)
  const cFanFrame = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.032, 10, 24), ledAmber);
  cFanFrame.rotation.y = Math.PI / 2;
  cFanFrame.position.set(0.38, 0.42, 0);
  coolerGroup.add(cFanFrame);
  const cpuFanRotor = buildFanRotor(0.26, 0.09, matFanBlade, matBrushedAlum, 7);
  cpuFanRotor.rotation.y = Math.PI / 2;
  cpuFanRotor.position.set(0.38, 0.42, 0);
  coolerGroup.add(cpuFanRotor);
  fans.push({ rotor: cpuFanRotor, axis: 'z', ledRingMat: ledAmber, speedMultiplier: 1.5 });
  registerComponent('cooler', coolerGroup, 1.15, 1.05, [-1.05, 0.02, 2.15], [0, -0.55, 0]);

  // --- RAM (2 moduly DDR5) ---
  const ramGroup = new THREE.Group();
  [-0.09, 0.09].forEach((offsetX) => {
    const stick = new THREE.Group();
    const heatsink = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.34, 1.18), matSteelLeg);
    heatsink.position.y = 0.20;
    stick.add(heatsink);
    const pins = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.06, 1.12), matGold);
    pins.position.y = 0.03;
    stick.add(pins);
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.048, 1.14), ledViolet);
    lightBar.position.y = 0.38;
    stick.add(lightBar);
    stick.position.x = offsetX;
    ramGroup.add(stick);
  });
  registerComponent('ram', ramGroup, 0.65, 1.55, [0.55, 0.02, 2.25], [0, 0.08, 0]);

  // --- SSD (M.2 NVMe) ---
  const ssdGroup = new THREE.Group();
  const ssdBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.032, 0.24),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: ssdTex,
        roughness: 0.38,
        metalness: 0.45,
      }),
    ),
  );
  ssdBody.position.y = 0.02;
  ssdGroup.add(ssdBody);
  const ssdChip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.17), matDarkPlastic);
  ssdChip.position.set(-0.18, 0.044, 0);
  ssdGroup.add(ssdChip);
  const ssdConn = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.034, 0.22), matGold);
  ssdConn.position.set(-0.42, 0.02, 0);
  ssdGroup.add(ssdConn);
  registerComponent('ssd', ssdGroup, 1.2, 0.6, [2.05, 0.02, 2.25], [0, -0.06, 0]);

  // --- GPU (Grafická karta se 2 ventilátory) ---
  const gpuGroup = new THREE.Group();
  const gpuBody = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.38, 0.94), matCaseOuter);
  gpuBody.position.y = 0.21;
  gpuGroup.add(gpuBody);
  // Čelní štítek GPU (na straně +Z)
  const gpuFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.26, 0.30),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: gpuSideTex,
        roughness: 0.4,
        metalness: 0.35,
      }),
    ),
  );
  gpuFace.position.set(0.02, 0.21, 0.475);
  gpuGroup.add(gpuFace);
  // LED proužek na hraně
  const gpuLed = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.035, 0.04), ledRose);
  gpuLed.position.set(0.02, 0.38, 0.47);
  gpuGroup.add(gpuLed);
  // Backplate nahoře
  const gpuBackplate = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.025, 0.92), matSteelLeg);
  gpuBackplate.position.y = 0.41;
  gpuGroup.add(gpuBackplate);
  // Dva ventilátory na spodní straně (-Y)
  [-0.58, 0.56].forEach((gx) => {
    const fRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.028, 8, 22), matSteelLeg);
    fRing.rotation.x = Math.PI / 2;
    fRing.position.set(gx, 0.015, 0);
    gpuGroup.add(fRing);
    const gRotor = buildFanRotor(0.34, 0.08, matFanBlade, matBrushedAlum, 9);
    gRotor.rotation.x = Math.PI / 2;
    gRotor.position.set(gx, 0.015, 0);
    gpuGroup.add(gRotor);
    fans.push({ rotor: gRotor, axis: 'z', speedMultiplier: 1.35 });
  });
  // Zlatý konektor PCIe vzadu (-Z)
  const gpuPins = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.04, 0.14), matGold);
  gpuPins.position.set(-0.28, 0.32, -0.52);
  gpuGroup.add(gpuPins);
  // Kovová záslepka HDMI výstupu (-X)
  const gpuIo = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.98), matBrushedAlum);
  gpuIo.position.set(-1.22, 0.22, 0);
  gpuGroup.add(gpuIo);
  registerComponent('gpu', gpuGroup, 2.9, 1.4, [3.95, 0.02, 2.15], [0, -0.22, 0]);

  // --- PSU (Stříbrný napájecí zdroj 650 W jako v předloze) ---
  const psuGroup = new THREE.Group();
  const psuBody = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.84, 1.28), matSilverShroud);
  psuBody.position.y = 0.42;
  psuGroup.add(psuBody);
  const psuLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(1.24, 0.62),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: psuTex,
        roughness: 0.42,
        metalness: 0.25,
      }),
    ),
  );
  psuLabel.position.set(0, 0.42, 0.646);
  psuGroup.add(psuLabel);
  // Větrací mřížka nahoře s rotorem
  const psuFanRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.03, 8, 22), matSteelLeg);
  psuFanRing.rotation.x = Math.PI / 2;
  psuFanRing.position.set(0, 0.845, 0);
  psuGroup.add(psuFanRing);
  const psuRotor = buildFanRotor(0.43, 0.06, matFanBlade, matBrushedAlum, 7);
  psuRotor.rotation.x = Math.PI / 2;
  psuRotor.position.set(0, 0.84, 0);
  psuGroup.add(psuRotor);
  fans.push({ rotor: psuRotor, axis: 'z', speedMultiplier: 0.9 });
  // AC vstupní zásuvka na straně -X
  const psuAc = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.30), matDarkPlastic);
  psuAc.position.set(-0.79, 0.42, 0);
  psuGroup.add(psuAc);
  registerComponent('psu', psuGroup, 2.0, 1.75, [5.55, 0.02, 0.55], [0, -0.35, 0]);

  // --- MONITOR (stojí na stole, kliknutím vybereš jeho HDMI kabel) ---
  const monitorGroup = new THREE.Group();
  const monBase = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 1.05), matSteelLeg);
  monBase.position.y = 0.04;
  monitorGroup.add(monBase);
  const monStand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.48, 0.20), matSteelLeg);
  monStand.position.set(0, 0.78, -0.22);
  monitorGroup.add(monStand);
  const monBack = new THREE.Mesh(new THREE.BoxGeometry(3.56, 2.08, 0.14), matDarkPlastic);
  monBack.position.set(0, 1.98, 0.02);
  monitorGroup.add(monBack);
  const monScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: monitorScreen.texture,
      emissive: 0xffffff,
      emissiveMap: monitorScreen.texture,
      emissiveIntensity: 0.26,
      roughness: 0.38,
      metalness: 0.04,
    }),
  );
  const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(3.38, 1.90), monScreenMat);
  monScreen.position.set(0, 1.98, 0.095);
  monitorGroup.add(monScreen);
  const monLed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.03), ledEmerald);
  monLed.position.set(1.42, 0.99, 0.095);
  monitorGroup.add(monLed);
  registerComponent('monitor', monitorGroup, 2.6, 1.45, [-4.45, 0.02, -0.95], [0, 0.24, 0]);

  // --- KLÁVESNICE (USB) ---
  const kbGroup = new THREE.Group();
  const kbBase = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.12, 0.94), matSteelLeg);
  kbBase.position.y = 0.06;
  kbGroup.add(kbBase);
  const kbKeys = new THREE.Mesh(
    new THREE.PlaneGeometry(2.44, 0.84),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: keybTex,
        roughness: 0.65,
        metalness: 0.05,
      }),
    ),
  );
  kbKeys.rotation.x = -Math.PI / 2;
  kbKeys.position.y = 0.125;
  kbGroup.add(kbKeys);
  registerComponent('keyboard', kbGroup, 3.0, 1.25, [-3.95, 0.02, 0.85], [0, 0.08, 0]);

  // --- MYŠ (USB) — realistická ergonomická voštinová herní myš podle předlohy ---
  const mouseGroup = new THREE.Group();
  const matMouseShell = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: mouseTex,
      roughness: 0.34,
      metalness: 0.08,
      clearcoat: 0.24,
      clearcoatRoughness: 0.28,
    }),
  );
  const matMouseSolid = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      roughness: 0.36,
      metalness: 0.1,
    }),
  );
  // Vlastní tmavé materiály pro myš (nesdílené se skříní, aby hover myši neobarvil zadní porty!)
  const matMouseDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2228,
      roughness: 0.62,
      metalness: 0.08,
    }),
  );
  const matMouseCavity = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f1217,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );
  const matMouseRubber = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181b21,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );

  // Vytvarovaný půdorys ergonomické myši (širší opěrka dlaně vzadu, mírně zúžený pas, zkosená přední tlačítka)
  const makeMousePlanShape = (scale = 1) => {
    const s = new THREE.Shape();
    s.moveTo(-0.18 * scale, -0.44 * scale);
    s.quadraticCurveTo(-0.26 * scale, -0.42 * scale, -0.26 * scale, -0.20 * scale);
    s.quadraticCurveTo(-0.22 * scale, -0.02 * scale, -0.27 * scale, 0.18 * scale);
    s.quadraticCurveTo(-0.27 * scale, 0.44 * scale, 0, 0.46 * scale);
    s.quadraticCurveTo(0.27 * scale, 0.44 * scale, 0.27 * scale, 0.18 * scale);
    s.quadraticCurveTo(0.22 * scale, -0.02 * scale, 0.26 * scale, -0.20 * scale);
    s.quadraticCurveTo(0.26 * scale, -0.42 * scale, 0.18 * scale, -0.44 * scale);
    s.quadraticCurveTo(0, -0.47 * scale, -0.18 * scale, -0.44 * scale);
    return s;
  };

  // Spodní matná černá základna
  const baseGeo = new THREE.ExtrudeGeometry(makeMousePlanShape(1.0), {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  baseGeo.rotateX(Math.PI / 2);
  const mouseBase = new THREE.Mesh(baseGeo, matMouseDark);
  mouseBase.position.y = 0.055;
  mouseBase.castShadow = true;
  mouseGroup.add(mouseBase);

  // Tenký světelný RGB proužek kolem základny
  const matMouseRgb = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0xa855f7,
      emissiveIntensity: 0.55,
      roughness: 0.28,
    }),
  );
  const rgbBaseGeo = new THREE.ExtrudeGeometry(makeMousePlanShape(0.985), {
    depth: 0.012,
    bevelEnabled: false,
  });
  rgbBaseGeo.rotateX(Math.PI / 2);
  const mouseRgbRim = new THREE.Mesh(rgbBaseGeo, matMouseRgb);
  mouseRgbRim.position.y = 0.072;
  mouseGroup.add(mouseRgbRim);

  // Vytvarovaný klenutý hřbet myši: horní plocha = voštinová textura, bočnice = hladký korálový plast (bez roztažení UV!)
  const humpGeo = new THREE.ExtrudeGeometry(makeMousePlanShape(0.94), {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.048,
    bevelSize: 0.022,
    bevelSegments: 4,
  });
  humpGeo.rotateX(Math.PI / 2);
  const hPos = humpGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    const x = hPos.getX(i);
    const y = hPos.getY(i);
    const z = hPos.getZ(i);
    if (y > -0.01) {
      const zNorm = THREE.MathUtils.clamp((z + 0.48) / 0.96, 0, 1);
      const arch = Math.sin(Math.pow(zNorm, 0.85) * Math.PI);
      const sideRound = Math.max(0.35, 1 - Math.pow(x / 0.28, 2) * 0.44);
      hPos.setY(i, y + arch * sideRound * 0.125 - (1 - zNorm) * 0.055);
    }
  }
  humpGeo.computeVertexNormals();
  // Oddělí horní čepičku (normála Y > 0.65) od svislých stěn, aby se voštinový vzor nikdy nenatahoval!
  const hNorm = humpGeo.attributes.normal;
  const hUv = humpGeo.attributes.uv;
  const triCount = hPos.count / 3;
  humpGeo.clearGroups();
  for (let t = 0; t < triCount; t++) {
    const ny =
      (hNorm.getY(t * 3) + hNorm.getY(t * 3 + 1) + hNorm.getY(t * 3 + 2)) / 3;
    humpGeo.addGroup(t * 3, 3, ny > 0.62 ? 0 : 1);
  }
  for (let i = 0; i < hPos.count; i++) {
    const u = (hPos.getX(i) + 0.28) / 0.56;
    const v = (hPos.getZ(i) + 0.48) / 0.96;
    hUv.setXY(i, u, v);
  }
  hUv.needsUpdate = true;
  const mouseHump = new THREE.Mesh(humpGeo, [matMouseShell, matMouseSolid]);
  mouseHump.position.y = 0.155;
  mouseHump.castShadow = true;
  mouseGroup.add(mouseHump);

  // Černá prostřední spára oddělující levé a pravé tlačítko (nízko a čistě zapuštěná)
  const splitGap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.36), matMouseCavity);
  splitGap.position.set(0, 0.155, -0.27);
  splitGap.rotation.x = 0.24;
  mouseGroup.add(splitGap);

  // Hladká oddělená levá a pravá tlačítková pádla
  [-0.102, 0.102].forEach((bx) => {
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.30), matMouseSolid);
    btn.position.set(bx, 0.156, -0.28);
    btn.rotation.x = 0.25;
    btn.rotation.z = bx < 0 ? 0.05 : -0.05;
    mouseGroup.add(btn);
  });

  // Zapuštěné pouzdro kolečka, pogumované kolečko se svítícím RGB okrajem a DPI tlačítko
  const wheelWell = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.036, 0.19), matMouseCavity);
  wheelWell.position.set(0, 0.162, -0.25);
  wheelWell.rotation.x = 0.22;
  mouseGroup.add(wheelWell);

  const wheelTire = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.044, 20), matMouseRubber);
  wheelTire.rotation.z = Math.PI / 2;
  wheelTire.position.set(0, 0.196, -0.25);
  mouseGroup.add(wheelTire);

  const matWheelGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    }),
  );
  [-0.023, 0.023].forEach((wx) => {
    const wGlow = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.007, 8, 18), matWheelGlow);
    wGlow.rotation.y = Math.PI / 2;
    wGlow.position.set(wx, 0.196, -0.25);
    mouseGroup.add(wGlow);
  });

  const dpiBtn = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.024, 0.062), matMouseDark);
  dpiBtn.position.set(0, 0.215, -0.105);
  dpiBtn.rotation.x = 0.14;
  mouseGroup.add(dpiBtn);

  // Dvě matně černá boční palcová tlačítka na levé straně (-X)
  [-0.14, 0.02].forEach((tz) => {
    const sideBtn = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.046, 0.12), matMouseDark);
    sideBtn.position.set(-0.245, 0.135, tz);
    sideBtn.rotation.y = tz < -0.05 ? 0.08 : -0.04;
    mouseGroup.add(sideBtn);
  });

  // Přední průchodka kabelu (strain relief) na čele (-Z)
  const cableBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.11, 10), matMouseDark);
  cableBoot.rotation.x = Math.PI / 2;
  cableBoot.position.set(0, 0.06, -0.48);
  mouseGroup.add(cableBoot);

  registerComponent('mouse', mouseGroup, 0.78, 1.15, [-1.85, 0.02, 0.92], [0, -0.18, 0]);

  // --- NAPÁJECÍ KABEL 230 V (stočený kabel se zástrčkou IEC C13) ---
  const pCableGroup = new THREE.Group();
  const coilMat = matCableBlack;
  for (let i = 0; i < 3; i++) {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(0.32 + i * 0.045, 0.038, 10, 28),
      coilMat,
    );
    loop.rotation.x = Math.PI / 2;
    loop.position.y = 0.05 + i * 0.045;
    pCableGroup.add(loop);
  }
  const c13Plug = makePlugBox(0.28, 0.16, 0.22, matDarkPlastic, matGold);
  c13Plug.position.set(0.42, 0.08, 0.0);
  pCableGroup.add(c13Plug);
  registerComponent('power_cable', pCableGroup, 1.2, 1.2, [-5.65, 0.02, 1.95], [0, 0.35, 0]);

  // =========================================================
  // 4) VNĚJŠÍ KABELY (zobrazí se po zapojení v Fázi 2)
  // =========================================================
  const makeExternalCableGroup = (
    points: THREE.Vector3[],
    plugPos: THREE.Vector3,
    accentMat: THREE.Material,
  ): THREE.Group => {
    const g = new THREE.Group();
    g.visible = false;
    g.add(makeCableTube(points, 0.042, matCableBlack, 32));
    const plug = makePlugBox(0.24, 0.14, 0.18, matDarkPlastic, accentMat);
    plug.position.copy(plugPos);
    g.add(plug);
    caseGroup.add(g);
    return g;
  };

  const matBlueAccent = trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 }));
  const matYellowAccent = trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35 }));
  const matRoseAccent = trackMat(new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.35 }));

  const externalCables = {
    monitor: makeExternalCableGroup(
      [
        new THREE.Vector3(-4.45, 1.15, -1.25),
        new THREE.Vector3(-3.35, 0.65, -2.05),
        new THREE.Vector3(-1.95, 1.25, -1.95),
        new THREE.Vector3(-1.15, 1.95, -1.42),
        new THREE.Vector3(-0.62, 2.12, -1.16),
      ],
      new THREE.Vector3(-0.70, 2.12, -1.16),
      matBlueAccent,
    ),
    keyboard_usb1: makeExternalCableGroup(
      [
        new THREE.Vector3(-3.88, 0.08, 0.38),
        new THREE.Vector3(-3.25, 0.12, -1.10),
        new THREE.Vector3(-2.15, 0.85, -2.18),
        new THREE.Vector3(-1.18, 2.90, -1.86),
        new THREE.Vector3(-0.62, 3.44, -1.48),
      ],
      new THREE.Vector3(-0.70, 3.44, -1.48),
      matBlueAccent,
    ),
    keyboard_usb2: makeExternalCableGroup(
      [
        new THREE.Vector3(-3.88, 0.08, 0.38),
        new THREE.Vector3(-3.15, 0.12, -1.20),
        new THREE.Vector3(-2.05, 0.90, -2.12),
        new THREE.Vector3(-1.12, 2.55, -1.84),
        new THREE.Vector3(-0.62, 3.04, -1.48),
      ],
      new THREE.Vector3(-0.70, 3.04, -1.48),
      matBlueAccent,
    ),
    mouse_usb1: makeExternalCableGroup(
      [
        new THREE.Vector3(-1.95, 0.08, 0.44),
        new THREE.Vector3(-1.82, 0.10, -0.95),
        new THREE.Vector3(-1.45, 1.15, -2.05),
        new THREE.Vector3(-1.05, 2.90, -1.82),
        new THREE.Vector3(-0.62, 3.44, -1.48),
      ],
      new THREE.Vector3(-0.70, 3.44, -1.48),
      matRoseAccent,
    ),
    mouse_usb2: makeExternalCableGroup(
      [
        new THREE.Vector3(-1.95, 0.08, 0.44),
        new THREE.Vector3(-1.82, 0.10, -0.95),
        new THREE.Vector3(-1.42, 1.05, -1.96),
        new THREE.Vector3(-1.04, 2.55, -1.78),
        new THREE.Vector3(-0.62, 3.04, -1.48),
      ],
      new THREE.Vector3(-0.70, 3.04, -1.48),
      matRoseAccent,
    ),
    power_cable: makeExternalCableGroup(
      [
        new THREE.Vector3(-0.62, 0.62, -0.92),
        new THREE.Vector3(-1.48, 0.56, -1.08),
        new THREE.Vector3(-2.35, 0.18, -1.82),
        new THREE.Vector3(-3.30, 0.10, -3.20),
        new THREE.Vector3(-3.60, -0.35, -3.85),
      ],
      new THREE.Vector3(-0.72, 0.62, -0.92),
      matYellowAccent,
    ),
  };

  // --- CÍLOVÉ POZICE OSAZENÝCH KOMPONENT ---
  const installedTransforms: BuiltSceneAssets['installedTransforms'] = {
    cpu: {
      pos: new THREE.Vector3(0.82, 3.28, -1.62),
      rot: new THREE.Euler(Math.PI / 2, 0, 0),
      scale: 0.96,
    },
    cooler: {
      pos: new THREE.Vector3(0.82, 3.28, -1.56),
      rot: new THREE.Euler(Math.PI / 2, 0, 0),
      scale: 1.0,
    },
    ram: {
      pos: new THREE.Vector3(1.56, 3.28, -1.64),
      rot: new THREE.Euler(Math.PI / 2, 0, 0),
      scale: 1.0,
    },
    ssd: {
      pos: new THREE.Vector3(0.86, 2.66, -1.64),
      rot: new THREE.Euler(Math.PI / 2, 0, 0),
      scale: 1.0,
    },
    gpu: {
      pos: new THREE.Vector3(0.76, 1.80, -1.16),
      rot: new THREE.Euler(0, 0, 0),
      scale: 1.0,
    },
    psu: {
      pos: new THREE.Vector3(0.30, 0.21, -0.92),
      rot: new THREE.Euler(0, 0, 0),
      scale: 1.0,
    },
    // Periferie zůstávají na stole (připojí se jejich 3D kabel zezadu!)
    monitor: {
      pos: new THREE.Vector3(-4.45, 0.02, -0.95),
      rot: new THREE.Euler(0, 0.24, 0),
      scale: 1.0,
    },
    keyboard: {
      pos: new THREE.Vector3(-3.95, 0.02, 0.85),
      rot: new THREE.Euler(0, 0.08, 0),
      scale: 1.0,
    },
    mouse: {
      pos: new THREE.Vector3(-1.85, 0.02, 0.92),
      rot: new THREE.Euler(0, -0.18, 0),
      scale: 1.0,
    },
    power_cable: {
      pos: new THREE.Vector3(-5.65, 0.02, 1.95),
      rot: new THREE.Euler(0, 0.35, 0),
      scale: 1.0,
    },
  };

  // Sbírka geometrií pro čistý úklid při unmountu
  const collectGeos = (obj: THREE.Object3D) => {
    obj.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        geometriesToDispose.push((node as THREE.Mesh).geometry);
      }
    });
  };
  collectGeos(deskGroup);
  collectGeos(caseGroup);
  Object.values(componentGroups).forEach(collectGeos);

  return {
    deskGroup,
    caseGroup,
    powerButtonMesh,
    powerButtonLedMat,
    internalLedMats,
    psuCablesGroup,
    externalCables,
    componentGroups,
    componentContacts,
    fans,
    monitorScreen,
    installedTransforms,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      geometriesToDispose.forEach((g) => g.dispose());
    },
  };
}

/** Helper pro získání správné zóny kabelu při obsazení dvou zaměnitelných USB portů */
export function getExternalCableKey(
  id: ComponentId,
  slotId: SlotId,
): keyof BuiltSceneAssets['externalCables'] | null {
  if (id === 'monitor') return 'monitor';
  if (id === 'power_cable') return 'power_cable';
  if (id === 'keyboard') return slotId === 'port_usb1' ? 'keyboard_usb1' : 'keyboard_usb2';
  if (id === 'mouse') return slotId === 'port_usb1' ? 'mouse_usb1' : 'mouse_usb2';
  return null;
}
