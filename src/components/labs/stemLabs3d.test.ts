import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import type { CylinderGeometry, Mesh } from 'three';


test('Mokxi examples load, filter, resolve breadboard nets, and safely evaluate all 1500/1500 circuits', async () => {
  const { parseMokxiExamplesIndex, filterMokxiExamples, convertMokxiExampleToWorkbench,
    fetchMokxiExamplesIndex, fetchMokxiExamplePayload, MOKXI_EXAMPLE_TOPIC_LABELS } = await import('./mokxiExamplesLoader');
  const { evaluateWorkbench } = await import('./workbench3dEngine');
  const { getMokxiPartById } = await import('./mokxiPartsCatalog');
  const { getPartFootprintBox } = await import('./workbench3dWiring');
  const { getDefaultBoardCode, getDefaultBoardLanguage, executeBoardCode } = await import('./boardCodeRuntime');
  const dir = new URL('../../../public/labs/mokxi-examples/', import.meta.url);
  const indexText = await readFile(new URL('index.json', dir), 'utf8');
  const index = parseMokxiExamplesIndex(indexText);
  const shards = await Promise.all(Array.from({ length: 15 }, async (_, i) => JSON.parse(await readFile(new URL(`shard-${i}.json`, dir), 'utf8'))));
  assert.equal(index.length, 1500);
  assert.equal(new Set(index.map((m) => m.id)).size, 1500);
  assert.equal(shards.reduce((n, s) => n + Object.keys(s).length, 0), 1500);
  assert.deepEqual(Object.fromEntries(['beginner', 'intermediate', 'advanced'].map((level) => [level, index.filter((m) => m.level === level).length])), { beginner: 712, intermediate: 610, advanced: 178 });
  assert.ok(filterMokxiExamples(index, 'oled dice').some((m) => m.id === 'oled-dice'));
  assert.ok(filterMokxiExamples(index, '555 am thanh').some((m) => m.id === '555-tone'));
  assert.ok(filterMokxiExamples(index, 'Arduino Uno').length > 0);
  assert.ok(filterMokxiExamples(index, '128x64').some((m) => m.id === 'oled-dice'));
  assert.ok(filterMokxiExamples(index, '', 'advanced', 'sensors').every((m) => m.level === 'advanced' && m.topics.includes('sensors')));
  assert.throws(() => parseMokxiExamplesIndex([index[0], index[0]]));
  assert.throws(() => parseMokxiExamplesIndex([{ ...index[0], shard: '../secret' }]));

  for (const meta of index) {
    assert.ok(meta.topics.every((topic) => MOKXI_EXAMPLE_TOPIC_LABELS[topic]), meta.id);
    const payload = shards[meta.shard][meta.id];
    assert.ok(payload, `Missing payload: ${meta.id}`);
    const original = JSON.stringify(payload);
    const { parts, wires } = convertMokxiExampleToWorkbench(meta, payload);
    assert.equal(JSON.stringify(payload), original, 'Conversion must not mutate cached source');
    assert.ok(parts.length > 0, `Every example must have compatible components: ${meta.id}`);
    assert.equal(parts.length, Math.min(18, payload.parts.filter((p: { type: string }) => getMokxiPartById(p.type) && !['breadboard', 'breadboard-half', 'breadboard-mini', 'protoshield'].includes(p.type)).length), meta.id);
    assert.ok(wires.length <= 24, meta.id);
    assert.equal(new Set(parts.map((p) => p.uid)).size, parts.length, meta.id);
    assert.equal(new Set(wires.map((w) => w.id)).size, wires.length, meta.id);
    const byUid = new Map(parts.map((p) => [p.uid, p]));
    const boxes = parts.map((p) => {
      assert.ok(getMokxiPartById(p.partId) && p.pos.every(Number.isFinite), meta.id);
      assert.notEqual(getMokxiPartById(p.partId)?.visualKind, 'breadboard');
      return getPartFootprintBox(p, getMokxiPartById(p.partId)!);
    });
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
      assert.ok(a.maxX <= b.minX || b.maxX <= a.minX || a.maxZ <= b.minZ || b.maxZ <= a.minZ, `Overlapping parts: ${meta.id} ${a.uid} ${b.uid}`);
    }));
    for (const wire of wires) {
      assert.notEqual(wire.fromUid, wire.toUid, meta.id);
      assert.ok(getMokxiPartById(byUid.get(wire.fromUid)!.partId)!.pins.includes(wire.fromPin!), meta.id);
      assert.ok(getMokxiPartById(byUid.get(wire.toUid)!.partId)!.pins.includes(wire.toPin!), meta.id);
    }
    const codeResults = Object.fromEntries(parts.filter((p) => getMokxiPartById(p.partId)?.simRole === 'board').map((p) => {
      const spec = getMokxiPartById(p.partId)!;
      const result = executeBoardCode(getDefaultBoardCode(spec, meta.id, getDefaultBoardLanguage(spec.id)), { boardSpec: spec, sensorPercent: 68, sensorReadout: '25°C', buttonPressed: false, clockTick: 1 });
      assert.equal(result.ok, true, meta.id);
      return [p.uid, result];
    }));
    for (const tick of [0, 1] as const) {
      const result = evaluateWorkbench(parts, wires, tick, codeResults);
      assert.equal(Object.keys(result.states).length, parts.length, meta.id);
      assert.ok(Object.values(result.states).every((s) => Number.isFinite(s.level) && Number.isFinite(s.voltage) && s.statusVi.length > 0), meta.id);
    }
    if (meta.id === 'zy12pdn-12v-strip') {
      assert.equal(parts.length, 2);
      assert.equal(wires.length, 2);
      const supply = parts.find((p) => p.partId === 'zy12pdn')!;
      const strip = parts.find((p) => p.partId === 'ledstrip12v')!;
      const positive = wires.find((w) => w.fromPin === '+' && w.toPin === '+12V')!;
      const ground = wires.find((w) => w.fromPin === '-' && w.toPin === 'GND')!;
      assert.ok(positive && ground);
      const on = evaluateWorkbench(parts, wires, 1);
      assert.equal(on.states[supply.uid].voltage, 12);
      assert.equal(on.states[strip.uid].voltage, 12);
      assert.equal(on.states[strip.uid].active, true);
      assert.equal(on.wireStates[ground.id], false);
      const off = evaluateWorkbench(parts.map((p) => ({ ...p, toggleOn: false })), wires, 1);
      assert.equal(off.states[supply.uid].voltage, 0);
      assert.equal(off.states[strip.uid].active, false);
      const negativeOnly = evaluateWorkbench(parts, [{ ...positive, fromPin: '-' }], 1);
      assert.equal(negativeOnly.states[strip.uid].active, false);
    }
    if (meta.id === 'oled-dice' || meta.id === '555-tone') {
      const linked = (a: string, ap: string, b: string, bp: string) => wires.some((w) => {
        const f = byUid.get(w.fromUid)!.partId; const t = byUid.get(w.toUid)!.partId;
        return f === a && w.fromPin === ap && t === b && w.toPin === bp || f === b && w.fromPin === bp && t === a && w.toPin === ap;
      });
      if (meta.id === 'oled-dice') {
        assert.equal(parts.length, 3);
        assert.ok(linked('esp32c3', '3V3', 'ssd1306', 'VCC'));
        assert.ok(linked('esp32c3', '4', 'ssd1306', 'SDA'));
        assert.ok(linked('esp32c3', '5', 'ssd1306', 'SCL'));
        assert.ok(linked('esp32c3', '3', 'arcadebutton', '2'));
      } else {
        assert.equal(parts.length, 7);
        assert.ok(linked('vcc', 'VCC', 'ne555', 'VCC'));
        assert.ok(linked('ne555', 'OUT', 'piezo', '1'));
      }
    }
  }

  // Isolated rail strips, rotated contacts, unsupported components and the safety caps.
  const fixture = { version: 1, parts: [
    { id: 'bb', type: 'breadboard', x: 0, y: 0, rot: 0 },
    { id: 'v', type: 'vcc', x: 20, y: -20, rot: 0 },
    { id: 'r', type: 'resistor', x: 80, y: 140, rot: 0 },
    { id: 'unknown', type: 'unsupported', x: 0, y: 0, rot: 0 },
  ], wires: [{ id: 'w', from: 'bb:tp8', to: 'bb:j4' }] };
  const fixtureResult = convertMokxiExampleToWorkbench(index[0], fixture);
  assert.equal(fixtureResult.parts.length, 2);
  assert.equal(fixtureResult.wires.length, 1);
  assert.equal(fixtureResult.wires[0].toPin, '1');
  const rotated = { ...fixture, parts: fixture.parts.map((p) => p.id === 'r' ? { ...p, x: 60, y: 160, rot: 90 } : p), wires: [{ id: 'w', from: 'bb:tp8', to: 'bb:a5' }] };
  assert.equal(convertMokxiExampleToWorkbench(index[0], rotated).wires.length, 1);
  assert.equal(convertMokxiExampleToWorkbench(index[0], { ...fixture, wires: [{ id: 'w', from: 'bb:bp8', to: 'bb:j4' }] }).wires.length, 0);
  const large = { version: 1, parts: Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, type: 'uno', x: i * 1000, y: -1000, rot: 0 })), wires: ['5V', 'GND', '3V3'].flatMap((pin) => Array.from({ length: 29 }, (_, i) => ({ id: `w${pin}${i}`, from: `p0:${pin}`, to: `p${i + 1}:${pin}` }))) };
  const capped = convertMokxiExampleToWorkbench(index[0], large);
  assert.equal(capped.parts.length, 18);
  assert.equal(capped.wires.length, 24);

  const originalFetch = globalThis.fetch;
  const calls: string[] = [];
  let fail = true;
  globalThis.fetch = async (input) => {
    const url = String(input); calls.push(url);
    if (fail) { fail = false; return new Response('', { status: 503 }); }
    const filename = url.split('/').at(-1)!;
    return new Response(filename === 'index.json' ? indexText : JSON.stringify(shards[Number(filename.match(/\d+/)![0])]), { status: 200 });
  };
  try {
    await assert.rejects(fetchMokxiExamplesIndex(), /503/);
    const [a, b] = await Promise.all([fetchMokxiExamplesIndex(), fetchMokxiExamplesIndex()]);
    assert.equal(a, b);
    assert.equal(calls.length, 2);
    fail = true;
    await assert.rejects(fetchMokxiExamplePayload(index[0]), /503/);
    const [p, q] = await Promise.all([fetchMokxiExamplePayload(index[0]), fetchMokxiExamplePayload(index[1])]);
    assert.ok(p.parts.length && q.parts.length);
    assert.equal(calls.filter((c) => c.endsWith('shard-0.json')).length, 2);
    assert.equal(await fetchMokxiExamplePayload(index[0]), p);
    await assert.rejects(fetchMokxiExamplePayload({ ...index[0], id: 'missing-example' }), /hợp lệ/);
  } finally { globalThis.fetch = originalFetch; }
});

