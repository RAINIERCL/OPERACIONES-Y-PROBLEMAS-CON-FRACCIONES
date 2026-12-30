import React, { useEffect, useRef, useCallback, useState } from 'react';
import { Pencil, Eraser, Trash2, X, Hand } from 'lucide-react';

export type DrawingTool = 'red' | 'blue' | 'green' | 'eraser' | null;

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  color: string;
  width: number;
  isEraser: boolean;
  points: Point[];
}

export const MARKER_CONFIG: Record<'red' | 'blue' | 'green', { label: string; hint: string; color: string; bg: string; ring: string; tip: string }> = {
  red: {
    label: 'Rojo',
    hint: 'Plumón rojo: raya sobre las fracciones',
    color: '#ef4444',
    bg: 'bg-red-500',
    ring: 'ring-red-400 border-red-300 shadow-[0_0_14px_rgba(239,68,68,0.55)]',
    tip: 'text-red-400',
  },
  blue: {
    label: 'Azul',
    hint: 'Plumón azul: raya sobre las fracciones',
    color: '#3b82f6',
    bg: 'bg-blue-500',
    ring: 'ring-blue-400 border-blue-300 shadow-[0_0_14px_rgba(59,130,246,0.55)]',
    tip: 'text-blue-400',
  },
  green: {
    label: 'Verde',
    hint: 'Plumón verde: raya sobre las fracciones',
    color: '#22c55e',
    bg: 'bg-green-500',
    ring: 'ring-green-400 border-green-300 shadow-[0_0_14px_rgba(34,197,94,0.55)]',
    tip: 'text-green-400',
  },
};

const MARKER_WIDTH = 5;
const ERASER_WIDTH = 30;

function drawStrokeOnContext(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  if (stroke.points.length === 0) return;

  ctx.save();
  ctx.globalCompositeOperation = stroke.isEraser ? 'destination-out' : 'source-over';
  ctx.strokeStyle = stroke.isEraser ? 'rgba(0,0,0,1)' : stroke.color;
  ctx.fillStyle = stroke.isEraser ? 'rgba(0,0,0,1)' : stroke.color;
  ctx.lineWidth = stroke.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.points.length === 1) {
    ctx.beginPath();
    ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.width / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length - 1; i++) {
      const midX = (stroke.points[i].x + stroke.points[i + 1].x) / 2;
      const midY = (stroke.points[i].y + stroke.points[i + 1].y) / 2;
      ctx.quadraticCurveTo(stroke.points[i].x, stroke.points[i].y, midX, midY);
    }
    const last = stroke.points[stroke.points.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }
  ctx.restore();
}

interface DrawingCanvasProps {
  activeTool: DrawingTool;
  clearSignal: number;
  onHasStrokesChange: (hasStrokes: boolean) => void;
}

