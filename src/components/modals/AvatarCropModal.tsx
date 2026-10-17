import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  Move,
  Check,
  X,
  Maximize2,
  Sparkles,
  Camera,
  Eye,
  Sliders,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface AvatarCropModalProps {
  isOpen: boolean;
  imageSrc: string;
  onClose: () => void;
  onApply: (croppedDataUrl: string) => void;
  userName?: string;
}

export const AvatarCropModal: React.FC<AvatarCropModalProps> = ({
  isOpen,
  imageSrc,
  onClose,
  onApply,
  userName = 'User',
}) => {
  const [zoom, setZoom] = useState<number>(1.2); // Start with a slight zoom to avoid any margin
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [rotation, setRotation] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);
  const [maskType, setMaskType] = useState<'circle' | 'square'>('circle');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageObjRef = useRef<HTMLImageElement | null>(null);

  const CROP_SIZE = 280; // interactive viewport size in px
  const OUTPUT_SIZE = 320; // final exported image dimension in px (crisp retina avatar, compact size)

  // Load image when imageSrc changes or modal opens
  useEffect(() => {
    if (!isOpen || !imageSrc) return;

    setImageLoaded(false);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageObjRef.current = img;
      setImageLoaded(true);
      // Reset controls
      setZoom(1.2);
      setPan({ x: 0, y: 0 });
      setRotation(0);
    };
    img.onerror = () => {
      console.error('Failed to load image for cropping');
    };
    img.src = imageSrc;
  }, [isOpen, imageSrc]);

  // Redraw interactive canvas
  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imageObjRef.current;
    if (!canvas || !img || !imageLoaded) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = CROP_SIZE;
    const height = CROP_SIZE;

    // High DPI scaling for crisp display
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    // Background checkerboard for transparency awareness
    ctx.fillStyle = '#f1f4f9';
    ctx.fillRect(0, 0, width, height);

    // Calculate base fit (cover)
    const isRotated90or270 = rotation % 180 !== 0;
    const imgW = isRotated90or270 ? img.naturalHeight : img.naturalWidth;
    const imgH = isRotated90or270 ? img.naturalWidth : img.naturalHeight;

    const baseScale = Math.max(width / imgW, height / imgH);
    const finalScale = baseScale * zoom;

    // Draw the image transformed
    ctx.save();
    ctx.translate(width / 2 + pan.x, height / 2 + pan.y);
    ctx.rotate((rotation * Math.PI) / 180);

    const drawW = img.naturalWidth * finalScale;
    const drawH = img.naturalHeight * finalScale;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Draw dark overlay mask outside the crop zone
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.rect(0, 0, width, height);

    if (maskType === 'circle') {
      ctx.arc(width / 2, height / 2, width / 2 - 4, 0, Math.PI * 2, true);
    } else {
      // Rounded square cutout
      const r = 24;
      const x = 4;
      const y = 4;
      const w = width - 8;
      const h = height - 8;
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
    }
    ctx.fill('evenodd');

    // Subtle guide ring
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (maskType === 'circle') {
      ctx.arc(width / 2, height / 2, width / 2 - 4, 0, Math.PI * 2);
    } else {
      const r = 24;
      const x = 4;
      const y = 4;
      const w = width - 8;
      const h = height - 8;
      ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.strokeRect(x, y, w, h);
    }
    ctx.stroke();

    // Center crosshair / face guide rule-of-thirds (subtle)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);

    // Face oval guidance circle in upper-middle
    ctx.beginPath();
    ctx.ellipse(width / 2, height / 2 - 12, 54, 70, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }, [zoom, pan, rotation, imageLoaded, maskType]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  // Drag handling (Mouse)
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Drag handling (Touch for mobile / touchscreen)
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({
        x: e.touches[0].clientX - pan.x,
        y: e.touches[0].clientY - pan.y,
      });
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDragging || e.touches.length !== 1) return;
    setPan({
      x: e.touches[0].clientX - dragStart.x,
      y: e.touches[0].clientY - dragStart.y,
    });
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  // Mouse wheel zoom
  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY * -0.0015;
    setZoom((prev) => Math.min(Math.max(1.0, prev + delta), 3.5));
  };

  // Reset to auto-centered default
  const handleReset = () => {
    setZoom(1.2);
    setPan({ x: 0, y: 0 });
    setRotation(0);
  };

  // Rotate 90 deg clockwise
  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  // Export cropped high-res image
  const handleApply = () => {
    const img = imageObjRef.current;
    if (!img) return;

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = OUTPUT_SIZE;
    exportCanvas.height = OUTPUT_SIZE;
    const ctx = exportCanvas.getContext('2d');

    if (!ctx) return;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Fill white background so JPEG export has no transparent/black artifact scanlines
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

    // Scale ratio between interactive canvas and export output
    const scaleFactor = OUTPUT_SIZE / CROP_SIZE;

    const isRotated90or270 = rotation % 180 !== 0;
    const imgW = isRotated90or270 ? img.naturalHeight : img.naturalWidth;
    const imgH = isRotated90or270 ? img.naturalWidth : img.naturalHeight;

    const baseScale = Math.max(CROP_SIZE / imgW, CROP_SIZE / imgH);
    const finalScale = baseScale * zoom * scaleFactor;

    ctx.translate(OUTPUT_SIZE / 2 + pan.x * scaleFactor, OUTPUT_SIZE / 2 + pan.y * scaleFactor);
    ctx.rotate((rotation * Math.PI) / 180);

    const drawW = img.naturalWidth * finalScale;
    const drawH = img.naturalHeight * finalScale;

    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);

    const croppedUrl = exportCanvas.toDataURL('image/jpeg', 0.85);
    onApply(croppedUrl);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white dark:bg-[#16171B] rounded-2xl border border-slate-200 dark:border-[#282A33] shadow-2xl overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-[#282A33]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0A4D80]/10 dark:bg-[#0A4D80]/30 text-[#0A4D80] dark:text-sky-400 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                Arrange Profile Picture
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Drag to reposition and zoom to center your face
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Workspace */}
        <div className="p-5 flex flex-col items-center">
          {/* Canvas Viewport */}
          <div className="relative w-[280px] h-[280px] rounded-2xl overflow-hidden shadow-inner border border-slate-200 dark:border-zinc-800 bg-slate-900 flex items-center justify-center select-none group">
            {!imageLoaded ? (
              <div className="flex flex-col items-center gap-2 text-slate-400 text-xs">
                <div className="w-6 h-6 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
                <span>Loading photo...</span>
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                style={{ width: `${CROP_SIZE}px`, height: `${CROP_SIZE}px` }}
                className={cn(
                  'w-full h-full cursor-grab',
                  isDragging && 'cursor-grabbing'
                )}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onWheel={handleWheel}
              />
            )}

            {/* Helper Hint Pill on Canvas */}
            <div className="absolute top-2.5 left-1/2 -translate-x-1/2 pointer-events-none px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-[10px] font-medium text-white/90 flex items-center gap-1.5 shadow-xs">
              <Move className="w-3 h-3" />
              <span>Drag to move • Scroll to zoom</span>
            </div>
          </div>

          {/* Controls Bar */}
          <div className="w-full mt-4 space-y-3">
            {/* Zoom Slider */}
            <div className="flex items-center gap-3 px-1">
              <button
                type="button"
                onClick={() => setZoom((prev) => Math.max(1.0, +(prev - 0.15).toFixed(2)))}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 transition-colors cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <div className="flex-1 flex items-center gap-2">
                <input
                  type="range"
                  min="1.0"
                  max="3.5"
                  step="0.05"
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-200 dark:bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-[#0A4D80]"
                />
                <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-zinc-400 w-10 text-right">
                  {Math.round(zoom * 100)}%
                </span>
              </div>

              <button
                type="button"
                onClick={() => setZoom((prev) => Math.min(3.5, +(prev + 0.15).toFixed(2)))}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 transition-colors cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleRotate}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-xs font-semibold text-slate-700 dark:text-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Rotate 90 degrees"
                >
                  <RotateCw className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
                  <span>Rotate</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-xs font-semibold text-slate-700 dark:text-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Reset Position"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Mask Type Selector */}
              <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-zinc-800 text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                <button
                  type="button"
                  onClick={() => setMaskType('circle')}
                  className={cn(
                    'px-2 py-1 rounded-md transition-all cursor-pointer',
                    maskType === 'circle'
                      ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'hover:text-slate-900'
                  )}
                >
                  Circle
                </button>
                <button
                  type="button"
                  onClick={() => setMaskType('square')}
                  className={cn(
                    'px-2 py-1 rounded-md transition-all cursor-pointer',
                    maskType === 'square'
                      ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'hover:text-slate-900'
                  )}
                >
                  Square
                </button>
              </div>
            </div>

            {/* Live Header Preview Pill */}
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200/80 dark:border-zinc-800/80 flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#0A4D80]" />
                Live Header Pill Preview:
              </span>

              {/* Exact Header Pill Simulation */}
              <div className="flex items-center bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-700 rounded-full pl-1 pr-2.5 py-1 gap-2 shadow-2xs">
                <div className="w-7 h-7 rounded-full overflow-hidden ring-2 ring-slate-200 dark:ring-zinc-700 bg-slate-100 shrink-0">
                  {canvasRef.current ? (
                    <img
                      src={canvasRef.current.toDataURL()}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-200" />
                  )}
                </div>
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[80px]">
                  {userName.split(' ')[0]}
                </span>
                <span className="text-slate-400 text-[10px]">▼</span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 bg-slate-50 dark:bg-[#121316] border-t border-slate-100 dark:border-[#282A33]">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-xs font-semibold text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={!imageLoaded}
            className="h-9 px-5 rounded-lg bg-[#0A4D80] hover:bg-[#083D66] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Apply & Set Picture</span>
          </button>
        </div>
      </div>
    </div>
  );
};