test('mokxiPartsCatalog contains the original 877 parts plus 2 example parts with Vietnamese names and 879/879 simulation safety', async () => {
  const {
    MOKXI_CATEGORIES,
    MOKXI_PARTS,
    getMokxiPartById,
    searchMokxiParts,
  } = await import('./mokxiPartsCatalog');
  const {
    WORKBENCH_STARTER_KITS,
    createPlacedPart,
    evaluateWorkbench,
  } = await import('./workbench3dEngine');

  assert.equal(MOKXI_PARTS.length, 879);

  const expectedCounts: Record<string, number> = {
    basics: 5,
    boards: 86,
    inputs: 46,
    sensors: 276,
    outputs: 112,
    displays: 66,
    logic: 128,
    analog: 60,
    modules: 57,
    power: 43,
  };
  const actualCounts: Record<string, number> = {};
  for (const cat of MOKXI_CATEGORIES) actualCounts[cat.id] = cat.count;
  assert.deepEqual(actualCounts, expectedCounts);

  // Vietnamese localization & preserved technical names
  assert.equal(getMokxiPartById('led')?.nameVi, 'LED');
  assert.equal(getMokxiPartById('resistor')?.nameVi, 'Điện trở');
  assert.equal(getMokxiPartById('capacitor')?.nameVi, 'Tụ điện');
  assert.equal(getMokxiPartById('lamp')?.nameVi, 'Đèn sợi đốt');
  assert.equal(getMokxiPartById('vcc')?.nameVi, 'Nguồn VCC');
  assert.equal(getMokxiPartById('gnd')?.nameVi, 'Nối đất GND');
  assert.ok(getMokxiPartById('esp32c3')?.nameVi.includes('ESP32-C3'));
  assert.ok(getMokxiPartById('uno')?.nameVi.includes('Arduino Uno'));
  assert.ok(getMokxiPartById('pico')?.nameVi.includes('Raspberry Pi Pico'));

  // Accent-insensitive Vietnamese + technical code search
  assert.ok(searchMokxiParts('cam bien').length >= 100);
  assert.ok(searchMokxiParts('ESP32', 'boards').length >= 3);
  assert.ok(searchMokxiParts('74hc', 'logic').length >= 10);

  // Starter kits must resolve all partIds cleanly and activate outputs
  for (const kit of WORKBENCH_STARTER_KITS) {
    const placed = kit.parts.map((p) =>
      createPlacedPart(p.partId, [], {
        uid: p.uid,
        slotIndex: p.slotIndex,
        toggleOn: p.toggleOn,
        analogValue: p.analogValue,
      })
    );
    assert.equal(placed.every((p) => Boolean(getMokxiPartById(p.partId))), true);
    const res = evaluateWorkbench(placed, kit.wires, 1);
    assert.ok(res.activeCount >= 2, `Starter kit ${kit.id} should have active parts`);
  }

  // Exhaustive 879/879 simulation check (zero runtime errors for every part)
  const seenIds = new Set<string>();
  for (const part of MOKXI_PARTS) {
    assert.ok(!seenIds.has(part.id), `Duplicate part id ${part.id}`);
    seenIds.add(part.id);
    assert.ok(part.nameVi.length > 0);
    assert.ok(part.pins.length > 0);

    const pwr = createPlacedPart('vcc', [], { uid: 'p_vcc', slotIndex: 0, toggleOn: true });
    const dut = createPlacedPart(part.id, [pwr], { uid: 'p_dut', slotIndex: 1, toggleOn: true, analogValue: 75 });
    const led = createPlacedPart('led', [pwr, dut], { uid: 'p_led', slotIndex: 2 });
    const wires = [
      { id: 'w1', fromUid: 'p_vcc', toUid: 'p_dut' },
      { id: 'w2', fromUid: 'p_dut', toUid: 'p_led' },
    ];
    for (const tick of [0, 1] as const) {
      const evalRes = evaluateWorkbench([pwr, dut, led], wires, tick);
      const st = evalRes.states.p_dut;
      assert.ok(st && Number.isFinite(st.voltage) && Number.isFinite(st.level));
      assert.ok(st.statusVi.length > 0);
    }
  }
});

