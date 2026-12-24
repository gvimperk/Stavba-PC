import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  COMPONENT_BY_ID,
  SLOTS,
  type CameraPresetId,
  type ComponentId,
  type SlotId,
} from '../data/components';
import {
  getTargetSlotForComponent,
  getVisibleFreeSlots,
  type GameState,
} from '../game/rules';
import {
  buildAllPCAssets,
  getExternalCableKey,
  type BuiltSceneAssets,
} from './pcModels';

interface CameraPreset {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  desk: {
    position: new THREE.Vector3(-0.25, 5.55, 11.4),
    target: new THREE.Vector3(0.05, 1.75, 0.25),
  },
  interior: {
    position: new THREE.Vector3(1.55, 2.45, 5.4),
    target: new THREE.Vector3(1.15, 2.2, -1.25),
  },
  rear: {
    position: new THREE.Vector3(-6.15, 2.75, -4.75),
    target: new THREE.Vector3(-0.54, 2.18, -1.16),
  },
  reset: {
    position: new THREE.Vector3(-0.25, 5.55, 11.4),
    target: new THREE.Vector3(0.05, 1.75, 0.25),
  },
};

interface SnapAnim {
  id: ComponentId;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startQuat: THREE.Quaternion;
  endQuat: THREE.Quaternion;
  elapsed: number;
  duration: number;
  onDone?: () => void;
}

export interface PCSceneCallbacks {
  onClickComponent: (id: ComponentId) => void;
  onClickSlot: (slotId: SlotId) => void;
  onClickPowerButton: () => void;
  onHoverHint: (label: string | null) => void;
}

// Předalokované pomocné objekty (žádná GC alokace ve smyčce renderování)
const _tmpVec = new THREE.Vector3();
const _tmpMat = new THREE.Matrix4();
const _tmpColor = new THREE.Color();

