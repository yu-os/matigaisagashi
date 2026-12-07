import { ArrowLeftRight, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useBlobUrl } from '../hooks/useBlobUrl';
import { sound } from '../engine/sound';
import { StageRecord } from '../types';

interface ClearModalProps {
  open: boolean;
  stage: StageRecord;
  elapsedSec: number;
  showTimer: boolean;
  onReplay: () => void;
  onBackHome: () => void;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  angle: number;
  spin: number;
}

export function ClearModal({
  open,
  stage,
  elapsedSec,
  showTimer,
  onReplay,
  onBackHome,
}: ClearModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showCompare, setShowCompare] = useState(false);
  const originalUrl = useBlobUrl(stage.originalDrawingBlob);
  const cleanUrl = useBlobUrl(stage.cleanImageBlob);

  useEffect(() => {
    if (!open) {
      setShowCompare(false);
      return;
    }

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const updateSize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    updateSize();
    window.addEventListener('resize', updateSize);

    const colors = ['#FF6B57', '#FFC947', '#4EC58B', '#4DA8FF', '#FF85A9'];
    const pieces: ConfettiPiece[] = Array.from({ length: 78 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.45,
      vx: (Math.random() - 0.5) * 3.6,
      vy: 2.2 + Math.random() * 3.8,
      size: 7 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)],
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.16,
    }));

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.angle += p.spin;
        if (p.y > canvas.height + 24) {
          p.y = -16;
          p.x = Math.random() * canvas.width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        ctx.restore();
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateSize);
    };
  }, [open]);

  if (!open) return null;

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m}ふん ${s}びょう` : `${s}びょう`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A2E28]/55 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-modal-title"
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
      />

      <div className="storybook-card animate-pop-in relative z-10 flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] bg-[#FFFBF2]">
        <div className="overflow-y-auto px-5 py-6 text-center sm:px-8 sm:py-7">
          {/* Hanamaru Stamp */}
          <div className="mx-auto mb-3 flex w-fit items-center justify-center">
            <svg
              viewBox="0 0 180 180"
              className="animate-hanamaru h-28 w-28 drop-shadow-sm sm:h-32 sm:w-32"
              aria-hidden="true"
            >
              <path
                d="M90 14 C104 4, 124 14, 124 30 C142 26, 156 42, 148 58 C166 64, 170 84, 156 96 C170 110, 162 130, 144 132 C148 150, 130 164, 114 156 C104 172, 82 172, 72 156 C54 164, 36 150, 40 132 C22 130, 14 110, 28 96 C14 84, 18 64, 36 58 C28 42, 42 26, 60 30 C60 14, 76 4, 90 14 Z"
                fill="#FF6B57"
                fillOpacity="0.12"
                stroke="#FF6B57"
                strokeWidth="7"
                strokeLinejoin="round"
              />
              <circle
                cx="90"
                cy="90"
                r="46"
                fill="none"
                stroke="#FF6B57"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <circle
                cx="90"
                cy="90"
                r="34"
                fill="none"
                stroke="#FF6B57"
                strokeWidth="5"
                strokeDasharray="170 25"
                strokeLinecap="round"
              />
              <text
                x="90"
                y="96"
                textAnchor="middle"
                fill="#FF6B57"
                fontSize="20"
                fontWeight="800"
                fontFamily="'M PLUS Rounded 1c', sans-serif"
              >
                はなまる
              </text>
            </svg>
          </div>

          <h2
            id="clear-modal-title"
            className="text-2xl font-extrabold tracking-wide text-[#3A2E28] sm:text-3xl"
          >
            ぜんぶ みつけたね！すごい！
          </h2>
          <p className="mt-1.5 text-sm font-bold text-[#6E5D54] sm:text-base">
            「{stage.title}」の まちがい {stage.spots.length}こ クリア！
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#EADFD0] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#3A2E28] sm:text-sm">
              <Trophy className="h-4 w-4 text-[#FFC947]" aria-hidden="true" />
              クリア {stage.clearedCount}かいめ
            </span>
            {showTimer && (
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#EADFD0] bg-white px-3.5 py-1.5 text-xs font-extrabold tabular-nums text-[#3A2E28] sm:text-sm">
                <Sparkles className="h-4 w-4 text-[#4DA8FF]" aria-hidden="true" />
                タイム：{formatTime(elapsedSec)}
              </span>
            )}
          </div>

          {/* Original drawing comparison */}
          {originalUrl && cleanUrl && (
            <div className="mt-5">
              {!showCompare ? (
                <button
                  type="button"
                  onClick={() => {
                    sound.playTap();
                    setShowCompare(true);
                  }}
                  className="tactile-btn mx-auto inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#4DA8FF] bg-[#4DA8FF]/12 px-5 py-2.5 text-sm font-extrabold text-[#1666B8] hover:bg-[#4DA8FF]/20"
                >
                  <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                  もとの え と みくらべる
                </button>
              ) : (
                <div className="animate-pop-in mt-2 rounded-3xl border-2 border-[#EADFD0] bg-white p-3.5 text-left">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#6E5D54] sm:text-sm">
                      もとの おえかき と せいしょ の え
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCompare(false)}
                      className="rounded-lg px-2 py-1 text-xs font-bold text-[#6E5D54] hover:bg-[#FDF6E9]"
                    >
                      とじる
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="mb-1 text-center text-xs font-extrabold text-[#6E5D54]">
                        もとの え
                      </div>
                      <img
                        src={originalUrl}
                        alt="もとのこどものえ"
                        className="aspect-[4/3] w-full rounded-2xl border-2 border-[#EADFD0] bg-[#FFFBF2] object-contain"
                      />
                    </div>
                    <div>
                      <div className="mb-1 text-center text-xs font-extrabold text-[#FF6B57]">
                        せいしょ の え
                      </div>
                      <img
                        src={cleanUrl}
                        alt="せいしょしたえ"
                        className="aspect-[4/3] w-full rounded-2xl border-2 border-[#FF6B57]/40 bg-[#FFFBF2] object-contain"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Action buttons */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => {
                sound.playTap();
                onReplay();
              }}
              className="tactile-btn inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#FF6B57] px-7 py-3 text-base font-extrabold text-white shadow-[0_4px_0_#D84A38] hover:bg-[#F55E4A]"
            >
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              もういちど あそぶ
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playTap();
                onBackHome();
              }}
              className="tactile-btn inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border-2 border-[#EADFD0] bg-white px-7 py-3 text-base font-extrabold text-[#3A2E28] shadow-[0_4px_0_#EADFD0] hover:bg-[#FDF6E9]"
            >
              アルバム に もどる
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