test('classifyBoardArchetype maps all 86 boards across 17 hardware archetypes', async () => {
  const { MOKXI_PARTS } = await import('./mokxiPartsCatalog');
  const { classifyBoardArchetype } = await import('./workbench3dBoards');

  const boards = MOKXI_PARTS.filter((p) => p.category === 'boards');
  assert.equal(boards.length, 86);

  const seenArchetypes = new Set<string>();
  for (const b of boards) {
    const arch = classifyBoardArchetype(b.id);
    assert.ok(arch.length > 0);
    seenArchetypes.add(arch);
  }
  assert.equal(seenArchetypes.size, 17);

  assert.equal(classifyBoardArchetype('uno'), 'uno');
  assert.equal(classifyBoardArchetype('mega2560'), 'mega');
  assert.equal(classifyBoardArchetype('esp32c3'), 'esp_devkit');
  assert.equal(classifyBoardArchetype('esp32cam'), 'esp_cam');
  assert.equal(classifyBoardArchetype('pico'), 'pico');
  assert.equal(classifyBoardArchetype('rpi5'), 'rpi_sbc');
  assert.equal(classifyBoardArchetype('microbit'), 'microbit');
  assert.equal(classifyBoardArchetype('cpx'), 'cpx');
  assert.equal(classifyBoardArchetype('nucleof411re'), 'nucleo');
  assert.equal(classifyBoardArchetype('bluepill'), 'stm_pill');
  assert.equal(classifyBoardArchetype('cyd'), 'smart_display');
  assert.equal(classifyBoardArchetype('tbeam'), 'lora_feather');
  assert.equal(classifyBoardArchetype('attiny85'), 'bare_dip');
  assert.equal(classifyBoardArchetype('xiao'), 'xiao');
});

