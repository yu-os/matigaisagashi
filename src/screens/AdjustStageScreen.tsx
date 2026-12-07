import {
  ArrowLeft,
  Check,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Play,
  PlusCircle,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { analyzeStageImages, buildCompositedDiffImage } from '../engine/diffDetector';
import { sound } from '../engine/sound';
import { useBlobUrl } from '../hooks/useBlobUrl';
import { DetectionSensitivity, DiffSpot, StageRecord } from '../types';

interface AdjustStageScreenProps {
  stage: StageRecord;
  initialNotice?: string | null;
  onBackHome: () => void;
  onSaveAndPlay: (updated: StageRecord) => Promise<void>;
  onSaveOnly: (updated: StageRecord) => Promise<void>;
  onExportStage: (stage: StageRecord) => Promise<void>;
  onDeleteStage: (stageId: string) => Promise<void>;
}

export function AdjustStageScreen({
  stage,
  initialNotice,
  onBackHome,
  onSaveAndPlay,
  onSaveOnly,
  onExportStage,
  onDeleteStage,
}: AdjustStageScreenProps) {
  const [title, setTitle] = useState(stage.title);
  const [artistName, setArtistName] = useState(stage.artistName);
  const [spots, setSpots] = useState<DiffSpot[]>(stage.spots);
  const [selectedId, setSelectedId] = useState<string | null>(stage.spots[0]?.id ?? null);
  const [driftCleanup, setDriftCleanup] = useState(stage.driftCleanupEnabled);
  const [alignOffset, setAlignOffset] = useState(stage.alignOffset);

  const [sensitivity, setSensitivity] = useState<DetectionSensitivity>('medium');
  const [maxSpots, setMaxSpots] = useState<number>(Math.max(5, stage.spots.length || 5));
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [heatmapUrl, setHeatmapUrl] = useState<string | null>(null);
  const [previewDiffBlob, setPreviewDiffBlob] = useState<Blob>(stage.diffImageBlob);
  const [imgSize, setImgSize] = useState<{ w: number; h: number }>({ w: 4, h: 3 });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(initialNotice ?? null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const cleanUrl = useBlobUrl(stage.cleanImageBlob);
  const diffUrl = useBlobUrl(previewDiffBlob);

  const diffBoxRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{ spotId: string; moved: boolean } | null>(null);

  // Sync if stage prop switches
  useEffect(() => {
    setTitle(stage.title);
    setArtistName(stage.artistName);
    setSpots(stage.spots);
    setSelectedId(stage.spots[0]?.id ?? null);
    setDriftCleanup(stage.driftCleanupEnabled);
    setAlignOffset(stage.alignOffset);
    setPreviewDiffBlob(stage.diffImageBlob);
  }, [stage]);

  // Load heatmap lazily when toggled on
  useEffect(() => {
    if (!showHeatmap || heatmapUrl) return;
    let cancelled = false;
    analyzeStageImages(stage.cleanImageBlob, stage.rawDiffImageBlob, {
      sensitivity,
      maxSpots,
    })
      .then((res) => {
        if (!cancelled) setHeatmapUrl(res.heatmapDataUrl);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showHeatmap, heatmapUrl, stage.cleanImageBlob, stage.rawDiffImageBlob, sensitivity, maxSpots]);

  // Re-composite diff preview whenever driftCleanup changes
  const refreshComposite = async (nextSpots: DiffSpot[], nextCleanup: boolean, nextAlign = alignOffset) => {
    if (!nextCleanup) {
      setPreviewDiffBlob(stage.rawDiffImageBlob);
      return stage.rawDiffImageBlob;
    }
    const blob = await buildCompositedDiffImage(
      stage.cleanImageBlob,
      stage.rawDiffImageBlob,
      nextSpots,
      nextAlign
    );
    setPreviewDiffBlob(blob);
    return blob;
  };

  const handleRedetect = async () => {
    setBusy(true);
    setNotice(null);
    sound.playTap();
    try {
      const res = await analyzeStageImages(stage.cleanImageBlob, stage.rawDiffImageBlob, {
        sensitivity,
        maxSpots,
      });
      setSpots(res.spots);
      setAlignOffset(res.alignOffset);
      setHeatmapUrl(res.heatmapDataUrl);
      setSelectedId(res.spots[0]?.id ?? null);
      await refreshComposite(res.spots, driftCleanup, res.alignOffset);
      setNotice(`${res.spots.length}個の間違いを自動検出しました。`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '再検出に失敗しました');
    } finally {
      setBusy(false);
    }
  };

  const selectedSpot = spots.find((s) => s.id === selectedId) ?? null;

  const getNormalizedCoords = (clientX: number, clientY: number) => {
    const el = diffBoxRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: Math.max(0.02, Math.min(0.98, Number(((clientX - rect.left) / rect.width).toFixed(4)))),
      y: Math.max(0.02, Math.min(0.98, Number(((clientY - rect.top) / rect.height).toFixed(4)))),
      rect,
    };
  };

  const handleEditorPointerDown = (e: React.PointerEvent) => {
    const coords = getNormalizedCoords(e.clientX, e.clientY);
    if (!coords) return;

    const minDim = Math.min(coords.rect.width, coords.rect.height);
    const scaleX = coords.rect.width / minDim;
    const scaleY = coords.rect.height / minDim;

    // Hit existing spot first
    const hit = spots.find((s) => {
      const dist = Math.hypot((coords.x - s.x) * scaleX, (coords.y - s.y) * scaleY);
      return dist <= s.radius;
    });

    if (hit) {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setSelectedId(hit.id);
      dragStateRef.current = { spotId: hit.id, moved: false };
      return;
    }

    // Add new spot on empty area click
    sound.playTap();
    const newSpot: DiffSpot = {
      id: `spot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x: coords.x,
      y: coords.y,
      radius: 0.06,
    };
    const next = [...spots, newSpot];
    setSpots(next);
    setSelectedId(newSpot.id);
    if (driftCleanup) {
      void refreshComposite(next, true);
    }
  };

  const handleEditorPointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const coords = getNormalizedCoords(e.clientX, e.clientY);
    if (!coords) return;
    drag.moved = true;
    setSpots((prev) =>
      prev.map((s) => (s.id === drag.spotId ? { ...s, x: coords.x, y: coords.y } : s))
    );
  };

  const handleEditorPointerUp = () => {
    const drag = dragStateRef.current;
    dragStateRef.current = null;
    if (drag?.moved && driftCleanup) {
      void refreshComposite(spots, true);
    }
  };

  const handleRadiusChange = (radius: number) => {
    if (!selectedId) return;
    const next = spots.map((s) => (s.id === selectedId ? { ...s, radius } : s));
    setSpots(next);
    if (driftCleanup) {
      void refreshComposite(next, true);
    }
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    sound.playTap();
    const next = spots.filter((s) => s.id !== selectedId);
    setSpots(next);
    setSelectedId(next[0]?.id ?? null);
    if (driftCleanup) {
      void refreshComposite(next, true);
    }
  };

  const buildUpdatedStage = async (): Promise<StageRecord> => {
    const finalDiffBlob = await refreshComposite(spots, driftCleanup, alignOffset);
    return {
      ...stage,
      title: title.trim() || stage.title,
      artistName: artistName.trim(),
      spots,
      driftCleanupEnabled: driftCleanup,
      alignOffset,
      diffImageBlob: finalDiffBlob,
    };
  };

  const handleSave = async (playAfter: boolean) => {
    if (spots.length === 0) {
      setNotice('まちがい箇所が0個です。画像をクリックして1つ以上追加してください。');
      return;
    }
    setBusy(true);
    sound.playTap();
    try {
      const updated = await buildUpdatedStage();
      if (playAfter) {
        await onSaveAndPlay(updated);
      } else {
        await onSaveOnly(updated);
        setNotice('変更を保存しました！');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-6xl flex-col px-4 py-4 sm:px-6 sm:py-6">
      {/* Header */}
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-[#EADFD0] bg-white px-4 py-3 shadow-[0_5px_0_#EFE4D4]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              sound.playTap();
              onBackHome();
            }}
            className="tactile-btn inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl border-2 border-[#EADFD0] bg-[#FDF6E9] px-3.5 py-2 text-sm font-extrabold text-[#3A2E28]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            アルバムへ
          </button>
          <div>
            <h1 className="text-lg font-extrabold text-[#3A2E28] sm:text-xl">
              まちがい箇所の調整（おとな用）
            </h1>
            <p className="text-xs font-bold text-[#6E5D54]">
              画像をクリックで丸を追加／丸をドラッグで移動できます（現在 {spots.length}こ）
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || spots.length === 0}
            onClick={() => handleSave(false)}
            className="tactile-btn inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl border-2 border-[#4EC58B] bg-[#4EC58B]/12 px-4 py-2 text-sm font-extrabold text-[#1F7A4D] disabled:opacity-45"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            保存
          </button>
          <button
            type="button"
            disabled={busy || spots.length === 0}
            onClick={() => handleSave(true)}
            className="tactile-btn inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-[#FF6B57] px-5 py-2 text-sm font-extrabold text-white shadow-[0_3px_0_#D84A38] disabled:opacity-45"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            )}
            保存してあそぶ！
          </button>
        </div>
      </header>

      {notice && (
        <div className="mb-4 rounded-2xl border-2 border-[#4DA8FF]/50 bg-[#E5F2FF] px-4 py-2.5 text-sm font-extrabold text-[#1666B8]">
          {notice}
        </div>
      )}

      {/* Visual Side-by-Side Editor */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Clean reference image */}
        <div className="storybook-card rounded-3xl p-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-extrabold text-[#6E5D54]">
              1. 清書した絵（見比べ用）
            </span>
          </div>
          <div className="relative overflow-hidden rounded-2xl border-2 border-[#EADFD0] bg-[#FFFBF2]">
            {cleanUrl && (
              <img
                src={cleanUrl}
                alt="清書した絵"
                draggable={false}
                onLoad={(e) => {
                  const im = e.currentTarget;
                  if (im.naturalWidth && im.naturalHeight) {
                    setImgSize({ w: im.naturalWidth, h: im.naturalHeight });
                  }
                }}
                className="block w-full select-none"
              />
            )}
            {spots.map((s, idx) => {
              const widthPct = ((2 * s.radius * Math.min(imgSize.w, imgSize.h)) / imgSize.w) * 100;
              return (
                <div
                  key={`ref-${s.id}`}
                  className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] ${
                    s.id === selectedId
                      ? 'border-[#FF6B57] bg-[#FF6B57]/20'
                      : 'border-[#4DA8FF] bg-[#4DA8FF]/10'
                  }`}
                  style={{
                    left: `${s.x * 100}%`,
                    top: `${s.y * 100}%`,
                    width: `${widthPct}%`,
                    aspectRatio: '1 / 1',
                  }}
                >
                  <span className="absolute -top-2 -left-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#3A2E28] text-[10px] font-extrabold text-white">
                    {idx + 1}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive Diff Editor */}
        <div className="storybook-card rounded-3xl p-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-extrabold text-[#FF6B57]">
              2. まちがい絵（ここをクリック／ドラッグして編集）
            </span>
            <button
              type="button"
              aria-pressed={showHeatmap}
              onClick={() => {
                sound.playTap();
                setShowHeatmap((v) => !v);
              }}
              className={`tactile-btn relative z-20 inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold ${
                showHeatmap
                  ? 'bg-[#FF6B57] text-white shadow-[0_2px_0_#D84A38]'
                  : 'border border-[#EADFD0] bg-[#FDF6E9] text-[#6E5D54] hover:text-[#3A2E28]'
              }`}
            >
              {showHeatmap ? <Eye className="h-3.5 w-3.5" aria-hidden="true" /> : <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />}
              差分ヒートマップ
            </button>
          </div>

          <div
            ref={diffBoxRef}
            className="relative cursor-crosshair overflow-hidden rounded-2xl border-2 border-[#FF6B57]/50 bg-[#FFFBF2] select-none"
            style={{ touchAction: 'none' }}
            onPointerDown={handleEditorPointerDown}
            onPointerMove={handleEditorPointerMove}
            onPointerUp={handleEditorPointerUp}
          >
            {diffUrl && (
              <img
                src={diffUrl}
                alt="まちがい絵エディタ"
                draggable={false}
                className="pointer-events-none block w-full select-none"
              />
            )}
            {showHeatmap && heatmapUrl && (
              <img
                src={heatmapUrl}
                alt="差分ヒートマップ"
                className="pointer-events-none absolute inset-0 z-10 h-full w-full object-fill opacity-85"
              />
            )}
            {spots.map((s, idx) => {
              const isSelected = s.id === selectedId;
              const widthPct = ((2 * s.radius * Math.min(imgSize.w, imgSize.h)) / imgSize.w) * 100;
              return (
                <div
                  key={s.id}
                  className={`pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] transition-colors ${
                    isSelected
                      ? 'border-[#FF6B57] bg-[#FF6B57]/25 ring-4 ring-[#FFC947]/50'
                      : 'border-[#4EC58B] bg-[#4EC58B]/15'
                  }`}
                  style={{
                    left: `${s.x * 100}%`,
                    top: `${s.y * 100}%`,
                    width: `${widthPct}%`,
                    aspectRatio: '1 / 1',
                  }}
                >
                  <span className="absolute -top-2 -left-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#FF6B57] text-[10px] font-extrabold text-white">
                    {idx + 1}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Controls Grid */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Selected Spot Controls */}
        <section className="storybook-card rounded-3xl p-4">
          <h2 className="mb-3 flex items-center gap-1.5 text-sm font-extrabold text-[#3A2E28]">
            <PlusCircle className="h-4 w-4 text-[#FF6B57]" aria-hidden="true" />
            選択中のまちがい丸
          </h2>

          {selectedSpot ? (
            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-xs font-bold text-[#6E5D54]">
                  <span>丸の大きさ（あたり判定）</span>
                  <span className="tabular-nums">{Math.round(selectedSpot.radius * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.03}
                  max={0.16}
                  step={0.005}
                  value={selectedSpot.radius}
                  onChange={(e) => handleRadiusChange(Number(e.target.value))}
                  className="w-full accent-[#FF6B57]"
                />
              </div>

              <button
                type="button"
                onClick={handleDeleteSelected}
                className="tactile-btn inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-[#FFE8E4] bg-[#FFF5F4] px-3 py-2 text-xs font-extrabold text-[#C83E2B]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                この丸を削除する
              </button>
            </div>
          ) : (
            <p className="text-xs font-bold text-[#6E5D54]">
              右の絵のどこかをクリックすると、新しいまちがい丸を追加できます。
            </p>
          )}
        </section>

        {/* Auto-detection & Drift Cleanup */}
        <section className="storybook-card rounded-3xl p-4">
          <h2 className="mb-3 flex items-center gap-1.5 text-sm font-extrabold text-[#3A2E28]">
            <RefreshCw className="h-4 w-4 text-[#4DA8FF]" aria-hidden="true" />
            自動検出とズレ補正
          </h2>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#6E5D54]">検出感度</label>
                <select
                  value={sensitivity}
                  onChange={(e) => setSensitivity(e.target.value as DetectionSensitivity)}
                  className="min-h-[42px] w-full rounded-xl border-2 border-[#EADFD0] bg-[#FFFBF2] px-2.5 text-xs font-extrabold text-[#3A2E28]"
                >
                  <option value="low">低（大きな違いだけ）</option>
                  <option value="medium">標準（おすすめ）</option>
                  <option value="high">高（細かい違いも）</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#6E5D54]">最大個数</label>
                <select
                  value={maxSpots}
                  onChange={(e) => setMaxSpots(Number(e.target.value))}
                  className="min-h-[42px] w-full rounded-xl border-2 border-[#EADFD0] bg-[#FFFBF2] px-2.5 text-xs font-extrabold text-[#3A2E28]"
                >
                  {[3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>
                      {n}個まで
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleRedetect}
              className="tactile-btn inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-[#4DA8FF] bg-[#E5F2FF] px-3 py-2 text-xs font-extrabold text-[#1666B8]"
            >
              <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
              この設定で再検出する
            </button>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-[#EADFD0] bg-[#FFFBF2] p-2.5">
              <input
                type="checkbox"
                checked={driftCleanup}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setDriftCleanup(checked);
                  void refreshComposite(spots, checked);
                }}
                className="mt-0.5 h-4 w-4 accent-[#4EC58B]"
              />
              <span className="text-xs font-bold leading-snug text-[#3A2E28]">
                背景の微妙なズレを自動補正する
                <span className="block text-[11px] font-normal text-[#6E5D54]">
                  丸の位置を合わせたあとにONにすると、丸の外側を清書画像と一致させます（通常はOFFのままでOK）
                </span>
              </span>
            </label>
          </div>
        </section>

        {/* Metadata, Export, Delete */}
        <section className="storybook-card rounded-3xl p-4">
          <h2 className="mb-3 text-sm font-extrabold text-[#3A2E28]">
            タイトル・共有・削除
          </h2>
          <div className="space-y-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="タイトル"
              className="min-h-[42px] w-full rounded-xl border-2 border-[#EADFD0] bg-[#FFFBF2] px-3 text-sm font-bold text-[#3A2E28]"
            />
            <input
              type="text"
              value={artistName}
              onChange={(e) => setArtistName(e.target.value)}
              placeholder="かいたおこさまのおなまえ"
              className="min-h-[42px] w-full rounded-xl border-2 border-[#EADFD0] bg-[#FFFBF2] px-3 text-sm font-bold text-[#3A2E28]"
            />

            <button
              type="button"
              onClick={async () => {
                sound.playTap();
                const updated = await buildUpdatedStage();
                await onExportStage(updated);
              }}
              className="tactile-btn inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-[#EADFD0] bg-[#FDF6E9] px-3 py-2 text-xs font-extrabold text-[#3A2E28]"
            >
              <Download className="h-4 w-4 text-[#B85414]" aria-hidden="true" />
              共有ファイル (.matigai.json) に書き出す
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1 rounded-xl text-xs font-bold text-[#C83E2B] hover:bg-[#FFF5F4]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                このステージを削除
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-2xl border-2 border-[#FF6B57] bg-[#FFE8E4] p-2">
                <button
                  type="button"
                  onClick={() => onDeleteStage(stage.id)}
                  className="flex-1 rounded-xl bg-[#FF6B57] py-1.5 text-xs font-extrabold text-white"
                >
                  ほんとうに削除する
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#3A2E28]"
                >
                  やめる
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
