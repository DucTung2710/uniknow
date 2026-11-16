import React, { useRef, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  PenTool,
  Eraser,
  RotateCcw,
  Trash2,
  X,
  Minimize2,
  Maximize2,
  Grid,
} from 'lucide-react';
import { playMechanicalClick } from '../../utils/soundEffects';

export interface InteractiveScratchpadProps {
  isOpen: boolean;
  onClose: () => void;
}

type PenColor = '#0284C7' | '#1C1917' | '#DC2626' | '#059669' | '#7C3AED';
type PaperGrid = 'GRID_CARO' | 'DOTS' | 'BLANK';

const INK_OPTIONS: { color: PenColor; label: string }[] = [
  { color: '#0284C7', label: 'Mực Xanh dương' },
  { color: '#1C1917', label: 'Mực Đen than chì' },
  { color: '#DC2626', label: 'Mực Đỏ nhấn mạnh' },
  { color: '#059669', label: 'Mực Xanh lá' },
  { color: '#7C3AED', label: 'Mực Tím nổi bật' },
];

export const InteractiveScratchpad: React.FC<InteractiveScratchpadProps> = ({
  isOpen,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState<'PEN' | 'ERASER'>('PEN');
  const [color, setColor] = useState<PenColor>('#0284C7');
  const [lineWidth, setLineWidth] = useState<number>(2.5);
  const [gridStyle, setGridStyle] = useState<PaperGrid>('GRID_CARO');
  const [history, setHistory] = useState<ImageData[]>([]);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [strokeCount, setStrokeCount] = useState<number>(0);

  const initCanvasBuffer = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    try {
      const emptyState = ctx.getImageData(0, 0, canvas.width, canvas.height);
      setHistory([emptyState]);
    } catch {
      setHistory([]);
    }
  }, []);

  useEffect(() => {
    if (!isOpen || isMinimized) return;
    const raf = requestAnimationFrame(() => initCanvasBuffer());
    return () => cancelAnimationFrame(raf);
  }, [isOpen, isMinimized, initCanvasBuffer]);

  const saveHistoryStep = () => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0 || canvas.height === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    try {
      const currentData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      setHistory((prev) => [...prev.slice(-15), currentData]);
    } catch {
      // Ignore if canvas size is zero
    }
  };

  const handleUndo = () => {
    playMechanicalClick();
    if (history.length <= 1) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const nextHistory = [...history];
    nextHistory.pop();
    const prevState = nextHistory[nextHistory.length - 1];
    if (prevState) {
      ctx.putImageData(prevState, 0, 0);
    }
    setHistory(nextHistory);
    setStrokeCount((c) => Math.max(0, c - 1));
  };

  const handleClear = () => {
    playMechanicalClick();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    setStrokeCount(0);
    saveHistoryStep();
  };

  const getCoordinates = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if ('touches' in e) {
      const touch = e.touches[0] || e.changedTouches[0];
      if (!touch) return null;
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      };
    }
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const startDraw = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const coords = getCoordinates(e);
    const canvas = canvasRef.current;
    if (!coords || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Auto-adapt dark charcoal ink in Dark Mode so strokes stay crisp
    const isDark =
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark');
    const effectiveInk = isDark && color === '#1C1917' ? '#F4F4F5' : color;

    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);

    if (tool === 'ERASER') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = Math.max(14, lineWidth * 6);
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = effectiveInk;
      ctx.lineWidth = lineWidth;
    }

    setIsDrawing(true);
  };

  const drawMove = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    if (!isDrawing) return;
    const coords = getCoordinates(e);
    const canvas = canvasRef.current;
    if (!coords || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx) {
      ctx.closePath();
      ctx.globalCompositeOperation = 'source-over';
    }
    setIsDrawing(false);
    setStrokeCount((c) => c + 1);
    saveHistoryStep();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        data-testid="interactive-scratchpad"
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        className={`fixed z-50 transition-all ${
          isMinimized
            ? 'bottom-5 right-5 w-72 rounded-2xl bg-[#FFFDF9] dark:bg-[#18181B] border border-[#E6E0D4] dark:border-[#27272A] shadow-xl overflow-hidden'
            : 'bottom-4 right-4 md:bottom-6 md:right-6 w-[94vw] md:w-[600px] h-[470px] rounded-3xl bg-[#FFFDF9] dark:bg-[#18181B] border-2 border-[#292524] dark:border-[#3F3F46] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.32)] flex flex-col overflow-hidden'
        }`}
      >
        {/* Title Bar */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#FAF7F2] dark:bg-[#202024] border-b border-[#E6E0D4] dark:border-[#27272A] select-none">
          <div className="flex items-center gap-2">
            <span className="text-base">📝</span>
            <div>
              <div className="font-display font-extrabold text-xs text-[#1C1917] dark:text-[#F4F4F5]">
                Bảng Nháp Điện Tử (Scratchpad)
              </div>
              {!isMinimized && (
                <div className="text-[10px] font-mono text-[#78716C] dark:text-[#A1A1AA]">
                  Vẽ đồ thị, hình học & biến đổi công thức ({strokeCount} nét · Undo {Math.max(0, history.length - 1)}/15)
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                playMechanicalClick();
                setIsMinimized((m) => !m);
              }}
              aria-label={isMinimized ? 'Phóng to bảng nháp' : 'Thu nhỏ bảng nháp'}
              className="p-1.5 rounded-lg text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] hover:bg-[#EBE5D8] dark:hover:bg-[#27272A] cursor-pointer"
            >
              {isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                playMechanicalClick();
                onClose();
              }}
              aria-label="Đóng bảng nháp"
              className="p-1.5 rounded-lg text-[#78716C] dark:text-[#A1A1AA] hover:text-[#DC2626] hover:bg-[#FEE2E2] dark:hover:bg-[#3F1D24] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!isMinimized && (
          <>
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[#FFFDF9] dark:bg-[#18181B] border-b border-[#E6E0D4] dark:border-[#27272A] text-xs">
              <div className="flex items-center gap-1 bg-[#F5F1E8] dark:bg-[#27272A] p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setTool('PEN');
                  }}
                  className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-bold transition-all cursor-pointer ${
                    tool === 'PEN'
                      ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#0284C7] dark:text-[#38BDF8] shadow-xs'
                      : 'text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>Bút vẽ</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setTool('ERASER');
                  }}
                  className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-bold transition-all cursor-pointer ${
                    tool === 'ERASER'
                      ? 'bg-[#FFFDF9] dark:bg-[#18181B] text-[#DC2626] dark:text-[#FB7185] shadow-xs'
                      : 'text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5]'
                  }`}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Tẩy nét</span>
                </button>
              </div>

              {/* 5 Ink Colors */}
              {tool === 'PEN' && (
                <div className="flex items-center gap-1.5">
                  {INK_OPTIONS.map((item) => (
                    <button
                      key={item.color}
                      type="button"
                      aria-label={item.label}
                      title={item.label}
                      onClick={() => {
                        playMechanicalClick();
                        setColor(item.color);
                      }}
                      className={`w-5 h-5 rounded-full transition-transform cursor-pointer border border-white/70 dark:border-zinc-700 ${
                        color === item.color
                          ? 'scale-125 ring-2 ring-offset-2 ring-[#0284C7] dark:ring-offset-[#18181B]'
                          : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: item.color }}
                    />
                  ))}
                </div>
              )}

              {/* Grid Style, Line Width, Undo & Clear */}
              <div className="flex items-center gap-1 text-[11px] font-mono text-[#78716C] dark:text-[#A1A1AA]">
                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setGridStyle((g) =>
                      g === 'GRID_CARO' ? 'DOTS' : g === 'DOTS' ? 'BLANK' : 'GRID_CARO'
                    );
                  }}
                  className="px-2 py-1 rounded-lg bg-[#F5F1E8] dark:bg-[#27272A] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] flex items-center gap-1 cursor-pointer font-bold"
                >
                  <Grid className="w-3.5 h-3.5" />
                  <span>
                    {gridStyle === 'GRID_CARO'
                      ? 'Ô ly caro'
                      : gridStyle === 'DOTS'
                      ? 'Chấm dot'
                      : 'Giấy trắng'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playMechanicalClick();
                    setLineWidth((w) => (w === 2.5 ? 4.5 : 2.5));
                  }}
                  className="px-2 py-1 rounded-lg bg-[#F5F1E8] dark:bg-[#27272A] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] cursor-pointer font-bold"
                >
                  {lineWidth === 2.5 ? 'Mảnh' : 'Đậm'}
                </button>

                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={history.length <= 1}
                  title="Hoàn tác (Undo)"
                  aria-label="Hoàn tác nét vẽ"
                  className="p-1.5 rounded-lg hover:bg-[#F5F1E8] dark:hover:bg-[#27272A] text-[#78716C] dark:text-[#A1A1AA] hover:text-[#1C1917] dark:hover:text-[#F4F4F5] disabled:opacity-40 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleClear}
                  title="Xóa trắng bảng nháp"
                  aria-label="Xóa trắng bảng nháp"
                  className="p-1.5 rounded-lg hover:bg-[#FEE2E2] dark:hover:bg-[#3F1D24] text-[#DC2626] dark:text-[#FB7185] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Canvas Drawing Area */}
            <div
              className={`flex-1 relative cursor-crosshair overflow-hidden ${
                gridStyle === 'GRID_CARO'
                  ? 'bg-[#FFFDF9] dark:bg-[#121214] bg-[linear-gradient(to_right,#E6E0D4_1px,transparent_1px),linear-gradient(to_bottom,#E6E0D4_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,#27272A_1px,transparent_1px),linear-gradient(to_bottom,#27272A_1px,transparent_1px)] bg-[size:24px_24px]'
                  : gridStyle === 'DOTS'
                  ? 'bg-[#FFFDF9] dark:bg-[#121214] bg-[radial-gradient(#D5CBB8_1.2px,transparent_1.2px)] dark:bg-[radial-gradient(#3F3F46_1.2px,transparent_1.2px)] bg-[size:18px_18px]'
                  : 'bg-[#FFFDF9] dark:bg-[#121214]'
              }`}
            >
              <canvas
                ref={canvasRef}
                aria-label="Bảng vẽ nháp điện tử"
                onMouseDown={startDraw}
                onMouseMove={drawMove}
                onMouseUp={endDraw}
                onMouseLeave={endDraw}
                onTouchStart={startDraw}
                onTouchMove={drawMove}
                onTouchEnd={endDraw}
                className="w-full h-full touch-none block"
              />
            </div>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
};