test('workbench3dWiring places all 879 part pins off-center, rotates world anchors, and builds 90-degree Manhattan paths', async () => {
  const { MOKXI_PARTS, getMokxiPartById } = await import('./mokxiPartsCatalog');
  const { WORKBENCH_STARTER_KITS, createPlacedPart, evaluateWorkbench } = await import('./workbench3dEngine');
  const {
    buildManhattanWirePoints,
    getPartFootprintBox,
    getPartPinAnchors,
    getWorldPinAnchor,
    isGroundPinName,
    segmentIntersectsBox,
    BOARD_MIN_PIN_PITCH,
    getBoardVisualScale,
  } = await import('./workbench3dWiring');

  for (const part of MOKXI_PARTS) {
    const anchors = getPartPinAnchors(part);
    assert.equal(anchors.length, part.pins.length);
    for (const a of anchors) {
      const distXZ = Math.hypot(a.localPos[0], a.localPos[2]);
      assert.ok(distXZ >= 0.12, `Part ${part.id} pin ${a.name} too close to center (${distXZ})`);
    }
    if (part.visualKind === 'board') {
      const [sx, sz] = getBoardVisualScale(part);
      assert.ok(Number.isFinite(sx) && sx >= 1);
      assert.equal(sx, sz, `Board ${part.id} must retain its aspect ratio`);
      for (let i = 0; i < anchors.length; i++) {
        for (const b of anchors.slice(i + 1)) {
          const a = anchors[i];
          const gap = Math.hypot(a.localPos[0] - b.localPos[0], a.localPos[2] - b.localPos[2]);
          assert.ok(gap >= BOARD_MIN_PIN_PITCH - 1e-9, `Crowded pins: ${part.id} ${a.name}/${b.name} (${gap})`);
        }
      }
    }
  }
  assert.ok(getBoardVisualScale(getMokxiPartById('uno')!)[0] > 3, 'Arduino Uno must grow to fit all of its pins');

  // Rotation transforms pin world position accurately
  const espSpec = getMokxiPartById('esp32c3')!;
  const p0 = createPlacedPart('esp32c3', [], { uid: 'p0', slotIndex: 7, rotY: 0 });
  const p90 = createPlacedPart('esp32c3', [], { uid: 'p90', slotIndex: 7, rotY: Math.PI / 2 });
  const a0 = getWorldPinAnchor(p0, espSpec, '3V3');
  const a90 = getWorldPinAnchor(p90, espSpec, '3V3');
  assert.equal(a0.worldPos[1] - p0.pos[1], 0.2 * getBoardVisualScale(espSpec)[0], 'Pins must follow the uniformly enlarged board height');
  assert.ok(Math.hypot(a0.worldPos[0] - a90.worldPos[0], a0.worldPos[2] - a90.worldPos[2]) > 0.2);

  // Manhattan wire starts & ends on exact pin coordinates
  const oledSpec = getMokxiPartById('ssd1306')!;
  const oled = createPlacedPart('ssd1306', [], { uid: 'oled', slotIndex: 4 });
  const oledAnchor = getWorldPinAnchor(oled, oledSpec, 'VCC');
  const pts = buildManhattanWirePoints(a0.worldPos, a0.worldOutDir, oledAnchor.worldPos, oledAnchor.worldOutDir, 0);
  assert.ok(pts.length >= 6);
  assert.deepEqual(pts[0], a0.worldPos);
  assert.deepEqual(pts[pts.length - 1], oledAnchor.worldPos);
  assert.ok(pts[1][1] > a0.worldPos[1], 'Wire must rise above its source terminal before leaving the board');
  assert.ok(pts[pts.length - 2][1] > oledAnchor.worldPos[1], 'Wire must approach its destination terminal from above');
  for (const pt of pts) {
    assert.ok(pt.every((v) => Number.isFinite(v)));
  }

  // Starter kits use real pin names and GND wires stay non-active
  for (const kit of WORKBENCH_STARTER_KITS) {
    const placed = kit.parts.map((p) =>
      createPlacedPart(p.partId, [], {
        uid: p.uid,
        slotIndex: p.slotIndex,
        toggleOn: p.toggleOn,
        analogValue: p.analogValue,
      })
    );
    const byUid = new Map(placed.map((p) => [p.uid, p]));
    const obstacles = placed.map((p) => getPartFootprintBox(p, getMokxiPartById(p.partId)!));
    const evalRes = evaluateWorkbench(placed, kit.wires, 1);
    kit.wires.forEach((w, idx) => {
      const partA = byUid.get(w.fromUid)!;
      const partB = byUid.get(w.toUid)!;
      const spA = getMokxiPartById(partA.partId)!;
      const spB = getMokxiPartById(partB.partId)!;
      assert.ok(w.fromPin && spA.pins.includes(w.fromPin), `Missing fromPin ${w.fromPin} on ${spA.id}`);
      assert.ok(w.toPin && spB.pins.includes(w.toPin), `Missing toPin ${w.toPin} on ${spB.id}`);
      if (isGroundPinName(w.fromPin) || isGroundPinName(w.toPin)) {
        assert.equal(evalRes.wireStates[w.id], false);
      }

      // Assert zero wire segments cut through non-endpoint boxes or endpoint inner cores
      const ancA = getWorldPinAnchor(partA, spA, w.fromPin);
      const ancB = getWorldPinAnchor(partB, spB, w.toPin);
      const pts = buildManhattanWirePoints(ancA.worldPos, ancA.worldOutDir, ancB.worldPos, ancB.worldOutDir, idx, obstacles);
      for (let i = 0; i < pts.length - 1; i++) {
        for (const box of obstacles) {
          const isEndpoint = box.uid === w.fromUid || box.uid === w.toUid;
          // Terminal rows sit inside the PCB edge. Their margin grows with the
          // board; keep checking the same inner core after uniform enlargement.
          const boxSpec = getMokxiPartById(byUid.get(box.uid)!.partId)!;
          const shrink = isEndpoint ? 0.06 + 0.16 * getBoardVisualScale(boxSpec)[0] : 0.02;
          assert.equal(
            segmentIntersectsBox(pts[i][0], pts[i][2], pts[i + 1][0], pts[i + 1][2], box, shrink),
            false,
            `Wire ${w.id} in ${kit.id} seg ${i} collides with ${box.uid}`
          );
        }
      }
    });
  }
});

