import {
  ArrowLeft,
  BookOpen,
  FolderUp,
  ImagePlus,
  Loader2,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { analyzeStageImages, buildCompositedDiffImage } from '../engine/diffDetector';
import { compressImageFile } from '../engine/imageUtils';
import { sound } from '../engine/sound';
import { useBlobUrl } from '../hooks/useBlobUrl';
import { StageRecord } from '../types';

interface CreateStageScreenProps {
  onBackHome: () => void;
  onOpenGemGuide: () => void;
  onImportBundleFile: (file: File) => void;
  onStageCreated: (stage: StageRecord, nextAction: 'play' | 'adjust', notice?: string) => Promise<void>;
}

function DropZoneCard({
  stepLabel,
  title,
  hint,
  required,
  file,
  onSelectFile,
  onClear,
}: {
  stepLabel: string;
  title: string;
  hint: string;
  required?: boolean;
  file: File | null;
  onSelectFile: (f: File) => void;
  onClear: () => void;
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
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 border-[#EADFD0] bg-[#FDF6E9]">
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
          className={`flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-2xl border-[2.5px] border-dashed p-4 text-center transition-colors ${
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
  const [cleanFile, setCleanFile] = useState<File | null>(null);
  const [diffFile, setDiffFile] = useState<File | null>(null);
  const [origFile, setOrigFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [artistName, setArtistName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = async (nextAction: 'play' | 'adjust') => {
    if (!cleanFile || !diffFile) {
      setError('「1. 清書した絵」と「2. まちがい絵」の2枚をえらんでください');
      return;
    }

    setError(null);
    setBusy(true);
    sound.playTap();

    try {
      const [cleanBlob, rawDiffBlob, origBlob] = await Promise.all([
        compressImageFile(cleanFile, 1600),
        compressImageFile(diffFile, 1600),
        origFile ? compressImageFile(origFile, 1400) : Promise.resolve(undefined),
      ]);

      const detection = await analyzeStageImages(cleanBlob, rawDiffBlob, {
        sensitivity: 'medium',
        maxSpots: 6,
      });

      const driftCleanupEnabled = detection.spots.length > 0;
      const diffImageBlob = driftCleanupEnabled
        ? await buildCompositedDiffImage(
            cleanBlob,
            rawDiffBlob,
            detection.spots,
            detection.alignOffset
          )
        : rawDiffBlob;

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
        diffImageBlob,
        driftCleanupEnabled,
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
              Gemini スキル で作った2枚の画像を入れるだけで自動検出します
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
        {/* Dropzones */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <DropZoneCard
            stepLabel="1"
            title="清書した絵"
            hint="Geminiスキルで作った1枚目の画像"
            required
            file={cleanFile}
            onSelectFile={setCleanFile}
            onClear={() => setCleanFile(null)}
          />
          <DropZoneCard
            stepLabel="2"
            title="まちがい絵"
            hint="Geminiスキルで作った2枚目の画像"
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
              disabled={busy || !cleanFile || !diffFile}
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
              disabled={busy || !cleanFile || !diffFile}
              onClick={() => handleSubmit('adjust')}
              className="tactile-btn inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border-2 border-[#EADFD0] bg-white px-5 py-3 text-sm font-extrabold text-[#3A2E28] shadow-[0_4px_0_#EADFD0] hover:bg-[#FDF6E9] disabled:opacity-45"
            >
              <SlidersHorizontal className="h-4 w-4 text-[#6E5D54]" aria-hidden="true" />
              まちがい箇所を確認・調整してから保存
            </button>
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-[#6E5D54]">
            <Sparkles className="h-4 w-4 shrink-0 text-[#FFC947]" aria-hidden="true" />
            AIが描いた背景の微妙なズレや色のゆらぎは、自動で綺麗に補正されます（あとから「ちょうせい」画面でいつでも微調整できます）。
          </p>
        </section>
      </main>
    </div>
  );
}
