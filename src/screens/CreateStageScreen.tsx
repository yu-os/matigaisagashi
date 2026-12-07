import {
  ArrowLeft,
  BookOpen,
  Columns2,
  FolderUp,
  ImagePlus,
  Images,
  Loader2,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { analyzeStageImages } from '../engine/diffDetector';
import { compressImageFile, splitSideBySideImage } from '../engine/imageUtils';
import { sound } from '../engine/sound';
import { useBlobUrl } from '../hooks/useBlobUrl';
import { StageRecord } from '../types';

interface CreateStageScreenProps {
  onBackHome: () => void;
  onOpenGemGuide: () => void;
  onImportBundleFile: (file: File) => void;
  onStageCreated: (
    stage: StageRecord,
    nextAction: 'play' | 'adjust',
    notice?: string
  ) => Promise<void>;
}

type InputMode = 'split' | 'pair';

function DropZoneCard({
  stepLabel,
  title,
  hint,
  required,
  file,
  onSelectFile,
  onClear,
  aspectClass = 'aspect-[4/3]',
}: {
  stepLabel: string;
  title: string;
  hint: string;
  required?: boolean;
  file: File | null;
  onSelectFile: (f: File) => void;
  onClear: () => void;
  aspectClass?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const previewUrl = useBlobUrl(file ?? undefined);

  const handleFiles = (files: FileList | null) => {
    const picked = files?.[0];
    if (!picked) return;
    if (!picked.type.startsWith('image/')) return;
    sound.playTap();
    onSelectFile(picked);
  };

  return (
    <div className="storybook-card flex flex-col overflow-hidden rounded-3xl p-4">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-2 text-xs font-extrabold ${
              required
                ? 'bg-[#FF6B57] text-white'
                : 'bg-[#EADFD0] text-[#6E5D54]'
            }`}
          >
            {stepLabel}
          </span>
          <h3 className="text-sm font-extrabold text-[#3A2E28] sm:text-base">{title}</h3>
        </div>
        {required ? (
          <span className="rounded-full bg-[#FFE8E4] px-2.5 py-0.5 text-[11px] font-extrabold text-[#C83E2B]">
            ひっす
          </span>
        ) : (
          <span className="rounded-full bg-[#F3ECE0] px-2.5 py-0.5 text-[11px] font-bold text-[#6E5D54]">
            任意
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {previewUrl ? (
        <div
          className={`relative ${aspectClass} w-full overflow-hidden rounded-2xl border-2 border-[#EADFD0] bg-[#FDF6E9]`}
        >
          <img
            src={previewUrl}
            alt={title}
            className="h-full w-full object-contain"
          />
          <div className="absolute right-2 bottom-2 flex gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="tactile-btn rounded-xl border border-[#EADFD0] bg-white/95 px-3 py-1.5 text-xs font-extrabold text-[#3A2E28] shadow-xs"
            >
              えらびなおす
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playTap();
                onClear();
              }}
              aria-label={`${title}をけす`}
              className="tactile-btn flex h-8 w-8 items-center justify-center rounded-xl border border-[#EADFD0] bg-white/95 text-[#C83E2B] shadow-xs"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`flex ${aspectClass} w-full flex-col items-center justify-center gap-2 rounded-2xl border-[2.5px] border-dashed p-4 text-center transition-colors ${
            dragging
              ? 'border-[#FF6B57] bg-[#FFE8E4]/40'
              : 'border-[#D7C6B0] bg-[#FFFBF2] hover:border-[#FF6B57] hover:bg-[#FFF5EA]'
          }`}
        >
          <ImagePlus className="h-8 w-8 text-[#FF6B57]" aria-hidden="true" />
          <p className="text-xs font-extrabold text-[#3A2E28] sm:text-sm">
            タップして画像をえらぶ
            <br />
            <span className="font-bold text-[#6E5D54]">または ここにドロップ</span>
          </p>
          <p className="text-[11px] text-[#6E5D54]">{hint}</p>
        </button>
      )}
    </div>
  );
}