test('all 86 boards attach visible wires to contacts in 2D and 3D after moving and rotating', async () => {
  const THREE = await import('three');
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { Workbench2DEditor } = await import('./Workbench2DEditor');
  const { MOKXI_PARTS } = await import('./mokxiPartsCatalog');
  const { createPlacedPart } = await import('./workbench3dEngine');
  const { addWorkbenchPinTerminals, disposeObject3D } = await import('./workbench3dMesh');
  const { getWorldPinAnchor } = await import('./workbench3dWiring');
  const boards = MOKXI_PARTS.filter((spec) => spec.visualKind === 'board');
  assert.equal(boards.length, 86);
  for (const spec of boards) {
    for (const rotY of [0, Math.PI / 2, 0.37]) {
      const board = createPlacedPart(spec.id, [], { uid: 'board', pos: [0.4, 0, -0.3], rotY });
      const root = new THREE.Group();
      root.position.fromArray(board.pos);
      root.rotation.y = rotY;
      addWorkbenchPinTerminals(root, spec, board.uid);
      root.updateMatrixWorld(true);
      const contacts = root.children.filter((child) => child.userData.kind === 'wb_terminal') as Mesh<CylinderGeometry>[];
      assert.equal(contacts.length, spec.pins.length);
      for (const contact of contacts) {
        const anchor = getWorldPinAnchor(board, spec, contact.userData.pinName);
        const surface = contact.localToWorld(new THREE.Vector3(0, contact.geometry.parameters.height / 2, 0));
        assert.ok(surface.distanceTo(new THREE.Vector3(...anchor.worldPos)) < 1e-9, `${spec.id}:${contact.userData.pinName} wire must touch its contact surface`);
      }
      disposeObject3D(root);

      const led = createPlacedPart('led', [board], { uid: 'led', pos: [6, 0, 3] });
      const wires = spec.pins.map((pin, i) => ({ id: `wire-${i}`, fromUid: board.uid, fromPin: pin, toUid: led.uid, toPin: 'A' }));
      const html = renderToStaticMarkup(createElement(Workbench2DEditor, {
        placedParts: [board, led], wires, states: {}, wireStates: {}, selectedUid: null, wireSource: null,
        onSelectPart() {}, onPinClick() {}, onMovePart() {},
      }));
      const lastBody = html.lastIndexOf('data-part-body=');
      const firstPins = html.indexOf('data-part-pins=');
      const pins = [...html.matchAll(/data-pin-name="[^"]+" transform="translate\(([^,]+), ([^)]+)\)"/g)];
      assert.equal(pins.length, spec.pins.length + 2);
      assert.ok(html.includes(`rotate(${-rotY * 180 / Math.PI})`));
      wires.forEach((wire, i) => {
        const wireIndex = html.indexOf(`data-wire-id="${wire.id}"`);
        assert.ok(wireIndex > lastBody && wireIndex < firstPins, 'Draw wires above all bodies and below all pin contacts');
        const path = html.slice(wireIndex).match(/<path d="([^"]+)"/)![1];
        const coords = [...path.matchAll(/[ML]([^,]+),([^ML ]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
        const displayed = [520 + board.pos[0] * 86 + Number(pins[i][1]), 290 + board.pos[2] * 86 + Number(pins[i][2])];
        assert.ok(Math.hypot(coords[0][0] - displayed[0], coords[0][1] - displayed[1]) < 1e-9, `${spec.id}:${wire.fromPin} wire must end at the visible pin center`);
        const ledPin = pins[spec.pins.length];
        const last = coords[coords.length - 1];
        assert.ok(Math.hypot(last[0] - (520 + led.pos[0] * 86 + Number(ledPin[1])), last[1] - (290 + led.pos[2] * 86 + Number(ledPin[2]))) < 1e-9);
      });
    }
  }
});

test('all 86 board models preserve proportions and keep selection edges and labels clear of hardware', async () => {
  const THREE = await import('three');
  const { MOKXI_PARTS } = await import('./mokxiPartsCatalog');
  const { buildWorkbenchPartMesh, disposeObject3D } = await import('./workbench3dMesh');
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
  // Geometry checks need canvas dimensions only, without a browser or WebGL.
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement() { return { width: 0, height: 0, getContext() { return null; } }; },
  } });
  try {
    for (const spec of MOKXI_PARTS.filter((part) => part.visualKind === 'board')) {
      const rig = buildWorkbenchPartMesh(spec, spec.id);
      try {
        const body = rig.root.getObjectByName('board-body')!;
        assert.ok(body);
        assert.equal(body.scale.x, body.scale.y, `${spec.id} must not flatten its components`);
        assert.equal(body.scale.x, body.scale.z, `${spec.id} must retain its PCB aspect ratio`);
        const outline = rig.root.getObjectByName('selection-outline') as InstanceType<typeof THREE.LineSegments>;
        assert.ok(outline instanceof THREE.LineSegments);
        assert.equal(outline.geometry.getAttribute('position').count, 24, `${spec.id} outline must have 12 edges without face diagonals`);
        rig.root.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(body);
        const outlineBounds = new THREE.Box3().setFromObject(outline);
        assert.ok(outlineBounds.containsBox(bounds), `${spec.id} outline must fit the actual model`);
        const badge = rig.root.getObjectByName('part-label')!;
        assert.ok(badge.position.y > bounds.max.y);
        assert.ok(badge.position.z < bounds.min.z, `${spec.id} label must not cover the PCB`);
        assert.equal(rig.pinRings.length, spec.pins.length);
      } finally { disposeObject3D(rig.root); }
    }
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'document', descriptor);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});

