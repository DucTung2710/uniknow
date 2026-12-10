import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Box,
  BookOpen,
  Cable,
  Code2,
  Cpu,
  Layers,
  Move,
  Pause,
  Play,
  Plus,
  RotateCw,
  Search,
  Send,
  Square,
  Terminal,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { playMechanicalClick } from '../../utils/soundEffects';
import { submitLabReport } from '../../utils/labReportsApi';
import { BoardCodePanel } from './BoardCodePanel';
import { WorkbenchAudio } from './workbenchAudio';
import { Workbench3DGuide } from './Workbench3DGuide';
import { Workbench2DEditor } from './Workbench2DEditor';
import { MokxiExamplesPanel } from './MokxiExamplesPanel';
import { convertMokxiExampleToWorkbench, fetchMokxiExamplePayload, type MokxiExampleMeta } from './mokxiExamplesLoader';
import {
  executeBoardCode,
  getDefaultBoardCode,
  getDefaultBoardLanguage,
  type BoardCodeExecutionResult,
  type BoardCodeLang,
} from './boardCodeRuntime';
import {
  MOKXI_CATEGORIES,
  MOKXI_CATEGORY_MAP,
  MOKXI_PARTS,
  getMokxiPartById,
  searchMokxiParts,
  type MokxiCategoryId,
} from './mokxiPartsCatalog';
import {
  WORKBENCH_STARTER_KITS,
  addWorkbenchPart,
  addWorkbenchWire,
  buildBoardCodeContext,
  createPlacedPart,
  evaluateWorkbench,
  getSlotPosition,
  type PlacedWorkbenchPart,
  type WorkbenchWire,
} from './workbench3dEngine';
import {
  buildWorkbenchPartMesh,
  createWorkbenchPcbTexture,
  disposeObject3D,
  updatePinHighlights,
  updateWorkbenchPartRig,
  type WorkbenchPartRig,
} from './workbench3dMesh';
import {
  buildManhattanWirePoints,
  getPartFootprintBox,
  getWireColorHex,
  getWorldPinAnchor,
  pickSmartPinPair,
} from './workbench3dWiring';

interface WireMeshRig {
  curve: THREE.CurvePath<THREE.Vector3>;
  mat: THREE.MeshStandardMaterial;
  pulseMesh: THREE.Mesh;
  pulseOffset: number;
  active: boolean;
}

function loadStarterKit(kitId: string): { parts: PlacedWorkbenchPart[]; wires: WorkbenchWire[] } {
  const kit = WORKBENCH_STARTER_KITS.find((k) => k.id === kitId) || WORKBENCH_STARTER_KITS[0];
  const parts = kit.parts.map((p) =>
    createPlacedPart(p.partId, [], {
      uid: p.uid,
      slotIndex: p.slotIndex,
      pos: getSlotPosition(p.slotIndex),
      toggleOn: p.toggleOn,
      analogValue: p.analogValue,
    })
  );
  return { parts, wires: [...kit.wires] };
}

interface SerialLogEntry {
  id: number;
  time: string;
  source: string;
  text: string;
  tone: 'info' | 'data' | 'err';
}

