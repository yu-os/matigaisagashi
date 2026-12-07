import { useCallback, useEffect, useRef, useState } from 'react';
import { DiffSpot } from '../types';

export interface MissFeedback {
  id: number;
  x: number;
  y: number;
  panel: 'left' | 'right';
}

interface ZoomablePicturePairProps {
  cleanUrl: string;
  diffUrl: string;
  spots: DiffSpot[];
  foundIds: Set<string>;
  hintSpotId: string | null;
  missFeedback: MissFeedback | null;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  pan: { x: number; y: number };
  onPanChange: (nextPan: { x: number; y: number }) => void;
  onTapPoint: (
    nx: number,
    ny: number,
    panel: 'left' | 'right',
    naturalSize: { w: number; h: number }
  ) => void;
}

interface PanelSize {
  width: number;
  height: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function ZoomablePicturePair({
  cleanUrl,
  diffUrl,
  spots,
  foundIds,
  hintSpotId,
  missFeedback,
  zoom,
  onZoomChange,
  pan,
  onPanChange,
  onTapPoint,
}: ZoomablePicturePairProps) {
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 4, h: 3 });
  const [panelSize, setPanelSize] = useState<PanelSize>({ width: 400, height: 300 });

  const leftPanelRef = useRef<HTMLDivElement | null>(null);
  const leftImgRef = useRef<HTMLImageElement | null>(null);
  const rightImgRef = useRef<HTMLImageElement | null>(null);

  // Pointer tracking for tap vs pan vs 2-finger pinch
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    panel: 'left' | 'right';
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    movedDist: number;
    isPinch: boolean;
    pinchStartDist: number;
    pinchStartZoom: number;
  } | null>(null);

  // Measure panel container to keep image + SVG overlay pixel-exact
  useEffect(() => {
    const el = leftPanelRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setPanelSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clampPan = useCallback(
    (nextX: number, nextY: number, currentZoom: number) => {
      if (currentZoom <= 1) return { x: 0, y: 0 };
      const maxX = ((currentZoom - 1) * panelSize.width) / 2 + 24;
      const maxY = ((currentZoom - 1) * panelSize.height) / 2 + 24;
      return {
        x: clamp(nextX, -maxX, maxX),
        y: clamp(nextY, -maxY, maxY),
      };
    },
    [panelSize.height, panelSize.width]
  );

  // Re-clamp pan whenever zoom shrinks
  useEffect(() => {
    const clamped = clampPan(pan.x, pan.y, zoom);
    if (clamped.x !== pan.x || clamped.y !== pan.y) {
      onPanChange(clamped);
    }
  }, [zoom, pan.x, pan.y, clampPan, onPanChange]);

  const fitScale = Math.min(
    Math.max(1, panelSize.width - 12) / naturalSize.w,
    Math.max(1, panelSize.height - 12) / naturalSize.h
  );
  const boxW = Math.max(40, Math.floor(naturalSize.w * fitScale));
  const boxH = Math.max(40, Math.floor(naturalSize.h * fitScale));
  const minBoxDim = Math.min(boxW, boxH);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    const next = clamp(Number((zoom + delta).toFixed(2)), 1, 3);
    onZoomChange(next);
  };

  const handlePointerDown = (e: React.PointerEvent, panel: 'left' | 'right') => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 1) {
      gestureRef.current = {
        panel,
        startX: e.clientX,
        startY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        movedDist: 0,
        isPinch: false,
        pinchStartDist: 0,
        pinchStartZoom: zoom,
      };
    } else if (pts.length === 2) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      gestureRef.current = {
        panel,
        startX: (pts[0].x + pts[1].x) / 2,
        startY: (pts[0].y + pts[1].y) / 2,
        startPanX: pan.x,
        startPanY: pan.y,
        movedDist: 999,
        isPinch: true,
        pinchStartDist: Math.max(10, dist),
        pinchStartZoom: zoom,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gestureRef.current;
    if (!g) return;

    const pts = Array.from(pointersRef.current.values());
    if (g.isPinch && pts.length >= 2) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const nextZoom = clamp(
        Number(((g.pinchStartZoom * dist) / g.pinchStartDist).toFixed(2)),
        1,
        3
      );
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      onZoomChange(nextZoom);
      onPanChange(
        clampPan(g.startPanX + (midX - g.startX), g.startPanY + (midY - g.startY), nextZoom)
      );
      return;
    }

    if (pts.length === 1 && !g.isPinch) {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      g.movedDist = Math.max(g.movedDist, Math.hypot(dx, dy));
      if (zoom > 1 && g.movedDist > 4) {
        onPanChange(clampPan(g.startPanX + dx, g.startPanY + dy, zoom));
      }
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent, isCancel = false) => {
    const g = gestureRef.current;
    pointersRef.current.delete(e.pointerId);

    if (
      !isCancel &&
      g &&
      !g.isPinch &&
      g.movedDist < 10 &&
      pointersRef.current.size === 0
    ) {
      const imgEl = g.panel === 'left' ? leftImgRef.current : rightImgRef.current;
      if (imgEl) {
        const rect = imgEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const nx = (e.clientX - rect.left) / rect.width;
          const ny = (e.clientY - rect.top) / rect.height;
          if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) {
            onTapPoint(nx, ny, g.panel, naturalSize);
          }
        }
      }
    }

    if (pointersRef.current.size === 0) {
      gestureRef.current = null;
    }
  };

  const renderPanel = (
    panel: 'left' | 'right',
    imgSrc: string,
    landscapeLabel: string,
    portraitLabel: string,
    badgeColor: string
  ) => {
    const isMissHere = missFeedback?.panel === panel;
    return (
      <div
        ref={panel === 'left' ? leftPanelRef : undefined}
        className={`relative flex h-full w-full flex-1 items-center justify-center overflow-hidden rounded-3xl border-[3px] border-[#EADFD0] bg-white shadow-[0_6px_0_#EFE4D4] select-none ${
          isMissHere ? 'animate-wobble' : ''
        }`}
        style={{ touchAction: 'none' }}
        onWheel={handleWheel}
        onPointerDown={(e) => handlePointerDown(e, panel)}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => handlePointerUpOrCancel(e, false)}
        onPointerCancel={(e) => handlePointerUpOrCancel(e, true)}
      >
        {/* Subtle picture label badge */}
        <span
          className={`pointer-events-none absolute top-2.5 left-2.5 z-20 rounded-full px-3 py-1 text-xs font-extrabold shadow-xs ${badgeColor}`}
        >
          <span className="hidden landscape:inline md:inline">{landscapeLabel}</span>
          <span className="inline landscape:hidden md:hidden">{portraitLabel}</span>
        </span>

        {/* Synchronized transform wrapper */}
        <div
          className="relative flex items-center justify-center will-change-transform"
          style={{
            width: `${boxW}px`,
            height: `${boxH}px`,
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
        >
          <img
            ref={panel === 'left' ? leftImgRef : rightImgRef}
            src={imgSrc}
            alt={landscapeLabel}
            draggable={false}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth && img.naturalHeight) {
                setNaturalSize((prev) =>
                  prev.w === img.naturalWidth && prev.h === img.naturalHeight
                    ? prev
                    : { w: img.naturalWidth, h: img.naturalHeight }
                );
              }
            }}
            className="pointer-events-none block h-full w-full rounded-xl object-fill select-none"
          />

          {/* Found circles + Hint ring SVG overlay */}
          <svg
            viewBox={`0 0 ${boxW} ${boxH}`}
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
            aria-hidden="true"
          >
            {spots.map((spot) => {
              const cx = spot.x * boxW;
              const cy = spot.y * boxH;
              const r = Math.max(18, spot.radius * minBoxDim);
              const isFound = foundIds.has(spot.id);
              const isHint = hintSpotId === spot.id && !isFound;

              return (
                <g key={spot.id}>
                  {isFound && (
                    <>
                      {/* Soft outer halo */}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill="#FF6B57"
                        fillOpacity="0.14"
                      />
                      {/* Animated crayon-like ring */}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth={Math.max(7, r * 0.2)}
                        strokeLinecap="round"
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill="none"
                        stroke="#FF6B57"
                        strokeWidth={Math.max(4.5, r * 0.13)}
                        strokeLinecap="round"
                        className="animate-circle-draw"
                        style={{ transformOrigin: `${cx}px ${cy}px` }}
                      />
                    </>
                  )}

                  {isHint && (
                    <g>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r * 1.18}
                        fill="#FFC947"
                        fillOpacity="0.22"
                        stroke="#FFC947"
                        strokeWidth={5}
                        strokeDasharray="10 6"
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r * 1.35}
                        fill="none"
                        stroke="#FF6B57"
                        strokeWidth={3}
                        strokeDasharray="8 8"
                      />
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Animated CSS ring for hint spotlight (uses HTML div for smooth scale pulse) */}
          {hintSpotId &&
            spots
              .filter((s) => s.id === hintSpotId && !foundIds.has(s.id))
              .map((spot) => {
                const sizePx = Math.max(42, spot.radius * minBoxDim * 2.3);
                return (
                  <div
                    key={`hint-pulse-${spot.id}`}
                    className="animate-hint-ring pointer-events-none absolute rounded-full border-4 border-[#FFC947] bg-[#FFC947]/15 shadow-[0_0_24px_rgba(255,201,71,0.7)]"
                    style={{
                      left: `${spot.x * 100}%`,
                      top: `${spot.y * 100}%`,
                      width: `${sizePx}px`,
                      height: `${sizePx}px`,
                    }}
                  />
                );
              })}

          {/* Gentle "おしい！" miss bubble */}
          {missFeedback && missFeedback.panel === panel && (
            <div
              key={missFeedback.id}
              className="animate-miss-bubble pointer-events-none absolute z-30 whitespace-nowrap rounded-full border-2 border-[#EADFD0] bg-white/95 px-3 py-1 text-xs font-extrabold text-[#6E5D54] shadow-md"
              style={{
                left: `${missFeedback.x * 100}%`,
                top: `${missFeedback.y * 100}%`,
              }}
            >
              おしい！
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full w-full flex-col gap-2.5 landscape:flex-row md:flex-row md:gap-4">
      {renderPanel('left', cleanUrl, 'ひだり の え', 'うえ の え', 'bg-[#FFE8E4] text-[#C83E2B]')}
      {renderPanel('right', diffUrl, 'みぎ の え', 'した の え', 'bg-[#E5F2FF] text-[#1768B8]')}
    </div>
  );
}