test('workbench allows nine parts, blocks the tenth and oversized examples, and frees capacity after deletion', async () => {
  const { WORKBENCH_MAX_PARTS, WORKBENCH_STARTER_KITS, addWorkbenchPartWithinLimit,
    assertWorkbenchCapacity, createPlacedPart } = await import('./workbench3dEngine');
  const { parseMokxiExamplesIndex, convertMokxiExampleToWorkbench } = await import('./mokxiExamplesLoader');
  assert.equal(WORKBENCH_MAX_PARTS, 9);
  let parts: ReturnType<typeof createPlacedPart>[] = [];
  for (let i = 0; i < 9; i++) parts = addWorkbenchPartWithinLimit('led', parts);
  assert.equal(parts.length, 9);
  assert.doesNotThrow(() => assertWorkbenchCapacity(parts));
  const original = JSON.stringify(parts);
  for (let i = 0; i < 20; i++) assert.throws(() => addWorkbenchPartWithinLimit('esp32c3', parts), /9\/9/);
  assert.equal(JSON.stringify(parts), original);
  parts = addWorkbenchPartWithinLimit('esp32c3', parts.slice(1));
  assert.equal(parts.length, 9);
  for (const kit of WORKBENCH_STARTER_KITS) {
    assert.doesNotThrow(() => assertWorkbenchCapacity(kit.parts.map((p) => createPlacedPart(p.partId, []))));
  }
  const dir = new URL('../../../public/labs/mokxi-examples/', import.meta.url);
  const index = parseMokxiExamplesIndex(await readFile(new URL('index.json', dir), 'utf8'));
  let accepted = 0; let rejected = 0;
  for (let shard = 0; shard < 15; shard++) {
    const data = JSON.parse(await readFile(new URL(`shard-${shard}.json`, dir), 'utf8'));
    for (const meta of index.filter((m) => m.shard === shard)) {
      const converted = convertMokxiExampleToWorkbench(meta, data[meta.id]);
      if (converted.parts.length > 9) {
        assert.throws(() => assertWorkbenchCapacity(converted.parts), /tối đa 9/);
        rejected++;
      } else { assert.doesNotThrow(() => assertWorkbenchCapacity(converted.parts)); accepted++; }
    }
  }
  assert.equal(accepted + rejected, 1500);
  assert.ok(accepted > 0 && rejected > 0);
});

