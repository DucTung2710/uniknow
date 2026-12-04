import React, { useRef, useState } from 'react';
import { BookOpen, Check, Code2, Copy, FileJson, Play, Plus, Sparkles } from 'lucide-react';
import { getMokxiPartById } from './mokxiPartsCatalog';
import {
  BOARD_LIBRARIES,
  getBoardCodeTemplate,
  serializeCircuitDiagramJson,
  type BoardCodeExecutionResult,
  type BoardCodeLang,
  type BoardCodeTemplateId,
} from './boardCodeRuntime';
import type { PlacedWorkbenchPart, WorkbenchWire } from './workbench3dEngine';

interface BoardCodePanelProps {
  placedParts: PlacedWorkbenchPart[];
  wires: WorkbenchWire[];
  activeBoardUid: string | null;
  boardCodes: Record<string, string>;
  boardLangs: Record<string, BoardCodeLang>;
  boardResults: Record<string, BoardCodeExecutionResult>;
  onSelectBoard: (uid: string) => void;
  onChangeCode: (uid: string, nextCode: string) => void;
  onChangeLang: (uid: string, nextLang: BoardCodeLang) => void;
  onRunBoardCode: (uid: string) => void;
  onQuickAddBoard: (partId: string) => void;
}

const TEMPLATES: Array<{ id: BoardCodeTemplateId; label: string }> = [
  { id: 'sensor_alarm', label: 'Cảm biến + Cảnh báo' },
  { id: 'blink', label: 'Nháy LED (Blink)' },
  { id: 'servo_sweep', label: 'Quét Servo' },
  { id: 'oled_serial', label: 'OLED + Serial' },
];