export function CreateStageScreen({
  onBackHome,
  onOpenGemGuide,
  onImportBundleFile,
  onStageCreated,
}: CreateStageScreenProps) {
  const [mode, setMode] = useState<InputMode>('split');
  const [combinedFile, setCombinedFile] = useState<File | null>(null);
  const [splitShiftPct, setSplitShiftPct] = useState(0);
  const [splitPreview, setSplitPreview] = useState<{
    cleanBlob: Blob;
    diffBlob: Blob;
  } | null>(null);
  const [splitting, setSplitting] = useState(false);

  const [cleanFile, setCleanFile] = useState<File | null>(null);
  const [diffFile, setDiffFile] = useState<File | null>(null);
  const [origFile, setOrigFile] = useState<File | null>(null);

  const [title, setTitle] = useState('');
  const [artistName, setArtistName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const leftSplitUrl = useBlobUrl(splitPreview?.cleanBlob);
  const rightSplitUrl = useBlobUrl(splitPreview?.diffBlob);

  // Live auto-split preview whenever combinedFile or splitShiftPct changes
  useEffect(() => {
    if (!combinedFile) {
      setSplitPreview(null);
      return;
    }
    let cancelled = false;
    setSplitting(true);
    setError(null);
    splitSideBySideImage(combinedFile, splitShiftPct, 1600)
      .then((res) => {
        if (!cancelled) setSplitPreview(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setSplitPreview(null);
          setError(
            err instanceof Error ? err.message : '画像の左右分割に失敗しました'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setSplitting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [combinedFile, splitShiftPct]);

  const canSubmit =
    mode === 'split'
      ? Boolean(combinedFile && splitPreview && !splitting)
      : Boolean(cleanFile && diffFile);

  const handleSubmit = async (nextAction: 'play' | 'adjust') => {
    if (!canSubmit) {
      setError(
        mode === 'split'
          ? '「左右ならびの画像」を1枚えらんでください'
          : '「1. 清書した絵」と「2. まちがい絵」の2枚をえらんでください'
      );
      return;
    }

    setError(null);
    setBusy(true);
    sound.playTap();

    try {
      let cleanBlob: Blob;
      let rawDiffBlob: Blob;

      if (mode === 'split' && splitPreview) {
        cleanBlob = splitPreview.cleanBlob;
        rawDiffBlob = splitPreview.diffBlob;
      } else {
        const [c, d] = await Promise.all([
          compressImageFile(cleanFile!, 1600),
          compressImageFile(diffFile!, 1600),
        ]);
        cleanBlob = c;
        rawDiffBlob = d;
      }

      const origBlob = origFile
        ? await compressImageFile(origFile, 1400)
        : undefined;

      const detection = await analyzeStageImages(cleanBlob, rawDiffBlob, {
        sensitivity: 'medium',
        maxSpots: 5,
      });

      const stageId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `stage-${Date.now()}`;

      const finalTitle = title.trim() || 'あたらしい おえかき';
      const newStage: StageRecord = {
        id: stageId,
        title: finalTitle,
        artistName: artistName.trim(),
        createdAt: Date.now(),
        originalDrawingBlob: origBlob,
        cleanImageBlob: cleanBlob,
        rawDiffImageBlob: rawDiffBlob,
        diffImageBlob: rawDiffBlob,
        driftCleanupEnabled: false,
        alignOffset: detection.alignOffset,
        spots: detection.spots,
        clearedCount: 0,
      };

      if (nextAction === 'play' && detection.spots.length === 0) {
        await onStageCreated(
          newStage,
          'adjust',
          '自動ではまちがいが見つからなかったため、調整画面を開きました。絵をクリックしてまちがいを追加できます。'
        );
      } else {
        await onStageCreated(newStage, nextAction);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : '画像の処理中にエラーが発生しました'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-5xl flex-col px-4 py-5 sm:px-6 sm:py-7">
      {/* Header */}
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-[#EADFD0] bg-white px-4 py-3.5 shadow-[0_5px_0_#EFE4D4]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              sound.playTap();
              onBackHome();
            }}
            className="tactile-btn inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl border-2 border-[#EADFD0] bg-[#FDF6E9] px-3.5 py-2 text-sm font-extrabold text-[#3A2E28]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            もどる
          </button>
          <div>
            <h1 className="text-lg font-extrabold text-[#3A2E28] sm:text-xl">
              あたらしいステージを作る（おとな用）
            </h1>
            <p className="text-xs font-bold text-[#6E5D54]">
              Gemini スキルで作った画像を入れるだけで自動分割＆間違い検出します
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sound.playTap();
              onOpenGemGuide();
            }}
            className="tactile-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border-2 border-[#4DA8FF]/40 bg-[#4DA8FF]/10 px-3.5 py-2 text-xs font-extrabold text-[#1666B8]"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Geminiスキルの作り方・プロンプト
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playTap();
              importInputRef.current?.click();
            }}
            className="tactile-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border-2 border-[#EADFD0] bg-[#FDF6E9] px-3.5 py-2 text-xs font-extrabold text-[#3A2E28]"
          >
            <FolderUp className="h-4 w-4 text-[#4EC58B]" aria-hidden="true" />
            共有ファイル (.matigai.json) を読み込む
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,.matigai.json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportBundleFile(file);
              e.target.value = '';
            }}
          />
        </div>
      </header>

      <main className="flex-1 space-y-5">
        {/* Input Mode Switcher */}
        <div
          role="tablist"
          aria-label="画像の入れ方"
          className="inline-flex w-full flex-wrap gap-2 rounded-3xl border-2 border-[#EADFD0] bg-white p-1.5 sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'split'}
            onClick={() => {
              sound.playTap();
              setMode('split');
              setError(null);
            }}
            className={`tactile-btn inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold sm:flex-none sm:text-sm ${
              mode === 'split'
                ? 'bg-[#FF6B57] text-white shadow-[0_3px_0_#D84A38]'
                : 'text-[#6E5D54] hover:bg-[#FDF6E9]'
            }`}
          >
            <Columns2 className="h-4 w-4" aria-hidden="true" />
            1枚（左右ならび）から作る（おすすめ）
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'pair'}
            onClick={() => {
              sound.playTap();
              setMode('pair');
              setError(null);
            }}
            className={`tactile-btn inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold sm:flex-none sm:text-sm ${
              mode === 'pair'
                ? 'bg-[#FF6B57] text-white shadow-[0_3px_0_#D84A38]'
                : 'text-[#6E5D54] hover:bg-[#FDF6E9]'
            }`}
          >
            <Images className="h-4 w-4" aria-hidden="true" />
            2枚べつべつに入れる
          </button>
        </div>

        {/* Mode 1: Single Side-by-Side Image (One-shot Gemini Skill) */}
        {mode === 'split' ? (
          <section className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <DropZoneCard
                  stepLabel="1"
                  title="左右ならびの画像（Geminiスキルで一発生成した1枚）"
                  hint="左＝清書・右＝まちがい の16:9画像を自動で左右に分割します"
                  required
                  file={combinedFile}
                  aspectClass="aspect-[16/9]"
                  onSelectFile={(f) => {
                    setCombinedFile(f);
                    setSplitShiftPct(0);
                  }}
                  onClear={() => {
                    setCombinedFile(null);
                    setSplitPreview(null);
                    setSplitShiftPct(0);
                  }}
                />
              </div>

              <DropZoneCard
                stepLabel="2"
                title="もとの子供の絵"
                hint="クリア後に見比べられます"
                file={origFile}
                onSelectFile={setOrigFile}
                onClear={() => setOrigFile(null)}
              />
            </div>

            {/* Live auto-split preview */}
            {combinedFile && (
              <div className="storybook-card rounded-3xl p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm font-extrabold text-[#3A2E28]">
                    自動分割プレビュー（これで左右きれいに分かれていますか？）
                  </span>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="split-shift-slider"
                      className="text-xs font-bold text-[#6E5D54]"
                    >
                      分割位置の微調整：
                    </label>
                    <input
                      id="split-shift-slider"
                      type="range"
                      min={-5}
                      max={5}
                      step={0.5}
                      value={splitShiftPct}
                      onChange={(e) => setSplitShiftPct(Number(e.target.value))}
                      className="w-28 accent-[#FF6B57]"
                    />
                    <span className="min-w-[4ch] text-right text-xs font-extrabold tabular-nums text-[#6E5D54]">
                      {splitShiftPct > 0 ? `+${splitShiftPct}%` : `${splitShiftPct}%`}
                    </span>
                  </div>
                </div>

                {splitting ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-sm font-bold text-[#6E5D54]">
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    左右にきれいに切り分けています…
                  </div>
                ) : (
                  leftSplitUrl &&
                  rightSplitUrl && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-2xl border-2 border-[#FFE8E4] bg-[#FFFBF2] p-2">
                        <div className="mb-1 text-center text-xs font-extrabold text-[#C83E2B]">
                          ひだり（清書）
                        </div>
                        <img
                          src={leftSplitUrl}
                          alt="分割された左の絵"
                          className="mx-auto max-h-56 w-full rounded-xl object-contain"
                        />
                      </div>
                      <div className="rounded-2xl border-2 border-[#E5F2FF] bg-[#FFFBF2] p-2">
                        <div className="mb-1 text-center text-xs font-extrabold text-[#1768B8]">
                          みぎ（まちがい）
                        </div>
                        <img
                          src={rightSplitUrl}
                          alt="分割された右の絵"
                          className="mx-auto max-h-56 w-full rounded-xl object-contain"
                        />
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </section>
        ) : (
          /* Mode 2: Two Separate Images */
          <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <DropZoneCard
              stepLabel="1"
              title="清書した絵"
              hint="清書イラストの画像"
              required
              file={cleanFile}
              onSelectFile={setCleanFile}
              onClear={() => setCleanFile(null)}
            />
            <DropZoneCard
              stepLabel="2"
              title="まちがい絵"
              hint="ちがいがある2枚目の画像"
              required
              file={diffFile}
              onSelectFile={setDiffFile}
              onClear={() => setDiffFile(null)}
            />
            <DropZoneCard
              stepLabel="3"
              title="もとの子供の絵"
              hint="クリア後に見比べられます"
              file={origFile}
              onSelectFile={setOrigFile}
              onClear={() => setOrigFile(null)}
            />
          </section>
        )}

        {/* Metadata form */}
        <section className="storybook-card rounded-3xl p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="stage-title-input"
                className="mb-1.5 block text-sm font-extrabold text-[#3A2E28]"
              >
                ステージのタイトル（ひらがな推奨）
              </label>
              <input
                id="stage-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例：うちゅう の きょうりゅう"
                className="min-h-[48px] w-full rounded-2xl border-2 border-[#EADFD0] bg-[#FFFBF2] px-4 py-2 text-base font-bold text-[#3A2E28] placeholder:text-[#A49489] focus:border-[#4DA8FF] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="stage-artist-input"
                className="mb-1.5 block text-sm font-extrabold text-[#3A2E28]"
              >
                かいたおこさまのおなまえ（任意）
              </label>
              <input
                id="stage-artist-input"
                type="text"
                value={artistName}
                onChange={(e) => setArtistName(e.target.value)}
                placeholder="例：ゆうちゃん（5さい）"
                className="min-h-[48px] w-full rounded-2xl border-2 border-[#EADFD0] bg-[#FFFBF2] px-4 py-2 text-base font-bold text-[#3A2E28] placeholder:text-[#A49489] focus:border-[#4DA8FF] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-2xl border-2 border-[#FF6B57] bg-[#FFE8E4] px-4 py-3 text-sm font-extrabold text-[#B52B19]"
            >
              {error}
            </div>
          )}

          {/* Action buttons */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              disabled={busy || !canSubmit}
              onClick={() => handleSubmit('play')}
              className="tactile-btn inline-flex min-h-[56px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#FF6B57] px-6 py-3 text-base font-extrabold text-white shadow-[0_4px_0_#D84A38] hover:bg-[#F55E4A] disabled:opacity-45"
            >
              {busy ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  まちがいを自動検出しています…
                </>
              ) : (
                <>
                  <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                  自動でまちがいを見つけてすぐ遊ぶ！
                </>
              )}
            </button>

            <button
              type="button"
              disabled={busy || !canSubmit}
              onClick={() => handleSubmit('adjust')}
              className="tactile-btn inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border-2 border-[#EADFD0] bg-white px-5 py-3 text-sm font-extrabold text-[#3A2E28] shadow-[0_4px_0_#EADFD0] hover:bg-[#FDF6E9] disabled:opacity-45"
            >
              <SlidersHorizontal className="h-4 w-4 text-[#6E5D54]" aria-hidden="true" />
              まちがい箇所を確認・調整してから保存
            </button>
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-[#6E5D54]">
            <Sparkles className="h-4 w-4 shrink-0 text-[#FFC947]" aria-hidden="true" />
            AI特有の線のゆらぎを無視する「近傍ズレ許容」アルゴリズムで自動検出します。微調整はあとから「ちょうせい」画面でいつでも行えます。
          </p>
        </section>
      </main>
    </div>
  );
}
