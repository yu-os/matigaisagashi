import {
  ArrowLeft,
  Clock,
  Lightbulb,
  RotateCcw,
  SlidersHorizontal,
  Star,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ClearModal } from '../components/ClearModal';
import { MissFeedback, ZoomablePicturePair } from '../components/ZoomablePicturePair';
import { sound } from '../engine/sound';
import { useBlobUrl } from '../hooks/useBlobUrl';
import { DiffSpot, StageRecord } from '../types';

interface PlayScreenProps {
  stage: StageRecord;
  muted: boolean;
  onToggleMute: () => void;
  onBackHome: () => void;
  onOpenAdjust: () => void;
  onStageCleared: (stageId: string, elapsedSec: number) => void;
}

export function PlayScreen({
  stage,
  muted,
  onToggleMute,
  onBackHome,
  onOpenAdjust,
  onStageCleared,
}: PlayScreenProps) {
  const cleanUrl = useBlobUrl(stage.cleanImageBlob);
  const diffUrl = useBlobUrl(stage.diffImageBlob);

  const [foundIds, setFoundIds] = useState<Set<string>>(() => new Set());
  const [hintSpotId, setHintSpotId] = useState<string | null>(null);
  const [missFeedback, setMissFeedback] = useState<MissFeedback | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showTimer, setShowTimer] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [cleared, setCleared] = useState(false);

  const missTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);

  // Reset play state if stage changes
  useEffect(() => {
    setFoundIds(new Set());
    setHintSpotId(null);
    setMissFeedback(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setElapsedSec(0);
    setCleared(false);
  }, [stage.id]);

  // Subtle elapsed timer (counts softly in background while playing)
  useEffect(() => {
    if (cleared) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [cleared, stage.id]);

  useEffect(() => {
    return () => {
      if (missTimerRef.current) window.clearTimeout(missTimerRef.current);
      if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  const handleReplay = useCallback(() => {
    setFoundIds(new Set());
    setHintSpotId(null);
    setMissFeedback(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setElapsedSec(0);
    setCleared(false);
  }, []);

  const handleHint = () => {
    const remaining = stage.spots.filter((s) => !foundIds.has(s.id));
    if (remaining.length === 0) return;

    const target = remaining[Math.floor(Math.random() * remaining.length)];
    sound.playHint();
    setHintSpotId(target.id);

    if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setHintSpotId(null);
    }, 4500);
  };

  const handleTapPoint = (
    nx: number,
    ny: number,
    panel: 'left' | 'right',
    naturalSize: { w: number; h: number }
  ) => {
    if (cleared) return;

    const minDim = Math.min(naturalSize.w, naturalSize.h);
    const scaleX = naturalSize.w / minDim;
    const scaleY = naturalSize.h / minDim;

    // Find closest unfound spot within kid-friendly hit radius (1.18x grace)
    let matched: DiffSpot | null = null;
    let bestDist = Number.POSITIVE_INFINITY;

    for (const spot of stage.spots) {
      if (foundIds.has(spot.id)) continue;
      const dist = Math.hypot((nx - spot.x) * scaleX, (ny - spot.y) * scaleY);
      if (dist <= spot.radius * 1.18 && dist < bestDist) {
        bestDist = dist;
        matched = spot;
      }
    }

    if (matched) {
      const nextFound = new Set(foundIds);
      nextFound.add(matched.id);
      setFoundIds(nextFound);
      if (hintSpotId === matched.id) {
        setHintSpotId(null);
      }

      if (nextFound.size >= stage.spots.length) {
        sound.playClear();
        setCleared(true);
        onStageCleared(stage.id, elapsedSec);
      } else {
        sound.playFound(nextFound.size - 1, stage.spots.length);
      }
      return;
    }

    // Check if tapping an already-found spot (ignore quietly without miss wobble)
    const tappedAlreadyFound = stage.spots.some((spot) => {
      if (!foundIds.has(spot.id)) return false;
      const dist = Math.hypot((nx - spot.x) * scaleX, (ny - spot.y) * scaleY);
      return dist <= spot.radius * 1.15;
    });
    if (tappedAlreadyFound) return;

    // Gentle miss feedback
    sound.playMiss();
    setMissFeedback({ id: Date.now(), x: nx, y: ny, panel });
    if (missTimerRef.current) window.clearTimeout(missTimerRef.current);
    missTimerRef.current = window.setTimeout(() => {
      setMissFeedback(null);
    }, 900);
  };

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#FFFBF2] px-2.5 py-2 sm:px-4 sm:py-3">
      {/* Top Play Bar */}
      <header className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-3xl border-2 border-[#EADFD0] bg-white px-2.5 py-2 shadow-[0_4px_0_#EFE4D4] sm:mb-3 sm:px-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sound.playTap();
              onBackHome();
            }}
            aria-label="アルバムに もどる"
            className="tactile-btn inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl border-2 border-[#EADFD0] bg-[#FDF6E9] px-3.5 py-1.5 text-sm font-extrabold text-[#3A2E28] hover:bg-[#F7E8D0]"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span className="hidden sm:inline">もどる</span>
          </button>

          <div className="min-w-0 px-1">
            <h1 className="max-w-[160px] truncate text-sm font-extrabold text-[#3A2E28] sm:max-w-[260px] sm:text-base">
              {stage.title}
            </h1>
            <div className="flex items-center gap-1" aria-label={`みつけた かず ${foundIds.size} / ${stage.spots.length}`}>
              {stage.spots.map((s) => {
                const isFound = foundIds.has(s.id);
                return (
                  <Star
                    key={s.id}
                    className={`h-4 w-4 transition-transform duration-200 sm:h-5 sm:w-5 ${
                      isFound
                        ? 'scale-110 fill-[#FFC947] text-[#E09F00]'
                        : 'fill-[#F3ECE0] text-[#D2C3AE]'
                    }`}
                    aria-hidden="true"
                  />
                );
              })}
              <span className="ml-1 text-xs font-extrabold tabular-nums text-[#6E5D54] sm:text-sm">
                {foundIds.size}/{stage.spots.length}
              </span>
            </div>
          </div>
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Hint button */}
          <button
            type="button"
            onClick={handleHint}
            disabled={cleared || foundIds.size >= stage.spots.length}
            className="tactile-btn inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl bg-[#FFC947] px-3.5 py-1.5 text-sm font-extrabold text-[#3A2E28] shadow-[0_3px_0_#D9A11E] hover:bg-[#FFD363] disabled:opacity-45"
          >
            <Lightbulb className="h-5 w-5" aria-hidden="true" />
            ヒント
          </button>

          {/* Zoom controls */}
          <div className="hidden items-center gap-1 rounded-2xl border-2 border-[#EADFD0] bg-[#FDF6E9] p-1 sm:flex">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}
              disabled={zoom <= 1}
              aria-label="ちいさくする"
              className="tactile-btn flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#3A2E28] disabled:opacity-40"
            >
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-[3.2ch] text-center text-xs font-extrabold tabular-nums text-[#6E5D54]">
              {zoom.toFixed(1)}x
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))))}
              disabled={zoom >= 3}
              aria-label="おおきくする"
              className="tactile-btn flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#3A2E28] disabled:opacity-40"
            >
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </button>
            {zoom > 1 && (
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                aria-label="ズームをもどす"
                className="tactile-btn flex h-9 items-center justify-center rounded-xl bg-white px-2 text-xs font-bold text-[#3A2E28]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Subtle timer toggle */}
          <button
            type="button"
            onClick={() => {
              sound.playTap();
              setShowTimer((v) => !v);
            }}
            aria-label="たいむ ひょうじをきりかえる"
            title="たいむ表示の切り替え"
            className={`tactile-btn inline-flex min-h-[48px] items-center gap-1 rounded-2xl border-2 px-3 py-1.5 text-xs font-extrabold tabular-nums ${
              showTimer
                ? 'border-[#4DA8FF] bg-[#4DA8FF]/12 text-[#1666B8]'
                : 'border-[#EADFD0] bg-[#FDF6E9] text-[#6E5D54]'
            }`}
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            {showTimer ? formatClock(elapsedSec) : <span className="hidden md:inline">たいむ</span>}
          </button>

          {/* Mute toggle */}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'おとをオンにする' : 'おとをオフにする'}
            className={`tactile-btn flex h-12 w-12 items-center justify-center rounded-2xl border-2 ${
              muted
                ? 'border-[#EADFD0] bg-[#FDF6E9] text-[#6E5D54]'
                : 'border-[#4EC58B] bg-[#4EC58B]/12 text-[#1F7A4D]'
            }`}
          >
            {muted ? (
              <VolumeX className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          {/* Parent adjust icon button */}
          <button
            type="button"
            onClick={() => {
              sound.playTap();
              onOpenAdjust();
            }}
            aria-label="まちがいかしょをちょうせいする"
            title="おとな用：まちがい箇所を調整"
            className="tactile-btn flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#EADFD0] bg-[#FDF6E9] text-[#6E5D54] hover:text-[#3A2E28]"
          >
            <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Picture Pair Area */}
      <main className="relative min-h-0 flex-1">
        {cleanUrl && diffUrl ? (
          <ZoomablePicturePair
            cleanUrl={cleanUrl}
            diffUrl={diffUrl}
            spots={stage.spots}
            foundIds={foundIds}
            hintSpotId={hintSpotId}
            missFeedback={missFeedback}
            zoom={zoom}
            onZoomChange={setZoom}
            pan={pan}
            onPanChange={setPan}
            onTapPoint={handleTapPoint}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm font-bold text-[#6E5D54]">
            え を よみこんでいます…
          </div>
        )}

        {/* Mobile compact zoom pill */}
        <div className="pointer-events-auto absolute right-2 bottom-2 z-20 flex items-center gap-1 rounded-full border-2 border-[#EADFD0] bg-white/95 p-1 shadow-md sm:hidden">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}
            disabled={zoom <= 1}
            aria-label="ちいさくする"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FDF6E9] text-[#3A2E28] disabled:opacity-40"
          >
            <ZoomOut className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="px-1 text-xs font-extrabold tabular-nums text-[#6E5D54]">
            {zoom.toFixed(1)}x
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))))}
            disabled={zoom >= 3}
            aria-label="おおきくする"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FDF6E9] text-[#3A2E28] disabled:opacity-40"
          >
            <ZoomIn className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </main>

      <ClearModal
        open={cleared}
        stage={stage}
        elapsedSec={elapsedSec}
        showTimer={showTimer}
        onReplay={handleReplay}
        onBackHome={onBackHome}
      />
    </div>
  );
}