export class PCBuilderScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private assets: BuiltSceneAssets;
  private callbacks: PCSceneCallbacks;
  private isSoftwareGl: boolean;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = new THREE.Vector2();
  private lastHoverCheck = 0;

  private slotMeshes: Record<SlotId, THREE.Mesh>;
  private slotEdges: Record<SlotId, THREE.LineSegments>;
  private slotInteractables: THREE.Mesh[] = [];
  private componentHitObjects: THREE.Object3D[] = [];
  private hoveredSlotId: SlotId | null = null;
  private hoveredComponentId: ComponentId | null = null;

  private currentState: GameState | null = null;
  private activeAnims: SnapAnim[] = [];
  private camGoalPos: THREE.Vector3 | null = null;
  private camGoalTarget: THREE.Vector3 | null = null;

  private frameId = 0;
  private isDisposed = false;
  private renderBusy = false;
  private renderDirty = false;
  private continuousRunning = false;
  private lastTime = 0;
  private powerElapsed = 0;
  private lastScreenDraw = -1;
  private fanSpinSpeed = 0;
  private ledLevel = 0;
  private ambientTime = 0;

  // Původní emisní barvy pro dočasné zvýraznění komponent při výběru / najetí
  private baseEmissive = new Map<THREE.MeshStandardMaterial, { color: number; intensity: number }>();

  constructor(container: HTMLElement, callbacks: PCSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Teplé olivově-šalvějové pozadí místnosti podle předlohy (bez přesvícení)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x889a56);
    this.scene.fog = new THREE.FogExp2(0x889a56, 0.005);

    // Studiové prostředí RoomEnvironment (přirozené odlesky kovu a dřeva bez mléčného závoje)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.38;
    pmrem.dispose();

    // Kamera a OrbitControls
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.25, 60);
    this.camera.position.copy(CAMERA_PRESETS.desk.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.desk.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 16.5;
    this.controls.maxPolarAngle = Math.PI / 2 + 0.08;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      // Uživatel přebírá řízení — zruš probíhající přechod kamery
      this.camGoalPos = null;
      this.camGoalTarget = null;
    });
    this.controls.addEventListener('change', () => {
      if (!this.continuousRunning) this.requestRender();
    });

    // Vyvážené teplé denní osvětlení podle předlohy (žádné přepaly)
    const hemi = new THREE.HemisphereLight(0xfff5e4, 0x6f4b28, 0.38);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe6bd, 1.48);
    keyLight.position.set(5.5, 9.5, 7.2);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 26;
      keyLight.shadow.camera.left = -9;
      keyLight.shadow.camera.right = 9;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
    }
    this.scene.add(keyLight);

    // Jemné chladné zadní světlo pro krásnou čitelnost zadních I/O konektorů
    const rimLight = new THREE.DirectionalLight(0xaad0f0, 0.62);
    rimLight.position.set(-7.0, 5.2, -6.5);
    this.scene.add(rimLight);

    // Decentní vnitřní osvětlení do tmavé skříně pro přehlednost základní desky
    const caseLight = new THREE.PointLight(0xfff3e0, 0.55, 7, 1.8);
    caseLight.position.set(1.6, 3.2, 1.4);
    this.scene.add(caseLight);

    // Sestavení 3D modelů
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.assets = buildAllPCAssets(maxAniso);
    this.scene.add(this.assets.deskGroup);
    this.scene.add(this.assets.caseGroup);
    Object.values(this.assets.componentGroups).forEach((g) => {
      this.scene.add(g);
      this.componentHitObjects.push(g);
    });
    this.componentHitObjects.push(this.assets.powerButtonMesh);

    // Interaktivní cílové sloty (poloprůhledné zvýrazněné zóny)
    this.slotMeshes = {} as Record<SlotId, THREE.Mesh>;
    this.slotEdges = {} as Record<SlotId, THREE.LineSegments>;
    for (const slot of SLOTS) {
      const geo = new THREE.BoxGeometry(slot.size[0], slot.size[1], slot.size[2]);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(slot.position[0], slot.position[1], slot.position[2]);
      mesh.visible = false;
      mesh.renderOrder = 6;
      mesh.userData = { slotId: slot.id };
      this.scene.add(mesh);

      const edgesGeo = new THREE.EdgesGeometry(geo);
      const edgesMat = new THREE.LineBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.85,
      });
      const lines = new THREE.LineSegments(edgesGeo, edgesMat);
      lines.position.copy(mesh.position);
      lines.visible = false;
      lines.renderOrder = 7;
      this.scene.add(lines);

      this.slotMeshes[slot.id] = mesh;
      this.slotEdges[slot.id] = lines;
      this.slotInteractables.push(mesh);
    }

    // Předhřátí shaderů na GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event listenery
    this.bindEvents();
    this.requestRender();
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    window.addEventListener('resize', this.handleResize);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize = (): void => {
    if (this.isDisposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.requestRender();
  };

  private updatePointer(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos.set(e.clientX, e.clientY);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.isDisposed) return;
    const now = performance.now();
    if (now - this.lastHoverCheck < 45) return;
    this.lastHoverCheck = now;

    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    // Nejprve kontrolujeme viditelné interaktivní sloty
    const activeSlots = this.slotInteractables.filter((m) => m.visible);
    if (activeSlots.length > 0) {
      const slotHits = this.raycaster.intersectObjects(activeSlots, false);
      if (slotHits.length > 0) {
        const hitSlotId = slotHits[0].object.userData.slotId as SlotId;
        if (this.hoveredSlotId !== hitSlotId) {
          this.hoveredSlotId = hitSlotId;
          this.hoveredComponentId = null;
          const slotDef = SLOTS.find((s) => s.id === hitSlotId);
          this.callbacks.onHoverHint(slotDef ? slotDef.label : null);
          this.refreshHighlights();
          this.requestRender();
        }
        this.renderer.domElement.style.cursor = 'pointer';
        return;
      }
    }

    if (this.hoveredSlotId !== null) {
      this.hoveredSlotId = null;
      this.refreshHighlights();
      this.requestRender();
    }

    const compHits = this.raycaster.intersectObjects(this.componentHitObjects, true);
    if (compHits.length > 0) {
      const obj = compHits[0].object;
      if (obj.userData.isPowerButton) {
        this.renderer.domElement.style.cursor = 'pointer';
        this.callbacks.onHoverHint('Tlačítko Power na skříni');
        return;
      }
      const compId = obj.userData.componentId as ComponentId | undefined;
      if (compId) {
        if (this.hoveredComponentId !== compId) {
          this.hoveredComponentId = compId;
          const def = COMPONENT_BY_ID[compId];
          const label = def.name.includes(def.abbr) ? def.name : `${def.name} (${def.abbr})`;
          this.callbacks.onHoverHint(label);
          this.refreshHighlights();
          this.requestRender();
        }
        this.renderer.domElement.style.cursor = 'pointer';
        return;
      }
    }

    if (this.hoveredComponentId !== null) {
      this.hoveredComponentId = null;
      this.refreshHighlights();
      this.requestRender();
    }
    this.callbacks.onHoverHint(null);
    this.renderer.domElement.style.cursor = 'grab';
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.isDisposed) return;
    // Ignoruj konec otáčení kamery (pohyb myši > 6 px)
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y,
    );
    if (dist > 6) return;

    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    // 1) Kontrola kliknutí na slot (má přednost, když má žák vybranou komponentu)
    const activeSlots = this.slotInteractables.filter((m) => m.visible);
    if (activeSlots.length > 0) {
      const slotHits = this.raycaster.intersectObjects(activeSlots, false);
      if (slotHits.length > 0) {
        const slotId = slotHits[0].object.userData.slotId as SlotId;
        this.callbacks.onClickSlot(slotId);
        return;
      }
    }

    // 2) Kontrola kliknutí na 3D komponentu nebo tlačítko Power
    const compHits = this.raycaster.intersectObjects(this.componentHitObjects, true);
    if (compHits.length > 0) {
      const obj = compHits[0].object;
      if (obj.userData.isPowerButton) {
        this.callbacks.onClickPowerButton();
        return;
      }
      const compId = obj.userData.componentId as ComponentId | undefined;
      if (compId) {
        this.callbacks.onClickComponent(compId);
      }
    }
  };

  public setCameraPreset(preset: CameraPresetId): void {
    const p = CAMERA_PRESETS[preset];
    if (this.isSoftwareGl) {
      // Okamžitý plynulý přesun na SW rendereru bez zbytečné zátěže
      this.camera.position.copy(p.position);
      this.controls.target.copy(p.target);
      this.controls.update();
      this.camGoalPos = null;
      this.camGoalTarget = null;
      this.requestRender();
      return;
    }
    this.camGoalPos = p.position.clone();
    this.camGoalTarget = p.target.clone();
    this.ensureLoop();
  }

  public syncState(state: GameState): void {
    const prev = this.currentState;
    this.currentState = state;

    // Zobrazení / skrytí vnitřních napájecích kabelů podle PSU
    this.assets.psuCablesGroup.visible = state.installed.includes('psu');

    // Zobrazení / skrytí vnějších kabelů podle slotAssignments
    Object.values(this.assets.externalCables).forEach((g) => {
      g.visible = false;
    });
    for (const [slotId, compId] of Object.entries(state.slotAssignments) as Array<[SlotId, ComponentId]>) {
      const key = getExternalCableKey(compId, slotId);
      if (key) {
        this.assets.externalCables[key].visible = true;
      }
    }

    // Skrytí stočeného napájecího kabelu na stole po zapojení
    const powerCableOnDesk = !state.installed.includes('power_cable');
    this.assets.componentGroups.power_cable.visible = powerCableOnDesk;
    this.assets.componentContacts.power_cable.visible = powerCableOnDesk;

    // Přepínání tlačítka Power na skříni (aktivní jemný modrý svit když 10/10 ready)
    if (state.isPoweredOn) {
      this.assets.powerButtonLedMat.emissive.setHex(0x34d399);
      this.assets.powerButtonLedMat.emissiveIntensity = 1.65;
    } else if (state.installed.length >= 10) {
      this.assets.powerButtonLedMat.emissive.setHex(0x38bdf8);
      this.assets.powerButtonLedMat.emissiveIntensity = 1.35;
    } else {
      this.assets.powerButtonLedMat.emissive.setHex(0x0ea5e9);
      this.assets.powerButtonLedMat.emissiveIntensity = 0.12;
    }

    // Detekce nově osazených komponent -> spustit plynulou animaci přesunu
    const newlyInstalled = state.installed.filter(
      (id) => !prev || !prev.installed.includes(id),
    );
    for (const id of newlyInstalled) {
      const def = COMPONENT_BY_ID[id];
      const group = this.assets.componentGroups[id];
      const contact = this.assets.componentContacts[id];
      if (def.phase === 1) {
        contact.visible = false;
        const target = this.assets.installedTransforms[id];
        const endQuat = new THREE.Quaternion().setFromEuler(target.rot);
        if (!prev || prev.installed.length === 0 && state.installed.length > 1 || this.isSoftwareGl) {
          group.position.copy(target.pos);
          group.quaternion.copy(endQuat);
        } else {
          this.activeAnims.push({
            id,
            startPos: group.position.clone(),
            endPos: target.pos.clone(),
            startQuat: group.quaternion.clone(),
            endQuat,
            elapsed: 0,
            duration: 0.58,
          });
          this.ensureLoop();
        }
      }
    }

    // Reset pozic při nové hře
    if (prev && state.installed.length === 0 && prev.installed.length > 0) {
      this.activeAnims = [];
      this.powerElapsed = 0;
      this.lastScreenDraw = -1;
      this.fanSpinSpeed = 0;
      this.ledLevel = 0.55;
      this.assets.monitorScreen.drawStandby();
      for (const comp of Object.values(COMPONENT_BY_ID)) {
        const g = this.assets.componentGroups[comp.id];
        g.position.set(...comp.deskPosition);
        g.rotation.set(...comp.deskRotation);
        g.visible = true;
        this.assets.componentContacts[comp.id].visible = true;
      }
      this.assets.internalLedMats.forEach((m) => {
        m.emissiveIntensity = 0.55;
      });
    }

    // Pokud se právě odemkla Fáze 2 -> ukaž zadní konektory
    if (prev && prev.phase === 1 && state.phase === 2) {
      this.setCameraPreset('rear');
    }

    // Pokud se počítač právě zapnul -> plynule rozjeď smyčku animace
    if (state.isPoweredOn && (!prev || !prev.isPoweredOn)) {
      this.powerElapsed = 0;
      this.lastScreenDraw = -1;
      this.setCameraPreset('desk');
      this.ensureLoop();
    }

    this.refreshSlotVisuals();
    this.refreshHighlights();
    this.requestRender();
  }

  private refreshSlotVisuals(): void {
    const state = this.currentState;
    const freeSlots = state ? getVisibleFreeSlots(state) : [];
    const freeSet = new Set<SlotId>(freeSlots);
    const selectedId = state?.selectedId ?? null;
    const hintTarget: SlotId | null =
      state && state.hintEnabled && selectedId
        ? getTargetSlotForComponent(state, selectedId)
        : null;

    for (const slot of SLOTS) {
      const mesh = this.slotMeshes[slot.id];
      const edges = this.slotEdges[slot.id];
      const show = freeSet.has(slot.id);
      mesh.visible = show;
      edges.visible = show;
      if (!show) continue;

      const isHovered = this.hoveredSlotId === slot.id;
      const isHintedGreen =
        hintTarget !== null &&
        ((selectedId === 'keyboard' || selectedId === 'mouse')
          ? slot.id === 'port_usb1' || slot.id === 'port_usb2'
          : slot.id === hintTarget);

      const mat = mesh.material as THREE.MeshBasicMaterial;
      const lMat = edges.material as THREE.LineBasicMaterial;
      if (isHintedGreen) {
        mat.color.setHex(0x4ade80);
        mat.opacity = isHovered ? 0.52 : 0.36;
        lMat.color.setHex(0xdcfce7);
      } else {
        // Jasná neutrální modrá barva v herním režimu (dobře viditelná na zeleném PCB)
        mat.color.setHex(0x38bdf8);
        mat.opacity = isHovered ? 0.42 : 0.24;
        lMat.color.setHex(isHovered ? 0xe0f2fe : 0x7dd3fc);
      }
    }
  }

  private refreshHighlights(): void {
    const selectedId = this.currentState?.selectedId ?? null;

    for (const [id, group] of Object.entries(this.assets.componentGroups) as Array<[ComponentId, THREE.Group]>) {
      const isSelected = id === selectedId;
      const isHovered = id === this.hoveredComponentId;
      const accentHex = COMPONENT_BY_ID[id].accentColor;
      _tmpColor.set(accentHex);

      group.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mat = mesh.material;
        if (!(mat instanceof THREE.MeshStandardMaterial)) return;
        // Nepřepisuj sdílené LED diody ani obrazovku monitoru
        if (this.assets.internalLedMats.includes(mat)) return;
        if (mat.emissiveMap) return;

        if (!this.baseEmissive.has(mat)) {
          this.baseEmissive.set(mat, {
            color: mat.emissive.getHex(),
            intensity: mat.emissiveIntensity,
          });
        }
        if (isSelected) {
          mat.emissive.copy(_tmpColor);
          mat.emissiveIntensity = 0.28;
        } else if (isHovered) {
          mat.emissive.copy(_tmpColor);
          mat.emissiveIntensity = 0.14;
        } else {
          const base = this.baseEmissive.get(mat)!;
          mat.emissive.setHex(base.color);
          mat.emissiveIntensity = base.intensity;
        }
      });
    }
  }

  private ensureLoop(): void {
    if (this.continuousRunning || this.isDisposed) return;
    this.continuousRunning = true;
    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private scheduleNextTick(): void {
    if (this.isDisposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.isDisposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.ambientTime += dt;

    let needsMore = false;

    // 1) Plynulá animace přesunu kamery
    if (this.camGoalPos && this.camGoalTarget) {
      const k = 1 - Math.exp(-5.5 * dt);
      this.camera.position.lerp(this.camGoalPos, k);
      this.controls.target.lerp(this.camGoalTarget, k);
      if (
        this.camera.position.distanceTo(this.camGoalPos) < 0.03 &&
        this.controls.target.distanceTo(this.camGoalTarget) < 0.03
      ) {
        this.camera.position.copy(this.camGoalPos);
        this.controls.target.copy(this.camGoalTarget);
        this.camGoalPos = null;
        this.camGoalTarget = null;
      } else {
        needsMore = true;
      }
    }

    // 2) Animace zacvaknutí komponent do slotů
    if (this.activeAnims.length > 0) {
      needsMore = true;
      const remaining: SnapAnim[] = [];
      for (const anim of this.activeAnims) {
        anim.elapsed += dt;
        const t = Math.min(1, anim.elapsed / anim.duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const group = this.assets.componentGroups[anim.id];
        _tmpVec.lerpVectors(anim.startPos, anim.endPos, eased);
        // Jemný oblouk při přesunu
        _tmpVec.y += Math.sin(t * Math.PI) * 0.85;
        group.position.copy(_tmpVec);
        group.quaternion.slerpQuaternions(anim.startQuat, anim.endQuat, eased);
        if (t < 1) {
          remaining.push(anim);
        } else {
          group.position.copy(anim.endPos);
          group.quaternion.copy(anim.endQuat);
          anim.onDone?.();
        }
      }
      this.activeAnims = remaining;
    }

    // 3) Počítač běží: otáčení ventilátorů, LED osvětlení a animovaná obrazovka monitoru
    if (this.currentState?.isPoweredOn) {
      needsMore = true;
      this.powerElapsed += dt;
      this.fanSpinSpeed = THREE.MathUtils.damp(this.fanSpinSpeed, 14.0, 2.2, dt);
      this.ledLevel = THREE.MathUtils.damp(this.ledLevel, 1.35, 3.0, dt);

      for (const f of this.assets.fans) {
        f.rotor.rotation[f.axis] += this.fanSpinSpeed * f.speedMultiplier * dt;
      }
      for (const led of this.assets.internalLedMats) {
        led.emissiveIntensity = this.ledLevel;
      }

      // Obrazovka monitoru (aktualizujeme cca 8× za s pro plynulý chod bez zátěže CPU)
      if (this.powerElapsed < 2.2) {
        if (this.powerElapsed - this.lastScreenDraw > 0.12) {
          this.assets.monitorScreen.drawBootProgress(this.powerElapsed / 2.2);
          this.lastScreenDraw = this.powerElapsed;
        }
      } else if (this.powerElapsed - this.lastScreenDraw > (this.isSoftwareGl ? 0.6 : 0.16)) {
        this.assets.monitorScreen.drawDesktop(this.powerElapsed);
        this.lastScreenDraw = this.powerElapsed;
      }
    }

    void _tmpMat;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (needsMore && !this.isSoftwareGl) {
      this.scheduleNextTick();
    } else if (needsMore && this.isSoftwareGl) {
      // Na SW WebGL pauza po dokončení kreslení aby neblokoval interakce
      this.scheduleNextTick();
    } else {
      this.continuousRunning = false;
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 85);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.isDisposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 8);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 85);
      }
    };
    this.frameId = window.setTimeout(poll, 8);
  }

  public requestRender(): void {
    if (this.isDisposed || this.continuousRunning) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame(() => {
      if (this.isDisposed) return;
      this.renderDirty = false;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      const done = () => {
        this.renderBusy = false;
        if (this.renderDirty && !this.isDisposed) {
          this.requestRender();
        }
      };
      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  public dispose(): void {
    this.isDisposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    window.removeEventListener('resize', this.handleResize);

    Object.values(this.slotMeshes).forEach((m) => {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
    Object.values(this.slotEdges).forEach((l) => {
      l.geometry.dispose();
      (l.material as THREE.Material).dispose();
    });

    this.controls.dispose();
    this.assets.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