function nowTimeStr(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

function frameWorkbenchCamera(
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  parts: PlacedWorkbenchPart[],
  preset: '3d' | 'top'
) {
  const boxes = parts.flatMap((part) => {
    const spec = getMokxiPartById(part.partId);
    return spec ? [getPartFootprintBox(part, spec, 0.4)] : [];
  });
  const minX = Math.min(0, ...boxes.map((b) => b.minX));
  const maxX = Math.max(0, ...boxes.map((b) => b.maxX));
  const minZ = Math.min(0, ...boxes.map((b) => b.minZ));
  const maxZ = Math.max(0, ...boxes.map((b) => b.maxZ));
  const width = Math.max(3, maxX - minX);
  const depth = Math.max(2, maxZ - minZ);
  const height = Math.max(1.5, ...parts.map((part) => {
    const spec = getMokxiPartById(part.partId);
    return part.pos[1] + (spec?.visualKind === 'sensor_ultrasonic' ? 1.1 : 0.8);
  }));
  const direction = preset === 'top' ? new THREE.Vector3(0, 1, 0.06).normalize() : new THREE.Vector3(0, 6.2, 7.4).normalize();
  const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const verticalSpan = depth * direction.y + height * direction.z;
  const distance = Math.max(width / (2 * halfFov * camera.aspect), verticalSpan / (2 * halfFov)) * 1.1 + (depth * direction.z + height * direction.y) / 2;
  controls.target.set((minX + maxX) / 2, height / 2, (minZ + maxZ) / 2);
  controls.maxDistance = Math.max(18, distance * 1.5);
  camera.position.copy(controls.target).addScaledVector(direction, distance);
  camera.far = Math.max(100, distance * 3);
  camera.updateProjectionMatrix();
  controls.update();
}

export const Workbench877Lab3D: React.FC = () => {
  const initial = useMemo(() => loadStarterKit('iot_temp'), []);
  const [placedParts, setPlacedParts] = useState<PlacedWorkbenchPart[]>(initial.parts);
  const [wires, setWires] = useState<WorkbenchWire[]>(initial.wires);
  const [selectedUid, setSelectedUid] = useState<string | null>(initial.parts[1]?.uid || null);
  const [wireMode, setWireMode] = useState(false);
  const [moveMode, setMoveMode] = useState(false);
  const [wireSource, setWireSource] = useState<{ uid: string; pinName?: string } | null>(null);
  const [hoveredPin, setHoveredPin] = useState<{ uid: string; partName: string; pinName: string } | null>(null);
  const [clockRunning, setClockRunning] = useState(true);
  const [clockTick, setClockTick] = useState<0 | 1>(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const elapsedMsRef = useRef(0);
  const [activeKitId, setActiveKitId] = useState<string>('iot_temp');
  const [webglError, setWebglError] = useState(false);

  // IDE: 2D/3D view mode, simulation run state, per-board code editor & Serial Monitor
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [simRunning, setSimRunning] = useState(false);
  const [sendingReport, setSendingReport] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundError, setSoundError] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const audioRef = useRef<WorkbenchAudio | null>(null);
  const resetPartsRef = useRef(initial.parts);
  const [rightTab, setRightTab] = useState<'catalog' | 'examples' | 'code'>('catalog');
  const [loadingExampleId, setLoadingExampleId] = useState<string | null>(null);
  const [loadedExample, setLoadedExample] = useState<MokxiExampleMeta | null>(null);
  const [exampleError, setExampleError] = useState('');
  const exampleRequestRef = useRef(0);
  useEffect(() => () => { exampleRequestRef.current++; }, []);
  const [activeBoardUid, setActiveBoardUid] = useState<string | null>(initial.parts[1]?.uid || null);
  const [boardLangs, setBoardLangs] = useState<Record<string, BoardCodeLang>>(() => {
    const out: Record<string, BoardCodeLang> = {};
    for (const p of initial.parts) {
      if (getMokxiPartById(p.partId)?.simRole === 'board') {
        out[p.uid] = getDefaultBoardLanguage(p.partId);
      }
    }
    return out;
  });
  const [boardCodes, setBoardCodes] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const p of initial.parts) {
      const sp = getMokxiPartById(p.partId);
      if (sp?.simRole === 'board') {
        out[p.uid] = getDefaultBoardCode(sp, 'iot_temp', getDefaultBoardLanguage(sp.id));
      }
    }
    return out;
  });
  const [serialLogs, setSerialLogs] = useState<SerialLogEntry[]>([
    {
      id: 1,
      time: nowTimeStr(),
      source: 'SYSTEM',
      text: 'Mô phỏng khởi động: ESP32-C3-DevKitM-1 sẵn sàng · Mở tab "Code Bo mạch" để chỉnh sửa code.',
      tone: 'info',
    },
  ]);
  const [serialPaused, setSerialPaused] = useState(false);
  const [serialInput, setSerialInput] = useState('');
  const [lastSerialCmd, setLastSerialCmd] = useState('');
  const serialLogIdRef = useRef(2);
  const lastSerialSignatureRef = useRef('');

  // 877-Part Catalog Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<MokxiCategoryId | 'all'>('all');
  const [visibleLimit, setVisibleLimit] = useState(40);

  const filteredParts = useMemo(
    () => searchMokxiParts(searchQuery, activeCategory),
    [searchQuery, activeCategory]
  );

  useEffect(() => {
    setVisibleLimit(40);
  }, [searchQuery, activeCategory]);

  // Ensure every placed board has initialized code & language
  useEffect(() => {
    const boards = placedParts.filter((p) => getMokxiPartById(p.partId)?.simRole === 'board');
    if (boards.length === 0) return;
    setBoardLangs((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const b of boards) {
        if (!next[b.uid]) {
          next[b.uid] = getDefaultBoardLanguage(b.partId);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    setBoardCodes((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const b of boards) {
        if (next[b.uid] === undefined) {
          const sp = getMokxiPartById(b.partId);
          if (sp) {
            next[b.uid] = getDefaultBoardCode(sp, activeKitId, getDefaultBoardLanguage(sp.id));
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
    if (!activeBoardUid || !boards.some((b) => b.uid === activeBoardUid)) {
      setActiveBoardUid(boards[0].uid);
    }
  }, [placedParts, activeKitId, activeBoardUid]);

  // One simulation scheduler shared by code timing and the 1 Hz clock.
  useEffect(() => {
    if (!simRunning) return;
    let previous = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      elapsedMsRef.current += now - previous;
      previous = now;
      setElapsedMs(elapsedMsRef.current);
      if (clockRunning) setClockTick(Math.floor(elapsedMsRef.current / 500) % 2 === 0 ? 0 : 1);
    }, 50);
    return () => window.clearInterval(timer);
  }, [clockRunning, simRunning]);

  // Execute per-board code against live sensor/button state
  const boardCodeResults = useMemo(() => {
    const out: Record<string, BoardCodeExecutionResult> = {};
    if (!simRunning) return out;
    for (const p of placedParts) {
      const sp = getMokxiPartById(p.partId);
      if (sp?.simRole !== 'board') continue;
      const code = boardCodes[p.uid] ?? getDefaultBoardCode(sp, activeKitId);
      const context = buildBoardCodeContext(p.uid, placedParts, wires, clockTick, code);
      if (!context) continue;
      out[p.uid] = executeBoardCode(code, {
        ...context,
        elapsedMs,
        serialCommand: p.uid === activeBoardUid ? lastSerialCmd : undefined,
      });
    }
    return out;
  }, [placedParts, wires, clockTick, elapsedMs, simRunning, boardCodes, activeKitId, activeBoardUid, lastSerialCmd]);

  // Append changed serial lines to Serial Monitor (deduped so no 60fps spam)
  useEffect(() => {
    if (!simRunning || serialPaused) return;
    const lines: SerialLogEntry[] = [];
    const sigParts: string[] = [];
    for (const [uid, res] of Object.entries(boardCodeResults)) {
      const part = placedParts.find((p) => p.uid === uid);
      const sp = part ? getMokxiPartById(part.partId) : undefined;
      const srcName = sp?.nameVi || uid;
      res.serialLines.forEach((txt) => {
        sigParts.push(`${uid}:${txt}`);
        lines.push({
          id: serialLogIdRef.current++,
          time: nowTimeStr(),
          source: srcName,
          text: txt,
          tone: res.ok ? 'data' : 'err',
        });
      });
    }
    const sig = sigParts.join('|');
    if (sig && sig !== lastSerialSignatureRef.current) {
      lastSerialSignatureRef.current = sig;
      setSerialLogs((prev) => [...prev, ...lines].slice(-80));
    }
  }, [boardCodeResults, placedParts, simRunning, serialPaused]);

  const evalResult = useMemo(
    () => evaluateWorkbench(placedParts, wires, clockTick, simRunning ? boardCodeResults : undefined, simRunning),
    [placedParts, wires, clockTick, simRunning, boardCodeResults]
  );

  useEffect(() => {
    audioRef.current ??= new WorkbenchAudio();
    return () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioRef.current?.update(placedParts, evalResult.states, simRunning && soundEnabled);
  }, [placedParts, evalResult, simRunning, soundEnabled]);

  useEffect(() => {
    if (placedParts.some((part) => part.uid === selectedUid && getMokxiPartById(part.partId)?.simRole === 'board')) {
      setActiveBoardUid(selectedUid);
    }
  }, [selectedUid, placedParts]);

  // Refs for Three.js scene
  const containerRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const partsGroupRef = useRef<THREE.Group | null>(null);
  const wiresGroupRef = useRef<THREE.Group | null>(null);
  const partRigsRef = useRef<Map<string, WorkbenchPartRig>>(new Map());
  const wireRigsRef = useRef<Map<string, WireMeshRig>>(new Map());
  const pickablesRef = useRef<THREE.Object3D[]>([]);

  // Live state refs for animation loop & pointer clicks
  const placedRef = useRef(placedParts);
  const evalRef = useRef(evalResult);
  const selectedUidRef = useRef(selectedUid);
  const wireModeRef = useRef(wireMode);
  const wireSourceRef = useRef(wireSource);
  const hoveredPinRef = useRef(hoveredPin);
  const hoveredUidRef = useRef<string | null>(null);
  const moveModeRef = useRef(moveMode);
  const simRunningRef = useRef(simRunning);
  placedRef.current = placedParts;
  evalRef.current = evalResult;
  selectedUidRef.current = selectedUid;
  wireModeRef.current = wireMode;
  wireSourceRef.current = wireSource;
  hoveredPinRef.current = hoveredPin;
  moveModeRef.current = moveMode;
  simRunningRef.current = simRunning;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('.wb-guide-dialog[open]')) return;
      setWireMode(false);
      setMoveMode(false);
      setWireSource(null);
      setHoveredPin(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handlePinPick = (uid: string, pinName: string) => {
    playMechanicalClick();
    setMoveMode(false);
    if (!wireSource) {
      setWireMode(true);
      setWireSource({ uid, pinName });
      setSelectedUid(uid);
      return;
    }
    if (wireSource.uid === uid) {
      if (wireSource.pinName === pinName) {
        setWireSource(null);
      } else {
        setWireSource({ uid, pinName });
      }
      return;
    }
    const fromPart = placedParts.find((p) => p.uid === wireSource.uid);
    const toPart = placedParts.find((p) => p.uid === uid);
    const fromSpec = fromPart ? getMokxiPartById(fromPart.partId) : undefined;
    const toSpec = toPart ? getMokxiPartById(toPart.partId) : undefined;
    if (fromSpec && toSpec) {
      const pair = pickSmartPinPair(
        fromSpec,
        toSpec,
        wires,
        wireSource.uid,
        uid,
        wireSource.pinName,
        pinName
      );
      setWires((prev) => addWorkbenchWire(prev, wireSource.uid, uid, pair.fromPin, pair.toPin));
    }
    setWireSource(null);
    setSelectedUid(uid);
  };

  const handle3DClickRef = useRef<(uid: string, pinName?: string) => void>(() => {});
  handle3DClickRef.current = (uid: string, pinName?: string) => {
    if (pinName) {
      handlePinPick(uid, pinName);
      return;
    }
    playMechanicalClick();
    if (wireMode) {
      if (!wireSource) {
        setWireSource({ uid });
        setSelectedUid(uid);
      } else if (wireSource.uid === uid) {
        setWireSource(null);
      } else {
        const fromPart = placedParts.find((p) => p.uid === wireSource.uid);
        const toPart = placedParts.find((p) => p.uid === uid);
        const fromSpec = fromPart ? getMokxiPartById(fromPart.partId) : undefined;
        const toSpec = toPart ? getMokxiPartById(toPart.partId) : undefined;
        if (fromSpec && toSpec) {
          const pair = pickSmartPinPair(
            fromSpec,
            toSpec,
            wires,
            wireSource.uid,
            uid,
            wireSource.pinName
          );
          setWires((prev) => addWorkbenchWire(prev, wireSource.uid, uid, pair.fromPin, pair.toPin));
        }
        setWireSource(null);
        setSelectedUid(uid);
      }
      return;
    }

    const clicked = placedParts.find((p) => p.uid === uid);
    const spec = clicked ? getMokxiPartById(clicked.partId) : undefined;
    if (
      spec &&
      (spec.simRole === 'input_bool' ||
        spec.simRole === 'power' ||
        spec.simRole === 'clock')
    ) {
      setPlacedParts((prev) =>
        prev.map((p) => (p.uid === uid ? { ...p, toggleOn: !p.toggleOn } : p))
      );
    }
    setSelectedUid(uid);
  };

  // Initialize Three.js Renderer + Bright Studio Bench when in 3D mode
  useEffect(() => {
    if (viewMode !== '3d') return;
    const container = containerRef.current;
    if (!container) return;
    setWebglError(false);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 520);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-label', 'Bàn mạch 3D tương tác');
    renderer.domElement.tabIndex = 0;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e2ecf5');
    scene.fog = new THREE.FogExp2('#e2ecf5', 0.01);

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 640) / Math.max(1, container.clientHeight || 520),
      0.1,
      100
    );
    camera.position.set(0, 6.2, 7.4);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 3.2;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.target.set(0, 0.25, 0);
    controlsRef.current = controls;
    frameWorkbenchCamera(camera, controls, placedRef.current, '3d');

    // Bright Daylight Lighting
    scene.add(new THREE.AmbientLight('#ffffff', 0.9));
    scene.add(new THREE.HemisphereLight('#ffffff', '#cbd5e1', 1.25));

    const keyLight = new THREE.DirectionalLight('#ffffff', 1.75);
    keyLight.position.set(6, 10, 7);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 0.6);
    rimLight.position.set(-7, 5, -5);
    scene.add(rimLight);

    // Desk & Grid
    const desk = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 24),
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.85, metalness: 0.05 })
    );
    desk.rotation.x = -Math.PI / 2;
    desk.position.y = -0.35;
    desk.receiveShadow = true;
    scene.add(desk);

    const grid = new THREE.GridHelper(26, 26, '#94a3b8', '#cbd5e1');
    grid.position.y = -0.34;
    scene.add(grid);

    // Expanded Sunlit Emerald FR-4 PCB with Silkscreen & Fiducials
    const pcbSideMat = new THREE.MeshStandardMaterial({ color: '#0a744b', roughness: 0.45, metalness: 0.15 });
    const pcbTopMat = new THREE.MeshStandardMaterial({
      map: createWorkbenchPcbTexture(),
      roughness: 0.35,
      metalness: 0.12,
    });
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.16, 5.8), [
      pcbSideMat,
      pcbSideMat,
      pcbTopMat,
      pcbSideMat,
      pcbSideMat,
      pcbSideMat,
    ]);
    pcb.position.set(0, -0.02, 0);
    pcb.receiveShadow = true;
    pcb.castShadow = true;
    scene.add(pcb);

    const brassMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.3, metalness: 0.85 });
    const standoffGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.34, 6);
    [
      [-5.3, -0.18, -2.5],
      [5.3, -0.18, -2.5],
      [-5.3, -0.18, 2.5],
      [5.3, -0.18, 2.5],
    ].forEach(([sx, sy, sz]) => {
      const post = new THREE.Mesh(standoffGeo, brassMat);
      post.position.set(sx, sy, sz);
      scene.add(post);
    });

    const partsGroup = new THREE.Group();
    const wiresGroup = new THREE.Group();
    scene.add(partsGroup);
    scene.add(wiresGroup);
    partsGroupRef.current = partsGroup;
    wiresGroupRef.current = wiresGroup;

    // Raycaster for 3D picking
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    const consumedPointers = new Set<number>();
    let gesture: {
      pointerId: number;
      uid: string;
      kind: 'move' | 'analog';
      start: PlacedWorkbenchPart;
      plane: THREE.Plane;
      anchor: THREE.Vector3;
    } | null = null;

    const pick = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickablesRef.current, true);
      const pinHit = hits.find((h) => h.object.userData?.kind === 'wb_pin' && h.distance <= (hits[0]?.distance ?? 0) + 0.08);
      let object: THREE.Object3D | null = hits[0]?.object ?? null;
      let interaction: string | undefined;
      while (object && object.userData?.kind !== 'wb_part') {
        interaction ??= object.userData?.interaction;
        object = object.parent;
      }
      return { pinHit, uid: object?.userData?.uid as string | undefined, interaction };
    };
    const finishGesture = (cancel = false) => {
      if (!gesture) return;
      const ended = gesture;
      gesture = null;
      if (cancel) setPlacedParts((prev) => prev.map((part) => part.uid === ended.uid ? ended.start : part));
      if (renderer.domElement.hasPointerCapture(ended.pointerId)) renderer.domElement.releasePointerCapture(ended.pointerId);
      controls.enabled = true;
      renderer.domElement.style.cursor = '';
    };
    const onPointerDown = (e: PointerEvent) => {
      if (gesture) {
        consumedPointers.add(e.pointerId);
        e.stopImmediatePropagation();
        return;
      }
      if (e.button !== 0 || !e.isPrimary) return;
      downPos = { x: e.clientX, y: e.clientY };
      if (wireModeRef.current) return;
      const hit = pick(e);
      const part = placedRef.current.find((p) => p.uid === hit.uid);
      const spec = part ? getMokxiPartById(part.partId) : undefined;
      if (!part || !spec) return;
      const moving = moveModeRef.current || e.shiftKey;
      const analog = hit.interaction === 'analog' || spec.simRole === 'input_analog' ||
        (e.altKey && spec.simRole === 'sensor');
      if (!moving && (hit.pinHit || !analog)) return;
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -part.pos[1]);
      const anchor = raycaster.ray.intersectPlane(plane, new THREE.Vector3());
      if (!anchor) return;
      gesture = { pointerId: e.pointerId, uid: part.uid, kind: moving ? 'move' : 'analog', start: part, plane, anchor };
      consumedPointers.add(e.pointerId);
      setSelectedUid(part.uid);
      setHoveredPin(null);
      controls.enabled = false;
      renderer.domElement.setPointerCapture(e.pointerId);
      renderer.domElement.focus({ preventScroll: true });
      renderer.domElement.style.cursor = moving ? 'grabbing' : 'ew-resize';
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const onPointerMove = (e: PointerEvent) => {
      if (gesture && gesture.pointerId === e.pointerId) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const current = gesture;
        if (current.kind === 'analog') {
          const delta = (e.clientX - downPos.x) + (downPos.y - e.clientY);
          const analogValue = Math.round(THREE.MathUtils.clamp(current.start.analogValue + delta / 2, 0, 100));
          setPlacedParts((prev) => prev.map((p) => p.uid === current.uid && p.analogValue !== analogValue ? { ...p, analogValue } : p));
        } else {
          pick(e);
          const point = raycaster.ray.intersectPlane(current.plane, new THREE.Vector3());
          if (!point) return;
          const snap = (value: number) => Math.round(THREE.MathUtils.clamp(value, -15, 15) * 10) / 10;
          const pos: [number, number, number] = [snap(current.start.pos[0] + point.x - current.anchor.x), current.start.pos[1], snap(current.start.pos[2] + point.z - current.anchor.z)];
          setPlacedParts((prev) => prev.map((p) => p.uid === current.uid && (p.pos[0] !== pos[0] || p.pos[2] !== pos[2]) ? { ...p, pos } : p));
        }
        return;
      }
      const { pinHit, uid, interaction } = pick(e);
      hoveredUidRef.current = uid ?? null;
      if (pinHit) {
        const { uid, pinName } = pinHit.object.userData as { uid: string; pinName: string };
        const part = placedRef.current.find((p) => p.uid === uid);
        const spec = part ? getMokxiPartById(part.partId) : undefined;
        renderer.domElement.style.cursor = moveModeRef.current || e.shiftKey ? 'grab' : 'crosshair';
        setHoveredPin((prev) =>
          prev?.uid === uid && prev?.pinName === pinName
            ? prev
            : { uid, partName: spec?.nameVi || uid, pinName }
        );
      } else {
        renderer.domElement.style.cursor = uid ? (moveModeRef.current || e.shiftKey ? 'grab' : interaction === 'analog' ? 'ew-resize' : 'pointer') : '';
        setHoveredPin((prev) => (prev ? null : prev));
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (gesture?.pointerId === e.pointerId) {
        finishGesture();
        consumedPointers.delete(e.pointerId);
        e.stopImmediatePropagation();
        return;
      }
      if (consumedPointers.delete(e.pointerId)) {
        e.stopImmediatePropagation();
        return;
      }
      if (e.button !== 0 || !e.isPrimary) return;
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
      const { pinHit, uid } = pick(e);
      if (pinHit) {
        handle3DClickRef.current(pinHit.object.userData.uid, pinHit.object.userData.pinName);
      } else if (uid) {
        handle3DClickRef.current(uid);
      }
    };
    const onPointerCancel = (event: PointerEvent) => {
      if (gesture?.pointerId === event.pointerId) finishGesture(true);
      if (event.type === 'pointercancel') consumedPointers.delete(event.pointerId);
    };
    const onCanvasKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finishGesture(true);
      if (event.target !== renderer.domElement || !moveModeRef.current) return;
      const delta: Record<string, [number, number]> = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] };
      if (!delta[event.key]) return;
      event.preventDefault();
      const [dx, dz] = delta[event.key];
      setPlacedParts((prev) => prev.map((part) => part.uid === selectedUidRef.current ? { ...part, pos: [Math.round((part.pos[0] + dx) * 10) / 10, part.pos[1], Math.round((part.pos[2] + dz) * 10) / 10] } : part));
    };
    // Capture consumed gestures before OrbitControls starts rotating the camera.
    renderer.domElement.addEventListener('pointerdown', onPointerDown, true);
    renderer.domElement.addEventListener('pointermove', onPointerMove, true);
    renderer.domElement.addEventListener('pointerup', onPointerUp, true);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);
    renderer.domElement.addEventListener('lostpointercapture', onPointerCancel);
    window.addEventListener('keydown', onCanvasKeyDown);
    const onPointerLeave = () => { setHoveredPin(null); hoveredUidRef.current = null; };
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = Math.max(1, container.clientHeight || 520);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let animId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;

      const curPlaced = placedRef.current;
      const curEval = evalRef.current;
      const selUid = selectedUidRef.current;
      const wMode = wireModeRef.current;
      const src = wireSourceRef.current;
      const hov = hoveredPinRef.current;

      for (const p of curPlaced) {
        const rig = partRigsRef.current.get(p.uid);
        const st = curEval.states[p.uid];
        const spec = getMokxiPartById(p.partId);
        if (rig && st && spec) {
          updateWorkbenchPartRig(
            rig,
            p,
            st,
            spec,
            selUid === p.uid,
            src?.uid === p.uid,
            simRunningRef.current ? dt : 0,
            elapsed,
            hoveredUidRef.current === p.uid
          );
          updatePinHighlights(
            rig,
            wMode,
            src?.uid === p.uid ? src.pinName ?? null : null,
            hov?.uid === p.uid ? hov.pinName : null,
            curEval.pinLevels?.[p.uid]
          );
        }
      }

      wireRigsRef.current.forEach((wRig, id) => {
        wRig.active = simRunningRef.current && Boolean(curEval.wireStates[id]);
        wRig.mat.emissiveIntensity = wRig.active ? 0.6 : 0.02;
        if (wRig.active) {
          wRig.pulseMesh.visible = true;
          wRig.pulseOffset = (wRig.pulseOffset + dt * 0.55) % 1;
          wRig.pulseMesh.position.copy(wRig.curve.getPointAt(wRig.pulseOffset));
        } else {
          wRig.pulseMesh.visible = false;
        }
      });

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      gesture = null;
      consumedPointers.clear();
      hoveredUidRef.current = null;
      renderer.domElement.removeEventListener('pointerdown', onPointerDown, true);
      renderer.domElement.removeEventListener('pointermove', onPointerMove, true);
      renderer.domElement.removeEventListener('pointerup', onPointerUp, true);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      renderer.domElement.removeEventListener('lostpointercapture', onPointerCancel);
      window.removeEventListener('keydown', onCanvasKeyDown);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      controls.dispose();
      keyLight.shadow.dispose();
      disposeObject3D(scene);
      partRigsRef.current.clear();
      wireRigsRef.current.clear();
      pickablesRef.current = [];
      partsGroupRef.current = null;
      wiresGroupRef.current = null;
      controlsRef.current = null;
      cameraRef.current = null;
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [viewMode]);

  // Reconcile by identity: sensor values and transforms do not allocate new geometry.
  useEffect(() => {
    if (viewMode !== '3d') return;
    const group = partsGroupRef.current;
    if (!group) return;

    const wanted = new Set(placedParts.map((p) => p.uid));
    for (const [uid, rig] of partRigsRef.current) {
      if (wanted.has(uid)) continue;
      group.remove(rig.root);
      disposeObject3D(rig.root);
      partRigsRef.current.delete(uid);
    }

    for (const p of placedParts) {
      const spec = getMokxiPartById(p.partId);
      if (!spec) continue;
      let rig = partRigsRef.current.get(p.uid);
      if (rig && rig.root.userData.partId !== p.partId) {
        group.remove(rig.root);
        disposeObject3D(rig.root);
        partRigsRef.current.delete(p.uid);
        rig = undefined;
      }
      if (!rig) {
        rig = buildWorkbenchPartMesh(spec, p.uid);
        rig.root.userData.partId = p.partId;
        group.add(rig.root);
        partRigsRef.current.set(p.uid, rig);
      }
      rig.root.position.set(p.pos[0], p.pos[1], p.pos[2]);
      rig.root.rotation.y = p.rotY;
    }
    pickablesRef.current = [...partRigsRef.current.values()].map((rig) => rig.root);
  }, [placedParts, viewMode]);

  const partLayoutKey = placedParts.map((p) => `${p.uid}:${p.partId}:${p.pos.join(',')}:${p.rotY}`).join('|');
  // Signal updates are handled by the existing render loop; only routing rebuilds tubes.
  useEffect(() => {
    if (viewMode !== '3d') return;
    const group = wiresGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      disposeObject3D(child);
    }
    wireRigsRef.current.clear();

    const byUid = new Map(placedParts.map((p) => [p.uid, p]));
    const obstacles = placedParts
      .map((p) => {
        const sp = getMokxiPartById(p.partId);
        return sp ? getPartFootprintBox(p, sp) : null;
      })
      .filter((b): b is NonNullable<typeof b> => Boolean(b));

    wires.forEach((w, idx) => {
      const a = byUid.get(w.fromUid);
      const b = byUid.get(w.toUid);
      if (!a || !b) return;
      const specA = getMokxiPartById(a.partId);
      const specB = getMokxiPartById(b.partId);
      if (!specA || !specB) return;

      const anchorA = getWorldPinAnchor(a, specA, w.fromPin);
      const anchorB = getWorldPinAnchor(b, specB, w.toPin);
      const pts = buildManhattanWirePoints(
        anchorA.worldPos,
        anchorA.worldOutDir,
        anchorB.worldPos,
        anchorB.worldOutDir,
        idx,
        obstacles
      );

      const curvePath = new THREE.CurvePath<THREE.Vector3>();
      for (let i = 0; i < pts.length - 1; i++) {
        const vA = new THREE.Vector3(...pts[i]);
        const vB = new THREE.Vector3(...pts[i + 1]);
        if (vA.distanceTo(vB) > 0.002) {
          curvePath.add(new THREE.LineCurve3(vA, vB));
        }
      }
      if (curvePath.curves.length === 0) return;

      const isActive = Boolean(evalResult.wireStates[w.id]);
      const pulseGeo = new THREE.SphereGeometry(0.055, 10, 10);
      const collarGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.08, 10);
      const jacketColor = getWireColorHex(anchorA.pinName, anchorB.pinName, idx);
      const mat = new THREE.MeshStandardMaterial({
        color: jacketColor,
        emissive: jacketColor,
        emissiveIntensity: isActive ? 0.35 : 0.04,
        roughness: 0.32,
        metalness: 0.18,
      });

      const tubeGeo = new THREE.TubeGeometry(curvePath, Math.max(24, pts.length * 6), 0.026, 8, false);
      group.add(new THREE.Mesh(tubeGeo, mat));

      const c1 = new THREE.Mesh(collarGeo, mat);
      c1.position.set(anchorA.worldPos[0], anchorA.worldPos[1] + 0.02, anchorA.worldPos[2]);
      group.add(c1);
      const c2 = new THREE.Mesh(collarGeo, mat);
      c2.position.set(anchorB.worldPos[0], anchorB.worldPos[1] + 0.02, anchorB.worldPos[2]);
      group.add(c2);

      const pulseMesh = new THREE.Mesh(
        pulseGeo,
        new THREE.MeshBasicMaterial({ color: '#ffffff' })
      );
      pulseMesh.visible = isActive;
      group.add(pulseMesh);

      wireRigsRef.current.set(w.id, {
        curve: curvePath,
        mat,
        pulseMesh,
        pulseOffset: (idx * 0.25) % 1,
        active: isActive,
      });
    });
  }, [partLayoutKey, wires, viewMode]);

  const setCameraPreset = (preset: '3d' | 'top' | 'chip', parts = placedRef.current) => {
    playMechanicalClick();
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    if (preset === '3d' || preset === 'top') {
      frameWorkbenchCamera(cam, ctrl, parts, preset);
    } else {
      const selected = parts.find((part) => part.uid === selectedUidRef.current);
      const [x, y, z] = selected?.pos ?? [0, 0, 0];
      cam.position.set(x - 0.4, y + 2.5, z + 2.8);
      ctrl.target.set(x, y + 0.2, z);
    }
    ctrl.update();
  };

  const handleAddPart = (partId: string) => {
    const nextParts = addWorkbenchPart(partId, placedRef.current);
    placedRef.current = nextParts;
    setPlacedParts(nextParts);
    setSelectedUid(nextParts[nextParts.length - 1].uid);
    setActiveKitId('');
    playMechanicalClick();
    setCameraPreset('3d', nextParts);
  };

  const handleSelectKit = (kitId: string) => {
    exampleRequestRef.current++;
    setLoadingExampleId(null);
    setLoadedExample(null);
    playMechanicalClick();
    const loaded = loadStarterKit(kitId);
    resetPartsRef.current = loaded.parts;
    const boards = loaded.parts.filter((p) => getMokxiPartById(p.partId)?.simRole === 'board');
    const langs: Record<string, BoardCodeLang> = {};
    const codes: Record<string, string> = {};
    for (const board of boards) {
      const spec = getMokxiPartById(board.partId)!;
      langs[board.uid] = getDefaultBoardLanguage(spec.id);
      codes[board.uid] = getDefaultBoardCode(spec, kitId, langs[board.uid]);
    }
    setBoardCodes(codes);
    setBoardLangs(langs);
    setActiveBoardUid(boards[0]?.uid ?? null);
    setLastSerialCmd('');
    setClockTick(0);
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    setSimRunning(false);
    setHoveredPin(null);
    setExampleError('');
    lastSerialSignatureRef.current = '';
    placedRef.current = loaded.parts;
    setPlacedParts(loaded.parts);
    setWires(loaded.wires);
    setSelectedUid(loaded.parts[1]?.uid || loaded.parts[0]?.uid || null);
    setWireSource(null);
    setWireMode(false);
    setActiveKitId(kitId);
    setMoveMode(false);
    setCameraPreset('3d', loaded.parts);
  };

  const handleReset = () => {
    playMechanicalClick();
    setMoveMode(false);
    setSimRunning(false);
    audioRef.current?.update([], {}, false);
    setClockTick(0);
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    setClockRunning(true);
    setLastSerialCmd('');
    setSerialInput('');
    setWireSource(null);
    setWireMode(false);
    setHoveredPin(null);
    setPlacedParts((prev) => prev.map((part) => {
      const original = resetPartsRef.current.find((p) => p.uid === part.uid && p.partId === part.partId);
      const defaults = original ?? createPlacedPart(part.partId, [], { uid: part.uid });
      return { ...part, analogValue: defaults.analogValue, toggleOn: defaults.toggleOn };
    }));
    lastSerialSignatureRef.current = '';
    setSerialLogs([{ id: serialLogIdRef.current++, time: nowTimeStr(), source: 'SYSTEM',
      text: 'Đã Reset mô phỏng và giá trị cảm biến. Nhấn Chạy để khởi động lại mạch.', tone: 'info' }]);
  };

  const handleToggleSound = async () => {
    if (soundEnabled) {
      audioRef.current?.mute();
      setSoundEnabled(false);
      return;
    }
    const enabled = await audioRef.current?.enable();
    setSoundEnabled(Boolean(enabled));
    setSoundError(enabled ? '' : 'Trình duyệt chưa cho phép âm thanh. Bấm Âm thanh để thử lại.');
  };

  const handleDeleteSelected = () => {
    if (!selectedUid) return;
    playMechanicalClick();
    const remaining = placedRef.current.filter((p) => p.uid !== selectedUid);
    placedRef.current = remaining;
    setPlacedParts(remaining);
    setWires((prev) => prev.filter((w) => w.fromUid !== selectedUid && w.toUid !== selectedUid));
    setSelectedUid(null);
    if (wireSource?.uid === selectedUid) setWireSource(null);
  };

  const handleClearAll = () => {
    setMoveMode(false);
    exampleRequestRef.current++;
    setLoadingExampleId(null);
    setLoadedExample(null);
    playMechanicalClick();
    setPlacedParts([]);
    placedRef.current = [];
    setWires([]);
    setSelectedUid(null);
    setWireSource(null);
    setActiveKitId('');
    setSimRunning(false);
    setLastSerialCmd('');
    resetPartsRef.current = [];
  };

  const handleLoadMokxiExample = async (meta: MokxiExampleMeta) => {
    const request = ++exampleRequestRef.current;
    setLoadingExampleId(meta.id);
    setExampleError('');
    try {
      const payload = await fetchMokxiExamplePayload(meta);
      if (request !== exampleRequestRef.current) return;
      const loaded = convertMokxiExampleToWorkbench(meta, payload);
      if (!loaded.parts.length) throw new Error('Ví dụ chưa có linh kiện tương thích với bàn mạch.');
      const langs: Record<string, BoardCodeLang> = {};
      const codes: Record<string, string> = {};
      const boards = loaded.parts.filter((p) => getMokxiPartById(p.partId)?.simRole === 'board');
      for (const board of boards) {
        const spec = getMokxiPartById(board.partId)!;
        langs[board.uid] = getDefaultBoardLanguage(spec.id);
        codes[board.uid] = getDefaultBoardCode(spec, meta.id, langs[board.uid]);
      }
      setPlacedParts(loaded.parts);
      resetPartsRef.current = loaded.parts;
      placedRef.current = loaded.parts;
      setWires(loaded.wires);
      setSelectedUid(boards[0]?.uid ?? loaded.parts[0].uid);
      setActiveBoardUid(boards[0]?.uid ?? null);
      setBoardLangs(langs);
      setBoardCodes(codes);
      setActiveKitId(meta.id);
      setWireSource(null);
      setWireMode(false);
      setHoveredPin(null);
      setLastSerialCmd('');
      elapsedMsRef.current = 0;
      setElapsedMs(0);
      setSerialPaused(false);
      setSimRunning(true);
      lastSerialSignatureRef.current = '';
      setLoadedExample(meta);
      setCameraPreset('3d', loaded.parts);
      setSerialLogs((prev) => [...prev.slice(-78), {
        id: serialLogIdRef.current++, time: nowTimeStr(), source: 'MOKXI', tone: 'info' as const,
        text: `Đã nạp ${meta.name} (${meta.nameEn}): ${loaded.parts.length} linh kiện, ${loaded.wires.length} dây · Đồng bộ 3D / 2D. ${boards.length ? `${boards.length} bo mạch dùng code mẫu mặc định.` : 'Mạch không dùng bo mạch lập trình.'}`,
      }]);
    } catch (error) {
      if (request !== exampleRequestRef.current) return;
      const message = error instanceof Error ? error.message : 'Không tải được ví dụ. Vui lòng thử lại.';
      setExampleError(message);
      setSerialLogs((prev) => [...prev.slice(-79), { id: serialLogIdRef.current++, time: nowTimeStr(), source: 'MOKXI', tone: 'err' as const, text: message }]);
    } finally {
      if (request === exampleRequestRef.current) setLoadingExampleId(null);
    }
  };

  const selectedPlaced = placedParts.find((p) => p.uid === selectedUid) || null;
  const selectedSpec = selectedPlaced ? getMokxiPartById(selectedPlaced.partId) || null : null;
  const selectedState = selectedPlaced ? evalResult.states[selectedPlaced.uid] : undefined;
  const connectedWires = selectedPlaced
    ? wires.filter((w) => w.fromUid === selectedPlaced.uid || w.toUid === selectedPlaced.uid)
    : [];
  const placedBoards = placedParts.filter((p) => getMokxiPartById(p.partId)?.simRole === 'board');

  const handleSendSerial = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = serialInput.trim();
    if (!cmd) return;
    playMechanicalClick();
    setLastSerialCmd(cmd);
    setSerialLogs((prev) => [
      ...prev.slice(-78),
      { id: serialLogIdRef.current++, time: nowTimeStr(), source: 'TX →', text: cmd, tone: 'info' },
    ]);
    setSerialInput('');
  };

  const handleSubmitCircuitToTeacher = async () => {
    if (sendingReport) return;
    playMechanicalClick();
    setSendingReport(true);
    const activeKit = WORKBENCH_STARTER_KITS.find((k) => k.id === activeKitId);
    const lessonId = loadedExample?.id || activeKitId || 'custom_circuit';
    const lessonTitle = loadedExample?.name || activeKit?.label || 'Mạch số 3D tự lắp';
    const primaryBoardUid = activeBoardUid || placedBoards[0]?.uid || null;
    const code = primaryBoardUid ? boardCodes[primaryBoardUid] : undefined;
    try {
      const res = await submitLabReport({
        labKind: 'logic3d',
        lessonId,
        lessonTitle,
        status: `Hoàn thành mạch 3D (${placedParts.length} linh kiện, ${wires.length} dây)`,
        scoreLabel: `${evalResult.activeCount} linh kiện hoạt động`,
        code,
      });
      const text = res.deliveredCount > 0
        ? `✔ Đã gửi kết quả "${lessonTitle}" tới ${res.deliveredCount} giáo viên bộ môn (${res.classroomNames.join(', ')}).`
        : `Đã lưu kết quả "${lessonTitle}" (chưa tham gia lớp học nên chưa gửi thông báo tới giáo viên).`;
      setSerialLogs((prev) => [...prev.slice(-79), { id: serialLogIdRef.current++, time: nowTimeStr(), source: 'LMS', tone: 'info', text }]);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Chưa gửi được kết quả tới giáo viên.';
      setSerialLogs((prev) => [...prev.slice(-79), { id: serialLogIdRef.current++, time: nowTimeStr(), source: 'LMS', tone: 'err', text: message }]);
    } finally {
      setSendingReport(false);
    }
  };

  return (
    <div className="space-y-3 p-4">
      <div className={`grid grid-cols-1 gap-4 ${rightTab === 'code' ? 'xl:grid-cols-[minmax(0,1fr)_minmax(480px,1fr)]' : 'lg:grid-cols-[minmax(0,1fr)_390px]'}`}>
        {/* LEFT: DEDICATED TOOLBAR + 3D / 2D WORKBENCH */}
        <div className="space-y-2.5 min-w-0">
          {/* Dedicated Top Action Toolbar (never clips or overlaps canvas) */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/90 dark:bg-[#141418] border border-[#E6DFD3] dark:border-[#27272A] shadow-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  playMechanicalClick();
                  setSimRunning((v) => !v);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border shadow-xs cursor-pointer transition-colors ${
                  simRunning
                    ? 'bg-red-600 text-white border-red-700 hover:bg-red-700'
                    : 'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700'
                }`}
                title={simRunning ? 'Dừng mô phỏng' : 'Chạy mô phỏng'}
              >
                {simRunning ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
                <span>{simRunning ? 'Dừng' : 'Chạy'}</span>
              </button>

              <button type="button" onClick={handleReset} className="uiv-keycap-btn" title="Reset trạng thái và cảm biến">
                <RotateCw className="w-3 h-3 inline mr-1" />
                Reset
              </button>
              <button type="button" onClick={() => void handleToggleSound()} aria-pressed={soundEnabled}
                className={`uiv-keycap-btn ${soundEnabled ? 'is-active' : ''}`} title="Bật/tắt âm thanh buzzer">
                {soundEnabled ? <Volume2 className="w-3 h-3 inline mr-1" /> : <VolumeX className="w-3 h-3 inline mr-1" />}
                {soundEnabled ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}
              </button>
              <button
                type="button"
                disabled={sendingReport || placedParts.length === 0}
                onClick={() => void handleSubmitCircuitToTeacher()}
                className="uiv-keycap-btn"
                title="Gửi kết quả mạch và code cho giáo viên bộ môn"
              >
                <Send className="w-3 h-3 inline mr-1" />
                {sendingReport ? 'Đang gửi…' : 'Gửi GV'}
              </button>

              <div className="inline-flex rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setViewMode('3d');
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                    viewMode === '3d'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>3D</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setViewMode('2d');
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                    viewMode === '2d'
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>2D Sơ đồ</span>
                </button>
              </div>

              {WORKBENCH_STARTER_KITS.filter((kit) => !['iot_temp', 'smart_door', 'relay_light', 'digital_shift'].includes(kit.id)).map((kit) => (
                <button
                  key={kit.id}
                  type="button"
                  title={kit.description}
                  onClick={() => handleSelectKit(kit.id)}
                  className={`uiv-keycap-btn ${activeKitId === kit.id ? 'is-active' : ''}`}
                >
                  {kit.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  playMechanicalClick();
                  setClockRunning((v) => !v);
                }}
                className={`uiv-keycap-btn ${clockRunning ? 'is-active' : ''}`}
              >
                {clockRunning ? <Pause className="w-3 h-3 inline mr-1" /> : <Play className="w-3 h-3 inline mr-1" />}
                Xung 1Hz
              </button>
              <button
                type="button"
                onClick={() => {
                  playMechanicalClick();
                  setMoveMode(false);
                  setWireMode((v) => !v);
                  setWireSource(null);
                }}
                className={`uiv-keycap-btn ${wireMode ? 'is-active' : ''}`}
              >
                <Cable className="w-3 h-3 inline mr-1" />
                {wireMode ? (wireSource ? 'Chọn chân đích…' : 'Chọn chân nguồn…') : 'Nối dây'}
              </button>
              {viewMode === '3d' && <button type="button" aria-pressed={moveMode}
                onClick={() => { setMoveMode((value) => !value); setWireMode(false); setWireSource(null); }}
                className={`uiv-keycap-btn ${moveMode ? 'is-active' : ''}`}
                title="Kéo linh kiện trên bàn; có thể giữ Shift để di chuyển nhanh, Escape để hủy">
                <Move className="w-3 h-3 inline mr-1" />Di chuyển
              </button>}
              <button type="button" onClick={handleClearAll} className="uiv-keycap-btn">
                <Trash2 className="w-3 h-3 inline mr-1" />
                Xóa sạch
              </button>
              <button type="button" onClick={() => setGuideOpen(true)} className="uiv-keycap-btn"
                aria-haspopup="dialog" aria-expanded={guideOpen}>
                <BookOpen className="w-3 h-3 inline mr-1" />Hướng dẫn
              </button>
            </div>

            {viewMode === '3d' && (
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => setCameraPreset('3d')} className="uiv-keycap-btn">
                  Góc 3D
                </button>
                <button type="button" onClick={() => setCameraPreset('top')} className="uiv-keycap-btn">
                  Từ trên
                </button>
                <button type="button" onClick={() => setCameraPreset('chip')} className="uiv-keycap-btn">
                  Cận cảnh
                </button>
              </div>
            )}
          </div>

          {soundError && <p role="status" className="text-xs text-amber-700">{soundError}</p>}

          <div className="relative rounded-2xl overflow-hidden border border-[#cbd5e1] dark:border-[#334155] bg-[#e2ecf5] dark:bg-[#090d14] min-h-[520px] lg:min-h-[580px]">
            {viewMode === '2d' ? (
              <Workbench2DEditor
                placedParts={placedParts}
                wires={wires}
                states={evalResult.states}
                wireStates={evalResult.wireStates}
                selectedUid={selectedUid}
                wireSource={wireSource}
                onSelectPart={(uid) => {
                  setSelectedUid(uid);
                  if (getMokxiPartById(placedParts.find((p) => p.uid === uid)?.partId || '')?.simRole === 'board') {
                    setActiveBoardUid(uid);
                  }
                }}
                onPinClick={handlePinPick}
                onMovePart={(uid, nextPos) => {
                  setPlacedParts((prev) =>
                    prev.map((p) => (p.uid === uid ? { ...p, pos: nextPos } : p))
                  );
                }}
              />
            ) : webglError ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center text-slate-700 dark:text-slate-300 space-y-2">
                <Cpu className="w-8 h-8 text-emerald-500" />
                <p className="text-sm font-bold">Trình duyệt chưa bật WebGL để dựng bàn mạch 3D.</p>
              </div>
            ) : (
              <div
                ref={containerRef}
                className="w-full h-full min-h-[520px] lg:min-h-[580px] cursor-grab active:cursor-grabbing"
              />
            )}

            {/* Bottom Telemetry */}
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
              <div className="uiv-7seg-bezel text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  {viewMode === '2d' ? 'SƠ ĐỒ 2D:' : 'MẠCH 3D:'}
                </span>
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {placedParts.length} linh kiện
                </span>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span className="font-bold text-sky-700 dark:text-sky-400">{wires.length} dây</span>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                  {evalResult.activeCount} hoạt động
                </span>
              </div>

              <div className="px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-900/85 border border-slate-300/80 dark:border-slate-700 shadow-xs text-[11px] text-slate-700 dark:text-slate-300">
                {hoveredPin ? (
                  <span className="font-bold text-cyan-700 dark:text-cyan-300">
                    Chân: {hoveredPin.partName} [{hoveredPin.pinName}] (Click để nối dây)
                  </span>
                ) : wireSource ? (
                  <span className="font-bold text-amber-700 dark:text-amber-300">
                    Đang nối từ [{wireSource.pinName || 'chân mặc định'}] → Click vào chân đích
                  </span>
                ) : viewMode === '2d' ? (
                  'Kéo linh kiện để di chuyển trên lưới 2D · Click chân vàng để nối dây 90°'
                ) : moveMode ? (
                  'Kéo linh kiện: di chuyển · Phím mũi tên: dịch 0,1 · Escape: hủy'
                ) : (
                  'Kéo: xoay · Cuộn: zoom · Phải: pan · Shift+kéo: di chuyển · Kéo núm / Alt+kéo cảm biến: đổi giá trị'
                )}
              </div>
            </div>
          </div>

          <div aria-label="Trạng thái mạch" data-testid="workbench-signals" className="flex flex-wrap gap-1.5">
            {placedParts.filter((part) => getMokxiPartById(part.partId)).map((part) => {
              const spec = getMokxiPartById(part.partId)!;
              const state = evalResult.states[part.uid];
              return <button key={part.uid} type="button" onClick={() => { setSelectedUid(part.uid); if (rightTab === 'examples') setRightTab('catalog'); }}
                data-part-id={part.partId} data-part-uid={part.uid} data-active={Boolean(state?.active)}
                className={`px-2 py-1.5 text-xs rounded-lg border cursor-pointer ${selectedUid === part.uid ? 'border-cyan-500 bg-cyan-50 text-cyan-900' : 'border-slate-300 bg-white/90 text-slate-700'}`}>
                <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 ${state?.active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                <b>{spec.nameVi}</b>: {state?.readout || state?.statusVi || '—'}
              </button>;
            })}
          </div>
        </div>

        {/* RIGHT: INSPECTOR + TABS (KHO 877 LINH KIỆN / CODE BO MẠCH) */}
        <aside className="space-y-3 min-w-0">
          {/* Right Panel Mode Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white/85 dark:bg-[#141418] border border-[#E6DFD3] dark:border-[#27272A]">
            <button
              type="button"
              onClick={() => {
                playMechanicalClick();
                setRightTab('catalog');
              }}
              className={`py-1.5 px-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                rightTab === 'catalog'
                  ? 'bg-emerald-600 text-white'
                  : 'text-[#57534E] dark:text-[#A1A1AA] hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Kho {MOKXI_PARTS.length}
            </button>
            <button type="button" onClick={() => { playMechanicalClick(); setRightTab('examples'); }}
              className={`py-1.5 px-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${rightTab === 'examples' ? 'bg-emerald-600 text-white' : 'text-[#57534E] dark:text-[#A1A1AA] hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
              Ví dụ (1500)
            </button>
            <button
              type="button"
              onClick={() => {
                playMechanicalClick();
                setRightTab('code');
              }}
              className={`py-1.5 px-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                rightTab === 'code'
                  ? 'bg-sky-600 text-white'
                  : 'text-[#57534E] dark:text-[#A1A1AA] hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Code ({placedBoards.length})</span>
            </button>
          </div>

          {loadedExample && <p role="status" className="text-xs text-emerald-700 dark:text-emerald-400">{loadedExample.name} · {placedParts.length} linh kiện / {wires.length} dây</p>}
          <div hidden={rightTab !== 'examples'}>
            <MokxiExamplesPanel active={rightTab === 'examples'} loadingId={loadingExampleId} loadedId={loadedExample?.id ?? null} loadError={exampleError} onLoad={handleLoadMokxiExample} />
          </div>

          {rightTab !== 'examples' && selectedPlaced && selectedSpec && selectedState && (
            <div className="uiv-hud-card space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: MOKXI_CATEGORY_MAP[selectedSpec.category].accentHex }}
                    />
                    <span className="text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                      {selectedSpec.nameVi}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#57534E] dark:text-[#A1A1AA] truncate">
                    {selectedSpec.nameEn !== selectedSpec.nameVi
                      ? `${selectedSpec.nameEn} · `
                      : ''}
                    {MOKXI_CATEGORY_MAP[selectedSpec.category].labelVi} ({selectedSpec.pinCount} chân)
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    selectedState.active
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {selectedState.statusVi}
                </span>
              </div>

              <p className="text-xs font-mono text-cyan-800 dark:text-cyan-300" data-testid="selected-readout">
                {selectedState.readout || selectedState.statusVi}
              </p>
              {Boolean(selectedState.controlPins?.length) && (
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Điều khiển: {selectedState.controlPins!.map((control) => {
                    const separator = control.lastIndexOf(':');
                    const uid = control.slice(0, separator);
                    const part = placedParts.find((p) => p.uid === uid);
                    const name = part ? getMokxiPartById(part.partId)?.nameVi : uid;
                    return `${name} [${control.slice(separator + 1)}]`;
                  }).join(' · ')}
                </p>
              )}

              {/* Interactive clickable pins */}
              <div className="flex flex-wrap gap-1">
                {selectedSpec.pins.map((pin, i) => {
                  const isSrcPin =
                    wireSource?.uid === selectedPlaced.uid && wireSource.pinName === pin;
                  const level = evalResult.pinLevels?.[selectedPlaced.uid]?.[pin] ?? 0;
                  const signal = level === 0 ? 'LOW' : level === 1 ? 'HIGH' : `PWM ${Math.round(level * 100)}%`;
                  return (
                    <button
                      key={`${pin}-${i}`}
                      type="button"
                      onClick={() => handlePinPick(selectedPlaced.uid, pin)}
                      title={`Chân ${pin}: ${signal} · Click để nối dây`}
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-mono cursor-pointer transition-colors ${
                        isSrcPin
                          ? 'bg-amber-500 text-white border-amber-500 font-bold'
                          : 'bg-[#F3EFE6] dark:bg-[#202024] border-[#E6DFD3] dark:border-[#27272A] text-[#57534E] dark:text-[#A1A1AA] hover:border-emerald-500 hover:text-emerald-700'
                      }`}
                    >
                      {pin}
                    </button>
                  );
                })}
                {selectedSpec.pinCount > selectedSpec.pins.length && (
                  <span className="text-[10px] text-[#57534E] dark:text-[#A1A1AA] self-center">
                    +{selectedSpec.pinCount - selectedSpec.pins.length} chân
                  </span>
                )}
              </div>

              {/* Interactive slider or rocker toggle */}
              {selectedSpec.simRole === 'sensor' || selectedSpec.simRole === 'input_analog' ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    <span>Giá trị mô phỏng</span>
                    <span className="font-mono text-cyan-700 dark:text-cyan-400">
                      {selectedState.readout} ({selectedPlaced.analogValue}%)
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label={`Giá trị ${selectedSpec.nameVi}`}
                    min={0}
                    max={100}
                    value={selectedPlaced.analogValue}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setPlacedParts((prev) =>
                        prev.map((p) => (p.uid === selectedPlaced.uid ? { ...p, analogValue: val } : p))
                      );
                    }}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>
              ) : ['input_bool', 'power', 'clock', 'board'].includes(selectedSpec.simRole) ? (
                <div className="uiv-rocker-wrap">
                  <span className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5]">
                    Trạng thái bật / tắt
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={selectedPlaced.toggleOn}
                    onClick={() => {
                      playMechanicalClick();
                      setPlacedParts((prev) =>
                        prev.map((p) =>
                          p.uid === selectedPlaced.uid ? { ...p, toggleOn: !p.toggleOn } : p
                        )
                      );
                    }}
                    className="uiv-rocker-switch"
                  >
                    <span className="uiv-rocker-paddle">
                      <span>0</span>
                      <span>1</span>
                    </span>
                  </button>
                </div>
              ) : null}

              {/* Quick part actions */}
              <p data-testid="selected-position" className="text-[11px] text-slate-500 font-mono">
                Vị trí X: {selectedPlaced.pos[0].toFixed(1)} · Z: {selectedPlaced.pos[2].toFixed(1)}
              </p>
              <div className="flex items-center gap-1.5">
                {selectedSpec.simRole === 'board' && (
                  <button
                    type="button"
                    onClick={() => {
                      playMechanicalClick();
                      setActiveBoardUid(selectedPlaced.uid);
                      setRightTab('code');
                    }}
                    className="uiv-keycap-btn is-active"
                  >
                    <Code2 className="w-3 h-3 inline mr-1" />
                    Viết code
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setMoveMode(false);
                    setWireMode(true);
                    setWireSource({ uid: selectedPlaced.uid });
                  }}
                  className="uiv-keycap-btn flex-1"
                >
                  <Cable className="w-3 h-3 inline mr-1" />
                  Nối dây
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setPlacedParts((prev) =>
                      prev.map((p) =>
                        p.uid === selectedPlaced.uid ? { ...p, rotY: p.rotY + Math.PI / 2 } : p
                      )
                    );
                  }}
                  className="uiv-keycap-btn"
                  title="Xoay 90°"
                >
                  <RotateCw className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="uiv-keycap-btn text-red-600 dark:text-red-400"
                  title="Xóa linh kiện"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>

              {connectedWires.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1 border-t border-[#E6DFD3] dark:border-[#27272A]">
                  {connectedWires.map((w) => {
                    const isFrom = w.fromUid === selectedPlaced.uid;
                    const otherUid = isFrom ? w.toUid : w.fromUid;
                    const myPin = isFrom ? w.fromPin : w.toPin;
                    const otherPin = isFrom ? w.toPin : w.fromPin;
                    const otherPart = placedParts.find((p) => p.uid === otherUid);
                    const otherSpec = otherPart ? getMokxiPartById(otherPart.partId) : undefined;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          playMechanicalClick();
                          setWires((prev) => prev.filter((item) => item.id !== w.id));
                        }}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/10 text-[10px] font-medium text-emerald-800 dark:text-emerald-300 hover:bg-red-500/15 hover:text-red-600 cursor-pointer"
                        title="Bấm để tháo dây nối"
                      >
                        <span>
                          {myPin ? `[${myPin}] ` : ''}
                          {isFrom ? '→' : '←'} {otherSpec?.nameVi || otherUid}
                          {otherPin ? ` [${otherPin}]` : ''}
                        </span>
                        <X className="w-2.5 h-2.5" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {rightTab === 'code' ? (
            <BoardCodePanel
              placedParts={placedParts}
              wires={wires}
              activeBoardUid={activeBoardUid}
              boardCodes={boardCodes}
              boardLangs={boardLangs}
              boardResults={boardCodeResults}
              onSelectBoard={(uid) => {
                setActiveBoardUid(uid);
                setSelectedUid(uid);
              }}
              onChangeCode={(uid, nextCode) =>
                setBoardCodes((prev) => ({ ...prev, [uid]: nextCode }))
              }
              onChangeLang={(uid, nextLang) => {
                setBoardLangs((prev) => ({ ...prev, [uid]: nextLang }));
                const part = placedParts.find((p) => p.uid === uid);
                const sp = part ? getMokxiPartById(part.partId) : undefined;
                if (sp) {
                  setBoardCodes((prev) => ({
                    ...prev,
                    [uid]: getDefaultBoardCode(sp, activeKitId, nextLang),
                  }));
                }
              }}
              onRunBoardCode={(uid) => {
                playMechanicalClick();
                const part = placedParts.find((p) => p.uid === uid);
                const sp = part ? getMokxiPartById(part.partId) : undefined;
                const code = boardCodes[uid] || '';
                const context = buildBoardCodeContext(uid, placedParts, wires, clockTick, code);
                const result = context ? executeBoardCode(code, { ...context, elapsedMs }) : undefined;
                setSimRunning(Boolean(result?.ok));
                lastSerialSignatureRef.current = '';
                setSerialLogs((prev) => [
                  ...prev.slice(-78),
                  {
                    id: serialLogIdRef.current++,
                    time: nowTimeStr(),
                    source: sp?.nameVi || uid,
                    text: result?.ok ? 'Đã nạp chương trình mô phỏng. GPIO cập nhật theo code và dây nối.' : result?.diagnostics.join(' · ') || 'Chưa có bo mạch để chạy.',
                    tone: result?.ok ? 'info' : 'err',
                  },
                ]);
              }}
              onQuickAddBoard={(partId) => {
                handleAddPart(partId);
                setRightTab('code');
              }}
            />
          ) : rightTab === 'catalog' ? (
            /* 877-PART SEARCHABLE VIETNAMESE CATALOG */
            <div className="uiv-hud-card space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Kho linh kiện ({MOKXI_PARTS.length})
                </span>
                <span className="text-[11px] font-mono text-[#57534E] dark:text-[#A1A1AA]">
                  {filteredParts.length} kết quả
                </span>
              </div>

              {/* Search box */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm linh kiện (ESP32, cảm biến, LED, 74HC...)"
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-[#E6DFD3] dark:border-[#334155] bg-white dark:bg-[#141418] text-xs text-[#1C1917] dark:text-[#F4F4F5] placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="Xóa tìm kiếm"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* 10 Vietnamese Category Pills matching exact 877 counts */}
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setActiveCategory('all')}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold border cursor-pointer transition-colors ${
                    activeCategory === 'all'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-[#F8F6F1] dark:bg-[#1a1a20] text-[#57534E] dark:text-[#A1A1AA] border-[#E6DFD3] dark:border-[#27272A] hover:border-emerald-500/60'
                  }`}
                >
                  Tất cả {MOKXI_PARTS.length}
                </button>
                {MOKXI_CATEGORIES.map((cat) => {
                  const isAct = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(cat.id)}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold border cursor-pointer transition-colors ${
                        isAct
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-[#F8F6F1] dark:bg-[#1a1a20] text-[#57534E] dark:text-[#A1A1AA] border-[#E6DFD3] dark:border-[#27272A] hover:border-emerald-500/60'
                      }`}
                    >
                      {cat.labelVi} {cat.count}
                    </button>
                  );
                })}
              </div>

              {/* Paginated Part Cards */}
              <div className="max-h-[260px] overflow-y-auto space-y-1 pr-1">
                {filteredParts.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#57534E] dark:text-[#A1A1AA]">
                    Không tìm thấy linh kiện phù hợp.
                  </div>
                ) : (
                  filteredParts.slice(0, visibleLimit).map((part) => {
                    const cat = MOKXI_CATEGORY_MAP[part.category];
                    return (
                      <button
                        key={part.id}
                        type="button"
                        data-catalog-part-id={part.id}
                        onClick={() => handleAddPart(part.id)}
                        title={`Thêm ${part.nameVi}`}
                        className="w-full text-left flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[#E6DFD3] dark:border-[#27272A] bg-white/80 dark:bg-[#16161b] hover:border-emerald-500 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/20 cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: cat.accentHex }}
                            />
                            <span className="text-xs font-bold text-[#1C1917] dark:text-[#F4F4F5] truncate">
                              {part.nameVi}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#57534E] dark:text-[#A1A1AA] truncate pl-3.5">
                            {cat.labelVi} · {part.pinCount} chân
                            {part.nameEn !== part.nameVi ? ` · ${part.nameEn}` : ''}
                          </div>
                        </div>
                        <span className="w-6 h-6 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                          <Plus className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    );
                  })
                )}

                {filteredParts.length > visibleLimit && (
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((n) => n + 40)}
                    className="w-full py-1.5 rounded-lg border border-dashed border-emerald-500/50 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 cursor-pointer"
                  >
                    Xem thêm (+{Math.min(40, filteredParts.length - visibleLimit)} / còn{' '}
                    {filteredParts.length - visibleLimit})
                  </button>
                )}
              </div>
            </div>
          ) : null}
        </aside>
      </div>

      {/* BOTTOM SERIAL MONITOR DOCK (MÀN HÌNH NỐI TIẾP) */}
      <div className="rounded-2xl border border-slate-300 dark:border-slate-700 bg-[#0d1117] text-slate-200 overflow-hidden shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#161b22] border-b border-slate-800 text-xs">
          <div className="flex items-center gap-2">
            <Terminal className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-bold text-slate-100">Màn hình nối tiếp (Serial Monitor)</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                simRunning ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700 text-slate-300'
              }`}
            >
              {simRunning ? 'Đang chạy · 115200 baud' : 'Đã dừng'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSerialPaused((v) => !v)}
              className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                serialPaused ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {serialPaused ? 'Tiếp tục đọc' : 'Tạm dừng đọc'}
            </button>
            <button
              type="button"
              onClick={() => setSerialLogs([])}
              className="px-2 py-1 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 text-[11px] font-semibold cursor-pointer"
            >
              Xóa
            </button>
          </div>
        </div>

        <div className="px-3 py-2 max-h-28 overflow-y-auto font-mono text-[11px] space-y-0.5">
          {serialLogs.length === 0 ? (
            <div className="text-slate-500">Chưa có dữ liệu Serial. Nhấn Chạy hoặc Nạp & Chạy để xem log...</div>
          ) : (
            serialLogs.map((log) => (
              <div key={log.id} className="flex items-baseline gap-2">
                <span className="text-slate-500 shrink-0">[{log.time}]</span>
                <span className="text-sky-400 font-bold shrink-0">{log.source}:</span>
                <span
                  className={
                    log.tone === 'err'
                      ? 'text-red-400'
                      : log.tone === 'info'
                      ? 'text-emerald-300'
                      : 'text-slate-200'
                  }
                >
                  {log.text}
                </span>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSendSerial}
          className="flex items-center gap-2 px-3 py-1.5 bg-[#161b22] border-t border-slate-800"
        >
          <input
            type="text"
            value={serialInput}
            onChange={(e) => setSerialInput(e.target.value)}
            placeholder="Gửi lệnh tới bo mạch (VD: STATUS, ON, OFF, HELP)..."
            className="flex-1 bg-[#0d1117] border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
          >
            <Send className="w-3 h-3" />
            <span>Gửi</span>
          </button>
        </form>
      </div>
      <Workbench3DGuide open={guideOpen} onClose={closeGuide} />
    </div>
  );
};
