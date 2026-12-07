import {
  BookOpen,
  Download,
  FolderUp,
  Palette,
  Plus,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useBlobUrl } from '../hooks/useBlobUrl';
import { sound } from '../engine/sound';
import { StageRecord } from '../types';

interface HomeScreenProps {
  stages: StageRecord[];
  muted: boolean;
  onToggleMute: () => void;
  onPlayStage: (stageId: string) => void;
  onAdjustStage: (stageId: string) => void;
  onOpenCreate: () => void;
  onOpenGemGuide: () => void;
  onImportBundleFile: (file: File) => void;
  onExportAll: () => void;
  onRestoreSample: () => void;
}

function StageAlbumCard({
  stage,
  onPlay,
  onAdjust,
}: {
  stage: StageRecord;
  onPlay: () => void;
  onAdjust: () => void;
}) {
  const thumbUrl = useBlobUrl(stage.cleanImageBlob);

  return (
    <div className="storybook-card group relative flex flex-col overflow-hidden rounded-3xl transition-transform duration-150 hover:-translate-y-0.5">
      {/* Main clickable play surface */}
      <button
        type="button"
        onClick={() => {
          sound.playTap();
          onPlay();
        }}
        className="flex flex-1 flex-col text-left focus-visible:outline-3 focus-visible:outline-[#FF6B57]"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden border-b-2 border-[#EADFD0] bg-[#FDF6E9]">
          {thumbUrl && (
            <img
              src={thumbUrl}
              alt={stage.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          )}

          {/* Sample pill */}
          {stage.isSample && (
            <span className="absolute top-2.5 left-2.5 rounded-full bg-[#FFC947] px-3 py-1 text-xs font-extrabold text-[#3A2E28] shadow-xs">
              おためし
            </span>
          )}

          {/* Clear Hanamaru badge */}
          {stage.clearedCount > 0 && (
            <span
              className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full border-2 border-[#FF6B57] bg-white/95 px-2.5 py-1 text-xs font-extrabold text-[#FF6B57] shadow-xs"
              title={`クリア ${stage.clearedCount}かい`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              はなまる ×{stage.clearedCount}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col justify-between gap-2 p-4">
          <div>
            <h3 className="line-clamp-2 text-lg font-extrabold leading-snug text-[#3A2E28]">
              {stage.title}
            </h3>
            {stage.artistName && (
              <p className="mt-1 text-xs font-bold text-[#6E5D54]">
                かいたひと：{stage.artistName}
              </p>
            )}
          </div>

          <div className="mt-2 flex items-center justify-between pt-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF2E0] px-3 py-1 text-xs font-extrabold text-[#B85414]">
              まちがい {stage.spots.length}こ
            </span>
            <span className="inline-flex min-h-[40px] items-center rounded-2xl bg-[#FF6B57] px-4 py-1.5 text-sm font-extrabold text-white shadow-[0_3px_0_#D84A38]">
              あそぶ！
            </span>
          </div>
        </div>
      </button>

      {/* Subtle parent adjust button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          sound.playTap();
          onAdjust();
        }}
        aria-label={`${stage.title} をちょうせいする`}
        title="おとな用：まちがい箇所を調整・書き出し"
        className="tactile-btn absolute top-2.5 right-2.5 flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#EADFD0] bg-white/95 text-[#6E5D54] shadow-xs hover:bg-[#FDF6E9] hover:text-[#3A2E28]"
      >
        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function HomeScreen({
  stages,
  muted,
  onToggleMute,
  onPlayStage,
  onAdjustStage,
  onOpenCreate,
  onOpenGemGuide,
  onImportBundleFile,
  onExportAll,
  onRestoreSample,
}: HomeScreenProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [menuOpen]);

  const hasSample = stages.some((s) => s.isSample);

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-6xl flex-col px-4 py-5 sm:px-6 sm:py-7">
      {/* Header */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-[#EADFD0] bg-white/90 px-4 py-3.5 shadow-[0_5px_0_#EFE4D4] sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FF6B57] text-white shadow-[0_3px_0_#D84A38]">
            <Palette className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-wide text-[#3A2E28] sm:text-2xl">
              おえかき まちがいさがし
            </h1>
            <p className="text-xs font-bold text-[#6E5D54] sm:text-sm">
              すきな え を えらんで あそぼう！
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Sound toggle */}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'おとをオンにする' : 'おとをオフにする'}
            className={`tactile-btn inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl border-2 px-3.5 py-2 text-sm font-extrabold ${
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
            <span className="hidden sm:inline">{muted ? 'おとオフ' : 'おとオン'}</span>
          </button>

          {/* Parent menu */}
          <div ref={menuWrapRef} className="relative">
            <button
              type="button"
              onClick={() => {
                sound.playTap();
                setMenuOpen((prev) => !prev);
              }}
              aria-expanded={menuOpen}
              className="tactile-btn inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl border-2 border-[#EADFD0] bg-[#FDF6E9] px-4 py-2 text-sm font-extrabold text-[#3A2E28] shadow-[0_3px_0_#EADFD0] hover:bg-[#F9EEDB]"
            >
              <Settings2 className="h-4 w-4 text-[#6E5D54]" aria-hidden="true" />
              おとなメニュー
            </button>

            {menuOpen && (
              <div className="storybook-card animate-pop-in absolute right-0 z-30 mt-2 w-72 rounded-3xl bg-white p-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    sound.playTap();
                    onOpenCreate();
                  }}
                  className="flex min-h-[46px] w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-sm font-extrabold text-[#3A2E28] hover:bg-[#FFFBF2]"
                >
                  <Plus className="h-4 w-4 text-[#FF6B57]" aria-hidden="true" />
                  あたらしいステージを作る
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    sound.playTap();
                    onOpenGemGuide();
                  }}
                  className="flex min-h-[46px] w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-sm font-bold text-[#3A2E28] hover:bg-[#FFFBF2]"
                >
                  <BookOpen className="h-4 w-4 text-[#4DA8FF]" aria-hidden="true" />
                  Gemini スキル の作り方・プロンプト
                </button>

                <div className="my-1.5 border-t border-[#EADFD0]" />

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    sound.playTap();
                    fileInputRef.current?.click();
                  }}
                  className="flex min-h-[46px] w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-sm font-bold text-[#3A2E28] hover:bg-[#FFFBF2]"
                >
                  <FolderUp className="h-4 w-4 text-[#4EC58B]" aria-hidden="true" />
                  共有ファイル (.matigai.json) を読み込む
                </button>

                <button
                  type="button"
                  disabled={stages.length === 0}
                  onClick={() => {
                    setMenuOpen(false);
                    sound.playTap();
                    onExportAll();
                  }}
                  className="flex min-h-[46px] w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-sm font-bold text-[#3A2E28] hover:bg-[#FFFBF2] disabled:opacity-40"
                >
                  <Download className="h-4 w-4 text-[#B85414]" aria-hidden="true" />
                  すべてのステージを書き出す
                </button>

                {!hasSample && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      sound.playTap();
                      onRestoreSample();
                    }}
                    className="flex min-h-[46px] w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-sm font-bold text-[#6E5D54] hover:bg-[#FFFBF2]"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    おためしステージを戻す
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.matigai.json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportBundleFile(file);
          e.target.value = '';
        }}
      />

      {/* Album Grid */}
      <main className="flex-1">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="whitespace-nowrap text-base font-extrabold text-[#6E5D54] sm:text-lg">
            マイアルバム（{stages.length}さくひん）
          </h2>
          <button
            type="button"
            onClick={() => {
              sound.playTap();
              onOpenGemGuide();
            }}
            className="tactile-btn inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-[#4DA8FF]/40 bg-[#4DA8FF]/10 px-3.5 py-1 text-xs font-extrabold text-[#1666B8] hover:bg-[#4DA8FF]/20 sm:text-sm"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Geminiスキルで絵をつくるには？
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {stages.map((stage) => (
            <StageAlbumCard
              key={stage.id}
              stage={stage}
              onPlay={() => onPlayStage(stage.id)}
              onAdjust={() => onAdjustStage(stage.id)}
            />
          ))}

          {/* Add new drawing card */}
          <button
            type="button"
            onClick={() => {
              sound.playTap();
              onOpenCreate();
            }}
            className="tactile-btn flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-3xl border-[3px] border-dashed border-[#D7C6B0] bg-[#FDF6E9]/70 p-6 text-center transition-colors hover:border-[#FF6B57] hover:bg-[#FFF5EA]"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-[#FF6B57]/12 text-[#FF6B57]">
              <Plus className="h-8 w-8" aria-hidden="true" />
            </span>
            <div>
              <p className="text-lg font-extrabold text-[#3A2E28]">
                あたらしい え を つくる
              </p>
              <p className="mt-1 text-xs font-bold text-[#6E5D54]">
                Geminiスキルで作った画像を入れるだけ！（左右1枚・2枚べつべつ両対応）
              </p>
            </div>
          </button>
        </div>
      </main>
    </div>
  );
}