export const DrawingCanvas: React.FC<DrawingCanvasProps> = ({
  activeTool,
  clearSignal,
  onHasStrokesChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const isDrawingRef = useRef(false);

  const redrawAll = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    for (const stroke of strokesRef.current) {
      drawStrokeOnContext(ctx, stroke);
    }
    ctx.restore();
  }, []);

  const syncSize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const rect = parent.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const targetWidth = Math.max(1, Math.round(rect.width * dpr));
    const targetHeight = Math.max(1, Math.round(rect.height * dpr));

    if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      redrawAll();
    }
  }, [redrawAll]);

  useEffect(() => {
    syncSize();
    const parent = canvasRef.current?.parentElement;
    if (!parent || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', syncSize);
      return () => window.removeEventListener('resize', syncSize);
    }

    const observer = new ResizeObserver(() => {
      syncSize();
    });
    observer.observe(parent);
    return () => observer.disconnect();
  }, [syncSize]);

  useEffect(() => {
    if (clearSignal === 0) return;
    strokesRef.current = [];
    activeStrokeRef.current = null;
    isDrawingRef.current = false;
    redrawAll();
    onHasStrokesChange(false);
  }, [clearSignal, redrawAll, onHasStrokesChange]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeTool) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    const point = getPoint(e);
    const isEraser = activeTool === 'eraser';
    const stroke: Stroke = {
      color: isEraser ? '#000000' : MARKER_CONFIG[activeTool].color,
      width: isEraser ? ERASER_WIDTH : MARKER_WIDTH,
      isEraser,
      points: [point],
    };

    const wasEmpty = strokesRef.current.length === 0;
    strokesRef.current.push(stroke);
    activeStrokeRef.current = stroke;
    isDrawingRef.current = true;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      const dpr = window.devicePixelRatio || 1;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawStrokeOnContext(ctx, stroke);
      ctx.restore();
    }

    if (wasEmpty) {
      onHasStrokesChange(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    const point = getPoint(e);
    const stroke = activeStrokeRef.current;
    const prevPoints = stroke.points;
    const lastPoint = prevPoints[prevPoints.length - 1];
    if (lastPoint && Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y) < 1.5) {
      return;
    }

    prevPoints.push(point);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      const dpr = window.devicePixelRatio || 1;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = stroke.isEraser ? 'destination-out' : 'source-over';
      ctx.strokeStyle = stroke.isEraser ? 'rgba(0,0,0,1)' : stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (prevPoints.length >= 3) {
        const p0 = prevPoints[prevPoints.length - 3];
        const p1 = prevPoints[prevPoints.length - 2];
        const p2 = prevPoints[prevPoints.length - 1];
        const startX = (p0.x + p1.x) / 2;
        const startY = (p0.y + p1.y) / 2;
        const endX = (p1.x + p2.x) / 2;
        const endY = (p1.y + p2.y) / 2;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(p1.x, p1.y, endX, endY);
        ctx.stroke();
      } else if (lastPoint) {
        ctx.beginPath();
        ctx.moveTo(lastPoint.x, lastPoint.y);
        ctx.lineTo(point.x, point.y);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  const endStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    activeStrokeRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    redrawAll();
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endStroke}
      onPointerCancel={endStroke}
      className={`absolute inset-0 w-full h-full ${
        activeTool
          ? 'z-[45] pointer-events-auto touch-none'
          : 'z-30 pointer-events-none'
      } ${activeTool === 'eraser' ? 'cursor-cell' : activeTool ? 'cursor-crosshair' : ''}`}
      aria-label="Área de dibujo sobre las fracciones"
    />
  );
};

interface DrawingDockProps {
  activeTool: DrawingTool;
  hasStrokes: boolean;
  onSelectTool: (tool: DrawingTool) => void;
  onClearAll: () => void;
}

