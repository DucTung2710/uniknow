import React, { useRef, useState } from 'react';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { getMokxiPartById, type MokxiPartSpec } from './mokxiPartsCatalog';
import { classifyBoardArchetype } from './workbench3dBoards';
import type { PartRuntimeState, PlacedWorkbenchPart, WorkbenchWire } from './workbench3dEngine';
import {
  buildManhattanWirePoints,
  getBoardVisualScale,
  getPartFootprintBox,
  getPartPinAnchors,
  getWireColorHex,
  getWorldPinAnchor,
} from './workbench3dWiring';

interface Workbench2DEditorProps {
  placedParts: PlacedWorkbenchPart[];
  wires: WorkbenchWire[];
  states: Record<string, PartRuntimeState>;
  wireStates: Record<string, boolean>;
  selectedUid: string | null;
  wireSource: { uid: string; pinName?: string } | null;
  onSelectPart: (uid: string) => void;
  onPinClick: (uid: string, pinName: string) => void;
  onMovePart: (uid: string, pos: [number, number, number]) => void;
}

const VIEW_W = 1040;
const VIEW_H = 580;
const SCALE = 86;

function worldToSvg(wx: number, wz: number): [number, number] {
  return [VIEW_W / 2 + wx * SCALE, VIEW_H / 2 + wz * SCALE];
}