test('boardCodeRuntime executes C++ & Python templates, handles syntax errors, and drives per-pin workbench outputs', async () => {
  const { getMokxiPartById } = await import('./mokxiPartsCatalog');
  const {
    executeBoardCode,
    getDefaultBoardCode,
    getDefaultBoardLanguage,
    serializeCircuitDiagramJson,
  } = await import('./boardCodeRuntime');
  const { WORKBENCH_STARTER_KITS, createPlacedPart, evaluateWorkbench } = await import('./workbench3dEngine');

  const espSpec = getMokxiPartById('esp32c3')!;
  const picoSpec = getMokxiPartById('pico')!;
  assert.equal(getDefaultBoardLanguage('esp32c3'), 'cpp');
  assert.equal(getDefaultBoardLanguage('pico'), 'python');

  const cppCode = getDefaultBoardCode(espSpec, 'iot_temp', 'cpp');
  const pyCode = getDefaultBoardCode(picoSpec, 'iot_temp', 'python');
  assert.ok(cppCode.includes('digitalWrite'));
  assert.ok(pyCode.includes('from machine import'));

  // Threshold 40 with 48°C -> pin 2 = 1 (HIGH)
  const highRes = executeBoardCode(cppCode, {
    boardSpec: espSpec,
    sensorPercent: 74,
    sensorReadout: '48°C',
    buttonPressed: false,
    clockTick: 1,
  });
  assert.equal(highRes.ok, true);
  assert.equal(highRes.pinOverrides['2'], 1);
  assert.ok(highRes.displayOverride?.includes('48'));
  assert.ok(highRes.serialLines.length > 0);

  // Raise threshold to 60 -> pin 2 = 0 (LOW)
  const raisedCode = cppCode.replace('THRESHOLD = 40', 'THRESHOLD = 60');
  const lowRes = executeBoardCode(raisedCode, {
    boardSpec: espSpec,
    sensorPercent: 74,
    sensorReadout: '48°C',
    buttonPressed: false,
    clockTick: 1,
  });
  assert.equal(lowRes.ok, true);
  assert.equal(lowRes.pinOverrides['2'], 0);

  // Syntax error detection on unbalanced braces
  const badRes = executeBoardCode('void loop() { digitalWrite(2, HIGH);', {
    boardSpec: espSpec,
    sensorPercent: 50,
    sensorReadout: '30°C',
    buttonPressed: false,
    clockTick: 0,
  });
  assert.equal(badRes.ok, false);
  assert.ok(badRes.diagnostics[0].includes('ngoặc'));

  // evaluateWorkbench applies boardCodeResults per-pin overrides
  const kit = WORKBENCH_STARTER_KITS[0];
  const placed = kit.parts.map((p) =>
    createPlacedPart(p.partId, [], {
      uid: p.uid,
      slotIndex: p.slotIndex,
      toggleOn: p.toggleOn,
      analogValue: p.analogValue,
    })
  );
  const evalOff = evaluateWorkbench(placed, kit.wires, 1, { kit_esp: lowRes });
  assert.equal(evalOff.states.kit_led.active, false);
  assert.equal(evalOff.states.kit_oled.active, true);

  // diagram.json serialization
  const jsonStr = serializeCircuitDiagramJson(placed, kit.wires);
  const parsed = JSON.parse(jsonStr);
  assert.equal(parsed.parts.length, placed.length);
  assert.equal(parsed.connections.length, kit.wires.length);
});