export const DrawingDock: React.FC<DrawingDockProps> = ({
  activeTool,
  hasStrokes,
  onSelectTool,
  onClearAll,
}) => {
  // Expanded by default on tablets/desktop/projector; collapsed on narrow phones
  const [isOpen, setIsOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const markers: Array<'red' | 'blue' | 'green'> = ['red', 'blue', 'green'];

  return (
    <>
      {/* Subtle Active Drawing Mode Banner with One-Tap "Mover" */}
      {activeTool && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[48] flex items-center gap-2 bg-slate-900/90 backdrop-blur border border-gray-600/80 rounded-full pl-3 pr-1.5 py-1 shadow-xl">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              activeTool === 'eraser' ? 'bg-pink-400' : MARKER_CONFIG[activeTool].bg
            }`}
          />
          <span className="text-[11px] sm:text-xs font-semibold text-gray-200 whitespace-nowrap">
            {activeTool === 'eraser'
              ? 'Goma activa'
              : `Plumón ${MARKER_CONFIG[activeTool].label.toLowerCase()} activo`}
          </span>
          <button
            type="button"
            onClick={() => onSelectTool(null)}
            className="flex items-center gap-1 bg-primary hover:bg-indigo-500 text-white text-[11px] font-bold px-2.5 py-1 rounded-full transition-colors active:scale-95"
            title="Volver a mover fracciones"
          >
            <Hand size={12} /> Mover
          </button>
        </div>
      )}

      {/* Floating Left-Edge Vertical Dock */}
      <div className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 z-[48] flex flex-col items-center">
        {!isOpen ? (
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            title="Abrir plumones y goma"
            aria-label="Abrir plumones"
            className={`group relative flex flex-col items-center justify-center gap-1 w-11 py-2.5 rounded-2xl bg-slate-900/90 backdrop-blur border shadow-xl transition-all active:scale-95 ${
              activeTool
                ? activeTool === 'eraser'
                  ? 'border-pink-400 ring-2 ring-pink-400/50 text-pink-300'
                  : `${MARKER_CONFIG[activeTool].ring} ring-2 text-white`
                : 'border-gray-700 text-gray-200 hover:border-primary/70 hover:bg-surface'
            }`}
          >
            <Pencil size={18} />
            <div className="flex gap-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
            </div>
            <span className="pointer-events-none hidden sm:block opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-2.5 whitespace-nowrap bg-slate-900 border border-gray-700 text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg shadow-xl">
              Abrir plumones
            </span>
          </button>
        ) : (
          <div className="flex flex-col items-center gap-2 bg-slate-900/92 backdrop-blur-md border border-gray-700/80 rounded-3xl p-1.5 sm:p-2 shadow-2xl">
            {/* Three Markers: Red, Blue, Green */}
            {markers.map((key) => {
              const cfg = MARKER_CONFIG[key];
              const isActive = activeTool === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectTool(isActive ? null : key)}
                  title={cfg.hint}
                  aria-label={`Plumón ${cfg.label}`}
                  aria-pressed={isActive}
                  className={`group relative w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center border transition-all active:scale-90 ${
                    isActive
                      ? `bg-surface scale-110 ring-2 ${cfg.ring}`
                      : 'bg-surface/60 border-gray-700 hover:bg-gray-800'
                  }`}
                >
                  <span
                    className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full ${cfg.bg} border-2 border-white/80 shadow-inner`}
                  />
                  {/* Instant hover tooltip (desktop/projector) */}
                  <span className="pointer-events-none hidden sm:block opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-3 whitespace-nowrap bg-slate-900 border border-gray-700 text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg shadow-xl">
                    Plumón {cfg.label}
                    {isActive ? ' (toca para mover)' : ''}
                  </span>
                </button>
              );
            })}

            <div className="w-6 h-px bg-gray-700/80 my-0.5" />

            {/* Eraser */}
            <button
              type="button"
              onClick={() => onSelectTool(activeTool === 'eraser' ? null : 'eraser')}
              title="Goma para borrar trazos"
              aria-label="Goma"
              aria-pressed={activeTool === 'eraser'}
              className={`group relative w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center border transition-all active:scale-90 ${
                activeTool === 'eraser'
                  ? 'bg-pink-500/25 border-pink-400 text-white scale-110 ring-2 ring-pink-400 shadow-[0_0_14px_rgba(244,114,182,0.45)]'
                  : 'bg-surface/60 border-gray-700 text-pink-300 hover:bg-gray-800 hover:text-white'
              }`}
            >
              <Eraser size={18} />
              <span className="pointer-events-none hidden sm:block opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-3 whitespace-nowrap bg-slate-900 border border-gray-700 text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg shadow-xl">
                Goma (borrar trazos)
              </span>
            </button>

            {/* Clear All (Trash Can) */}
            <button
              type="button"
              onClick={onClearAll}
              disabled={!hasStrokes}
              title="Borrar todos los trazos de un golpe"
              aria-label="Borrar todo"
              className="group relative w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center border border-red-500/40 bg-red-500/15 text-red-300 hover:bg-red-500/30 hover:text-white transition-all active:scale-90 disabled:opacity-30 disabled:pointer-events-none"
            >
              <Trash2 size={17} />
              <span className="pointer-events-none hidden sm:block opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-3 whitespace-nowrap bg-slate-900 border border-gray-700 text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg shadow-xl">
                Borrar todo
              </span>
            </button>

            {/* Collapse Dock */}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              title="Ocultar barra de plumones"
              aria-label="Ocultar plumones"
              className="group relative mt-0.5 w-7 h-7 rounded-full flex items-center justify-center text-gray-500 hover:text-white hover:bg-gray-800 transition-colors"
            >
              <X size={14} />
              <span className="pointer-events-none hidden sm:block opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-3 whitespace-nowrap bg-slate-900 border border-gray-700 text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg shadow-xl">
                Ocultar plumones
              </span>
            </button>
          </div>
        )}
      </div>
    </>
  );
};