function render2DPartGraphic(
  part: PlacedWorkbenchPart,
  spec: MokxiPartSpec,
  state?: PartRuntimeState
): React.ReactNode {
  const active = Boolean(state?.active);
  const rotDeg = -(part.rotY * 180) / Math.PI;

  if (spec.visualKind === 'board') {
    const arch = classifyBoardArchetype(spec.id);
    const isUno = arch === 'uno' || arch === 'mega';
    const isPico = arch === 'pico' || arch === 'rpi_sbc' || arch === 'rpi_zero';
    const isNucleo = arch === 'nucleo';
    const isCpx = arch === 'cpx';
    const [sx, sz] = getBoardVisualScale(spec);
    const w = arch === 'mega' ? 156 : arch === 'xiao' ? 76 : 132;
    const h = arch === 'nano' || arch === 'pico' ? 54 : 84;
    const bg = isUno
      ? '#007c91'
      : isPico
      ? '#059669'
      : isNucleo
      ? '#f8fafc'
      : '#111827';
    const textCol = isNucleo ? '#0f172a' : '#f8fafc';

    return (
      <g transform={`rotate(${rotDeg}) scale(${sx} ${sz})`}>
        {isCpx ? (
          <ellipse rx={44} ry={44} fill="#18181b" stroke="#fbbf24" strokeWidth={2.5} />
        ) : (
          <rect
            x={-w / 2}
            y={-h / 2}
            width={w}
            height={h}
            rx={6}
            fill={bg}
            stroke="#475569"
            strokeWidth={1.6}
          />
        )}
        {/* USB port */}
        <rect x={-w / 2 - 4} y={-10} width={14} height={20} rx={2} fill="#cbd5e1" stroke="#64748b" />
        {/* RF Shield / MCU */}
        <rect
          x={-16}
          y={-18}
          width={38}
          height={36}
          rx={3}
          fill={arch.startsWith('esp') ? '#94a3b8' : '#1e293b'}
          stroke="#64748b"
        />
        {/* WiFi Meander */}
        {arch.startsWith('esp') && (
          <path
            d={`M${w / 2 - 16},-14 h10 v6 h-8 v6 h8 v6 h-10`}
            fill="none"
            stroke="#fbbf24"
            strokeWidth={2}
          />
        )}
        {/* Status LED */}
        <circle
          cx={-w / 2 + 22}
          cy={h / 2 - 14}
          r={4}
          fill={active ? '#10b981' : '#334155'}
        />
        <text
          x={2}
          y={4}
          textAnchor="middle"
          fontSize="10"
          fontFamily="monospace"
          fontWeight="bold"
          fill={textCol}
        >
          {spec.id.toUpperCase().slice(0, 10)}
        </text>
      </g>
    );
  }

  switch (spec.visualKind) {
    case 'display_oled':
    case 'display_lcd':
    case 'display_seg':
    case 'display_matrix':
    case 'instrument': {
      const isLcd = spec.visualKind === 'display_lcd';
      return (
        <g transform={`rotate(${rotDeg})`}>
          <rect
            x={-58}
            y={-37}
            width={116}
            height={74}
            rx={5}
            fill={isLcd ? '#15803d' : '#1e293b'}
            stroke="#475569"
            strokeWidth={1.5}
          />
          <rect
            x={-48}
            y={-21}
            width={96}
            height={48}
            rx={3}
            fill={isLcd ? '#052e16' : '#091524'}
            stroke={active ? '#38bdf8' : '#334155'}
            strokeWidth={1.5}
          />
          <text
            x={0}
            y={8}
            textAnchor="middle"
            fontSize="13"
            fontFamily="monospace"
            fontWeight="bold"
            fill={active ? (isLcd ? '#86efac' : '#38bdf8') : '#64748b'}
          >
            {(state?.readout || 'READY').slice(0, 10)}
          </text>
        </g>
      );
    }

    case 'led':
    case 'lamp':
      return (
        <g transform={`rotate(${rotDeg})`}>
          <rect x={-20} y={-14} width={40} height={36} rx={6} fill="#1e293b" stroke="#475569" />
          <circle
            cx={0}
            cy={-2}
            r={14}
            fill={active ? (spec.visualKind === 'lamp' ? '#fbbf24' : '#ef4444') : '#7f1d1d'}
            stroke="#fca5a5"
            strokeWidth={active ? 2.5 : 1}
          />
        </g>
      );

    case 'resistor':
      return (
        <g transform={`rotate(${rotDeg})`}>
          <line x1={-48} y1={0} x2={48} y2={0} stroke="#cbd5e1" strokeWidth={3} />
          <rect x={-26} y={-9} width={52} height={18} rx={6} fill="#e7cba9" stroke="#a16207" />
          <rect x={-16} y={-9} width={5} height={18} fill="#b91c1c" />
          <rect x={-6} y={-9} width={5} height={18} fill="#7c2d12" />
          <rect x={4} y={-9} width={5} height={18} fill="#d97706" />
          <rect x={14} y={-9} width={4} height={18} fill="#fbbf24" />
        </g>
      );

    case 'sensor_ultrasonic':
      return (
        <g transform={`rotate(${rotDeg})`}>
          <rect x={-56} y={-24} width={112} height={48} rx={4} fill="#0284c7" stroke="#0369a1" />
          <circle cx={-28} cy={-2} r={16} fill="#cbd5e1" stroke="#475569" strokeWidth={2} />
          <circle cx={-28} cy={-2} r={10} fill="#0f172a" />
          <circle cx={28} cy={-2} r={16} fill="#cbd5e1" stroke="#475569" strokeWidth={2} />
          <circle cx={28} cy={-2} r={10} fill="#0f172a" />
        </g>
      );

    case 'servo': {
      const ang = active ? ((state?.level ?? 0.5) - 0.5) * 140 : -45;
      return (
        <g transform={`rotate(${rotDeg})`}>
          <rect x={-36} y={-20} width={72} height={40} rx={4} fill="#0284c7" stroke="#0369a1" />
          <g transform={`translate(14, 0) rotate(${ang})`}>
            <rect x={-8} y={-5} width={44} height={10} rx={4} fill="#f8fafc" stroke="#94a3b8" />
            <circle cx={0} cy={0} r={6} fill="#fbbf24" />
          </g>
        </g>
      );
    }

    case 'buzzer':
      return (
        <g transform={`rotate(${rotDeg})`}>
          <rect x={-30} y={-24} width={60} height={48} rx={5} fill="#1e293b" stroke="#475569" />
          <circle cx={0} cy={-2} r={18} fill="#0f172a" stroke={active ? '#f59e0b' : '#475569'} strokeWidth={2} />
          <circle cx={0} cy={-2} r={6} fill="#fbbf24" />
        </g>
      );

    case 'led_strip':
      return (
        <g transform={`rotate(${rotDeg})`}>
          <rect x={-64} y={-14} width={128} height={28} rx={3} fill="#1e293b" stroke="#64748b" />
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={i} x={-56 + i * 20} y={-7} width={12} height={14} rx={2}
              fill={active ? spec.id === 'ledstrip12v' ? '#f8fafc' : '#fbbf24' : '#475569'}
              stroke={active ? '#fbbf24' : '#64748b'} />
          ))}
        </g>
      );

    case 'breadboard':
      return (
        <g transform={`rotate(${rotDeg})`}>
          <rect x={-68} y={-38} width={136} height={76} rx={4} fill="#f8fafc" stroke="#94a3b8" />
          <line x1={-60} y1={-30} x2={60} y2={-30} stroke="#ef4444" strokeWidth={2.5} />
          <line x1={-60} y1={30} x2={60} y2={30} stroke="#3b82f6" strokeWidth={2.5} />
          <rect x={-60} y={-4} width={120} height={8} fill="#cbd5e1" />
        </g>
      );

    default:
      return (
        <g transform={`rotate(${rotDeg})`}>
          <rect
            x={-40}
            y={-28}
            width={80}
            height={56}
            rx={5}
            fill={spec.visualKind === 'sensor_probe' ? '#0f766e' : '#334155'}
            stroke="#64748b"
            strokeWidth={1.4}
          />
          <rect x={-16} y={-14} width={32} height={24} rx={3} fill="#e2e8f0" opacity={0.85} />
          <circle cx={26} cy={-16} r={3.5} fill={active ? '#10b981' : '#475569'} />
        </g>
      );
  }
}