export const BoardCodePanel: React.FC<BoardCodePanelProps> = ({
  placedParts,
  wires,
  activeBoardUid,
  boardCodes,
  boardLangs,
  boardResults,
  onSelectBoard,
  onChangeCode,
  onChangeLang,
  onRunBoardCode,
  onQuickAddBoard,
}) => {
  const [fileTab, setFileTab] = useState<'code' | 'diagram'>('code');
  const [showLibs, setShowLibs] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [editorFontSize, setEditorFontSize] = useState(16);
  const lineNumbersRef = useRef<HTMLDivElement>(null);

  const boards = placedParts.filter((p) => getMokxiPartById(p.partId)?.simRole === 'board');
  const currentBoard = boards.find((b) => b.uid === activeBoardUid) || boards[0] || null;
  const currentSpec = currentBoard ? getMokxiPartById(currentBoard.partId) : undefined;

  if (!currentBoard || !currentSpec) {
    return (
      <div className="uiv-hud-card space-y-3 text-center py-6">
        <Code2 className="w-8 h-8 text-emerald-600 mx-auto" />
        <div className="space-y-1">
          <div className="text-xs font-extrabold text-[#1C1917] dark:text-[#F4F4F5]">
            Chưa có Bo mạch nào trên bàn mạch
          </div>
          <p className="text-[11px] text-[#57534E] dark:text-[#A1A1AA]">
            Hãy đặt một bo mạch để mở trình viết code C++ (.ino) hoặc MicroPython (.py).
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-1.5">
          <button type="button" onClick={() => onQuickAddBoard('esp32c3')} className="uiv-keycap-btn">
            <Plus className="w-3 h-3 inline mr-1" /> ESP32-C3
          </button>
          <button type="button" onClick={() => onQuickAddBoard('uno')} className="uiv-keycap-btn">
            <Plus className="w-3 h-3 inline mr-1" /> Arduino Uno
          </button>
          <button type="button" onClick={() => onQuickAddBoard('pico')} className="uiv-keycap-btn">
            <Plus className="w-3 h-3 inline mr-1" /> Pi Pico
          </button>
        </div>
      </div>
    );
  }

  const lang = boardLangs[currentBoard.uid] || 'cpp';
  const code = boardCodes[currentBoard.uid] || '';
  const execResult = boardResults[currentBoard.uid];
  const lineCount = Math.max(1, code.split(/\r?\n/).length);
  const diagramJson = serializeCircuitDiagramJson(placedParts, wires);

  const handleInsertLib = (line: string) => {
    if (code.includes(line)) {
      setShowLibs(false);
      return;
    }
    onChangeCode(currentBoard.uid, `${line}\n${code}`);
    setShowLibs(false);
  };

  return (
    <div className="uiv-hud-card space-y-2.5">
      {/* Board Selector Pills */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1 min-w-0">
          {boards.map((b) => {
            const sp = getMokxiPartById(b.partId);
            const isAct = b.uid === currentBoard.uid;
            const res = boardResults[b.uid];
            return (
              <button
                key={b.uid}
                type="button"
                onClick={() => onSelectBoard(b.uid)}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                  isAct
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-[#F8F6F1] dark:bg-[#1a1a20] text-[#1C1917] dark:text-[#F4F4F5] border-[#E6DFD3] dark:border-[#27272A]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    res?.ok === false ? 'bg-red-400' : 'bg-emerald-300'
                  }`}
                />
                <span className="truncate max-w-[140px]">{sp?.nameVi || b.partId}</span>
              </button>
            );
          })}
        </div>

        {/* Language Toggle */}
        <div className="inline-flex rounded-lg border border-[#E6DFD3] dark:border-[#27272A] overflow-hidden text-[10px] font-bold">
          <button
            type="button"
            onClick={() => onChangeLang(currentBoard.uid, 'cpp')}
            className={`px-2 py-1 cursor-pointer ${
              lang === 'cpp'
                ? 'bg-sky-600 text-white'
                : 'bg-white dark:bg-[#141418] text-[#57534E] dark:text-[#A1A1AA]'
            }`}
          >
            C++ (.ino)
          </button>
          <button
            type="button"
            onClick={() => onChangeLang(currentBoard.uid, 'python')}
            className={`px-2 py-1 cursor-pointer ${
              lang === 'python'
                ? 'bg-sky-600 text-white'
                : 'bg-white dark:bg-[#141418] text-[#57534E] dark:text-[#A1A1AA]'
            }`}
          >
            Python (.py)
          </button>
        </div>
      </div>

      {/* File Tabs + Library/Run Bar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#E6DFD3] dark:border-[#27272A] pb-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setFileTab('code')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-mono font-bold cursor-pointer ${
              fileTab === 'code'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-[#57534E] dark:text-[#A1A1AA] hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Code2 className="w-3 h-3" />
            {lang === 'python' ? 'main.py' : 'sketch.ino'}
          </button>
          <button
            type="button"
            onClick={() => setFileTab('diagram')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-mono font-bold cursor-pointer ${
              fileTab === 'diagram'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-[#57534E] dark:text-[#A1A1AA] hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FileJson className="w-3 h-3" />
            diagram.json
          </button>
        </div>

        {fileTab === 'code' && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowLibs((v) => !v)}
              className="px-2 py-1 rounded-md text-[10px] font-bold border border-[#E6DFD3] dark:border-[#334155] text-[#1C1917] dark:text-[#F4F4F5] hover:border-emerald-500 cursor-pointer"
            >
              <BookOpen className="w-3 h-3 inline mr-1" />
              + Thư viện
            </button>
            <button
              type="button"
              onClick={() => onRunBoardCode(currentBoard.uid)}
              className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
            >
              <Play className="w-3 h-3 inline mr-1" />
              Nạp & Chạy
            </button>
          </div>
        )}
      </div>

      {/* Library Drawer */}
      {showLibs && fileTab === 'code' && (
        <div className="p-2 rounded-lg bg-[#F8F6F1] dark:bg-[#16161b] border border-[#E6DFD3] dark:border-[#27272A] space-y-1 max-h-36 overflow-y-auto">
          <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
            Chọn thư viện để chèn vào đầu file:
          </div>
          {BOARD_LIBRARIES.map((lib) => (
            <button
              key={lib.id}
              type="button"
              onClick={() => handleInsertLib(lang === 'python' ? lib.pyImport : lib.cppInclude)}
              className="w-full text-left flex items-center justify-between px-2 py-1 rounded hover:bg-emerald-500/10 text-[11px] cursor-pointer"
            >
              <span className="font-mono font-bold text-[#1C1917] dark:text-[#F4F4F5]">{lib.name}</span>
              <span className="text-[10px] text-[#57534E] dark:text-[#A1A1AA] truncate ml-2">
                {lib.descVi}
              </span>
            </button>
          ))}
        </div>
      )}

      {fileTab === 'code' ? (
        <>
          {/* Quick Templates */}
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10px] font-bold text-[#57534E] dark:text-[#A1A1AA] inline-flex items-center gap-0.5 mr-1">
              <Sparkles className="w-3 h-3 text-amber-500" /> Mẫu:
            </span>
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() =>
                  onChangeCode(currentBoard.uid, getBoardCodeTemplate(tpl.id, currentSpec, lang))
                }
                className="px-1.5 py-0.5 rounded bg-[#F3EFE6] dark:bg-[#202024] text-[10px] font-semibold text-[#57534E] dark:text-[#A1A1AA] hover:text-emerald-700 hover:bg-emerald-500/15 cursor-pointer"
              >
                {tpl.label}
              </button>
            ))}
          </div>

          <label className="flex items-center justify-between gap-2 text-xs font-semibold text-[#57534E] dark:text-[#A1A1AA]">
            Cỡ chữ trình viết code
            <select aria-label="Cỡ chữ code bo mạch" value={editorFontSize} onChange={(event) => setEditorFontSize(Number(event.target.value))} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5">
              {[14, 16, 18, 20].map((size) => <option key={size} value={size}>{size} px</option>)}
            </select>
          </label>
          {/* Both columns use the same font metrics and synchronized scrolling. */}
          <div className="relative flex rounded-xl overflow-hidden border border-slate-700 bg-[#0d1117] text-slate-100 font-mono" style={{ height: 'clamp(440px, 60dvh, 720px)', fontSize: editorFontSize, lineHeight: 1.65 }}>
            <div
              ref={lineNumbersRef}
              aria-hidden="true"
              className="h-full overflow-hidden shrink-0 py-3 px-3 bg-[#161b22] text-slate-500 select-none text-right border-r border-slate-800 min-w-12 tabular-nums"
            >
              {Array.from({ length: lineCount }, (_, idx) => (
                <div key={idx}>{idx + 1}</div>
              ))}
            </div>
            <textarea
              value={code}
              onScroll={(event) => { if (lineNumbersRef.current) lineNumbersRef.current.scrollTop = event.currentTarget.scrollTop; }}
              onChange={(e) => onChangeCode(currentBoard.uid, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Tab') {
                  e.preventDefault();
                  const el = e.currentTarget;
                  const s = el.selectionStart;
                  const end = el.selectionEnd;
                  const next = `${code.slice(0, s)}  ${code.slice(end)}`;
                  onChangeCode(currentBoard.uid, next);
                  requestAnimationFrame(() => {
                    el.selectionStart = el.selectionEnd = s + 2;
                  });
                }
              }}
              spellCheck={false}
              rows={24}
              wrap="off"
              aria-label={`Trình viết code cho ${currentSpec.nameVi}`}
              className="w-full min-w-0 h-full p-3 bg-transparent text-slate-100 resize-none focus:outline-none overflow-auto whitespace-pre"
            />
          </div>

          {/* Diagnostics / Compile Status */}
          <div className="flex items-center justify-between text-[10px]">
            <span
              className={`font-bold ${
                execResult?.ok === false
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {execResult?.ok === false
                ? execResult.diagnostics[0] || 'Lỗi cú pháp'
                : execResult?.summaryVi || 'Sẵn sàng'}
            </span>
            <span className="font-mono text-[#57534E] dark:text-[#A1A1AA]">{lineCount} dòng</span>
          </div>
        </>
      ) : (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-[#57534E] dark:text-[#A1A1AA]">
              Cấu hình mạch đồng bộ trực tiếp (2D & 3D)
            </span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(diagramJson);
                setCopiedJson(true);
                window.setTimeout(() => setCopiedJson(false), 1500);
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {copiedJson ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
              {copiedJson ? 'Đã chép' : 'Chép JSON'}
            </button>
          </div>
          <pre className="p-2.5 rounded-xl bg-[#0d1117] text-sky-300 font-mono text-[10px] leading-relaxed max-h-[280px] overflow-auto border border-slate-700">
            {diagramJson}
          </pre>
        </div>
      )}
    </div>
  );
};