export const Workbench2DEditor: React.FC<Workbench2DEditorProps> = ({
  placedParts,
  wires,
  states,
  wireStates,
  selectedUid,
  wireSource,
  onSelectPart,
  onPinClick,
  onMovePart,
}) => {
  const [zoom, setZoom] = useState(1);
  const [hoveredPin, setHoveredPin] = useState<{ uid: string; pinName: string } | null>(null);
  const draggingRef = useRef<{ uid: string; startX: number; startY: number; origX: number; origZ: number } | null>(
    null
  );
  const svgRef = useRef<SVGSVGElement>(null);

  const byUid = new Map(placedParts.map((p) => [p.uid, p]));
  const obstacles = placedParts
    .map((p) => {
      const sp = getMokxiPartById(p.partId);
      return sp ? getPartFootprintBox(p, sp) : null;
    })
    .filter((b): b is NonNullable<typeof b> => Boolean(b));
  const fitFactor = Math.max(1, ...obstacles.map((box) => Math.max(
    (Math.max(Math.abs(box.minX), Math.abs(box.maxX)) * SCALE * 2 + 100) / VIEW_W,
    (Math.max(Math.abs(box.minZ), Math.abs(box.maxZ)) * SCALE * 2 + 140) / VIEW_H
  )));
  const vbW = VIEW_W * fitFactor / zoom;
  const vbH = VIEW_H * fitFactor / zoom;
  const vbX = (VIEW_W - vbW) / 2;
  const vbY = (VIEW_H - vbH) / 2;

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = draggingRef.current;
    if (!drag || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const dxPx = ((e.clientX - drag.startX) / rect.width) * vbW;
    const dyPx = ((e.clientY - drag.startY) / rect.height) * vbH;
    const snap = (v: number) => Math.round(v / 0.15) * 0.15;
    const maxHalfX = Math.max(5.2, (VIEW_W * fitFactor) / (2 * SCALE));
    const nextX = Math.max(-maxHalfX, Math.min(maxHalfX, snap(drag.origX + dxPx / SCALE)));
    const maxHalfZ = Math.max(2.6, (VIEW_H * fitFactor) / (2 * SCALE));
    const nextZ = Math.max(-maxHalfZ, Math.min(maxHalfZ, snap(drag.origZ + dyPx / SCALE)));
    onMovePart(drag.uid, [nextX, 0, nextZ]);
  };

  const handlePointerUp = () => {
    draggingRef.current = null;
  };

  return (
    <div className="relative w-full h-full min-h-[520px] lg:min-h-[600px] bg-[#f8fafc] dark:bg-[#0d1117] select-none overflow-hidden">
      {/* Zoom controls positioned at bottom-right away from OLED */}
      <div className="absolute bottom-12 right-3 z-10 flex items-center gap-1 bg-white/95 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 rounded-lg p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.15).toFixed(2)))}
          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
          title="Phóng to 2D"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setZoom(1)}
          className="px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer"
          title="Đặt lại 100%"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.65, +(z - 0.15).toFixed(2)))}
          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
          title="Thu nhỏ 2D"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setZoom(1)}
          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
          title="Vừa khung"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <svg
        ref={svgRef}
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        className="w-full h-full min-h-[520px] lg:min-h-[600px]"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <defs>
          <pattern id="mokxi-dot-grid" width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="11" cy="11" r="1.2" fill="#94a3b8" opacity="0.4" />
          </pattern>
        </defs>

        <rect x={vbX - 400} y={vbY - 400} width={vbW + 800} height={vbH + 800} fill="url(#mokxi-dot-grid)" />

        {/* Draw bodies first, wires next, then contacts and labels. */}
        {placedParts.map((part) => {
          const spec = getMokxiPartById(part.partId);
          if (!spec) return null;
          const [cx, cy] = worldToSvg(part.pos[0], part.pos[2]);
          const isSelected = selectedUid === part.uid;
          const box = getPartFootprintBox({ ...part, pos: [0, 0, 0] }, spec, 0.1);
          return (
            <g key={part.uid} data-part-body={part.uid} transform={`translate(${cx}, ${cy})`}>
              {/* Draggable body */}
              <g
                className="cursor-move"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectPart(part.uid);
                  draggingRef.current = {
                    uid: part.uid,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: part.pos[0],
                    origZ: part.pos[2],
                  };
                }}
              >
                {isSelected && (
                  <rect
                    x={box.minX * SCALE}
                    y={box.minZ * SCALE}
                    width={(box.maxX - box.minX) * SCALE}
                    height={(box.maxZ - box.minZ) * SCALE}
                    rx={8}
                    fill="none"
                    stroke="#06b6d4"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                  />
                )}
                {render2DPartGraphic(part, spec, states[part.uid])}
              </g>

            </g>
          );
        })}
        {/* Wires overlay bodies so their endpoints remain visible at the pins. */}
        {wires.map((w, idx) => {
          const a = byUid.get(w.fromUid);
          const b = byUid.get(w.toUid);
          if (!a || !b) return null;
          const specA = getMokxiPartById(a.partId);
          const specB = getMokxiPartById(b.partId);
          if (!specA || !specB) return null;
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
          const dStr = pts
            .map((pt, i) => {
              const [sx, sy] = worldToSvg(pt[0], pt[2]);
              return `${i === 0 ? 'M' : 'L'}${sx},${sy}`;
            })
            .join(' ');
          const color = getWireColorHex(anchorA.pinName, anchorB.pinName, idx);
          const isAct = Boolean(wireStates[w.id]);

          return (
            <g key={w.id} data-wire-id={w.id} className="pointer-events-none">
              <path
                d={dStr}
                fill="none"
                stroke={color}
                strokeWidth={isAct ? 3.2 : 2.3}
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity={isAct ? 0.95 : 0.65}
              />
              {isAct && (
                <circle r={3.4} fill="#ffffff" stroke={color} strokeWidth={1.5}>
                  <animateMotion dur="1.8s" repeatCount="indefinite" path={dStr} />
                </circle>
              )}
            </g>
          );
        })}

        {/* Pin contacts stay above wires and use their exact world anchors. */}
        {placedParts.map((part) => {
          const spec = getMokxiPartById(part.partId);
          if (!spec) return null;
          const [cx, cy] = worldToSvg(part.pos[0], part.pos[2]);
          const anchors = getPartPinAnchors(spec);
          const cRot = Math.cos(part.rotY);
          const sRot = Math.sin(part.rotY);
          const worldAnchors = anchors.map((a) => {
            const lx = a.localPos[0] * cRot + a.localPos[2] * sRot;
            const lz = -a.localPos[0] * sRot + a.localPos[2] * cRot;
            const dx = a.outwardDir[0] * cRot + a.outwardDir[1] * sRot;
            const dy = -a.outwardDir[0] * sRot + a.outwardDir[1] * cRot;
            return { ...a, px: lx * SCALE, py: lz * SCALE, dx, dy };
          });
          const box = getPartFootprintBox({ ...part, pos: [0, 0, 0] }, spec, 0.1);
          const hasTopPins = worldAnchors.some((a) => a.py < -10);
          const hasBotPins = worldAnchors.some((a) => a.py > 10);
          const titleY = spec.visualKind === 'board'
            ? Math.min(box.minZ * SCALE, ...worldAnchors.map((a) => a.py)) - Math.max(...spec.pins.map((pin) => pin.length)) * 5 - 18
            : hasTopPins && !hasBotPins ? 56 : hasTopPins && hasBotPins ? -64 : -48;
          const titleText = spec.nameVi.length > 22 ? `${spec.nameVi.slice(0, 21)}…` : spec.nameVi;

          return (
            <g key={part.uid} data-part-pins={part.uid} transform={`translate(${cx}, ${cy})`}>
              {/* Part Vietnamese Label (placed in non-colliding zone) */}
              <text
                x={0}
                y={titleY}
                textAnchor="middle"
                fontSize="11"
                fontWeight="bold"
                fill="#1e293b"
                stroke="#f8fafc"
                strokeWidth={3}
                paintOrder="stroke"
                className="dark:fill-slate-100 dark:stroke-[#0d1117] pointer-events-none"
              >
                {titleText}
              </text>

              {/* Interactive Edge Pins */}
              {worldAnchors.map((a) => {
                const isSrc = wireSource?.uid === part.uid && wireSource.pinName === a.name;
                const isHov = hoveredPin?.uid === part.uid && hoveredPin.pinName === a.name;
                const boardPin = spec.visualKind === 'board';
                const verticalLabel = boardPin && Math.abs(a.dy) >= Math.abs(a.dx);
                const labelX = boardPin && !verticalLabel ? (a.dx < 0 ? -11 : 11) : 0;
                const labelY = verticalLabel ? (a.dy < 0 ? -11 : 14) : boardPin ? 3 : a.py < 0 ? -9 : 14;
                return (
                  <g
                    key={a.name}
                    data-pin-name={a.name}
                    transform={`translate(${a.px}, ${a.py})`}
                    className="cursor-crosshair"
                    onPointerEnter={() => setHoveredPin({ uid: part.uid, pinName: a.name })}
                    onPointerLeave={() => setHoveredPin(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      onPinClick(part.uid, a.name);
                    }}
                  >
                    <title>{`${spec.nameVi} · ${a.name}`}</title>
                    <circle
                      r={isSrc || isHov ? 7.5 : 5.2}
                      fill={isSrc ? '#f59e0b' : isHov ? '#06b6d4' : '#fbbf24'}
                      stroke="#0f172a"
                      strokeWidth={1.3}
                    />
                    <text
                      x={labelX}
                      y={labelY}
                      transform={verticalLabel ? `rotate(-90 ${labelX} ${labelY})` : undefined}
                      textAnchor={verticalLabel ? a.dy < 0 ? 'start' : 'end' : boardPin ? a.dx < 0 ? 'end' : 'start' : 'middle'}
                      fontSize="8"
                      fontFamily="monospace"
                      fontWeight="bold"
                      fill="#334155"
                      stroke="#f8fafc"
                      strokeWidth={2.5}
                      paintOrder="stroke"
                      className="dark:fill-slate-200 dark:stroke-[#0d1117] pointer-events-none"
                    >
                      {a.name}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
