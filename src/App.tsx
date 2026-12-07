import { useCallback, useEffect, useState } from 'react';
import { GemGuideModal } from './components/GemGuideModal';
import { createSampleStageRecord, SAMPLE_STAGE_ID } from './data/sampleStage';
import { sound } from './engine/sound';
import { AdjustStageScreen } from './screens/AdjustStageScreen';
import { CreateStageScreen } from './screens/CreateStageScreen';
import { HomeScreen } from './screens/HomeScreen';
import { PlayScreen } from './screens/PlayScreen';
import { exportStagesToJsonFile, parseImportedStageJson } from './storage/stageExchange';
import {
  deleteStage,
  listStages,
  recordStageClear,
  saveStage,
} from './storage/stageStore';
import { AppScreen, StageRecord } from './types';

export function App() {
  const [stages, setStages] = useState<StageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [screen, setScreen] = useState<AppScreen>({ type: 'home' });
  const [adjustNotice, setAdjustNotice] = useState<string | null>(null);
  const [gemModalOpen, setGemModalOpen] = useState(false);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  const refreshStages = useCallback(async () => {
    const all = await listStages();
    setStages(all);
    return all;
  }, []);

  // Initialize IndexedDB & seed built-in sample stage on first launch
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let existing = await listStages();
        const seededFlag = localStorage.getItem('oekaki-matigai-sample-seeded');
        if (existing.length === 0 && !seededFlag) {
          const sample = await createSampleStageRecord();
          await saveStage(sample);
          localStorage.setItem('oekaki-matigai-sample-seeded', 'true');
          existing = await listStages();
        }
        if (!cancelled) {
          setStages(existing);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    sound.setMuted(next);
    setMuted(next);
    if (!next) sound.playTap();
  };

  const handleImportBundleFile = async (file: File) => {
    try {
      const text = await file.text();
      const imported = parseImportedStageJson(text);
      for (const st of imported) {
        await saveStage(st);
      }
      await refreshStages();
      showToast(`${imported.length}個のステージを読み込みました！`);
      if (imported.length === 1) {
        setScreen({ type: 'play', stageId: imported[0].id });
      } else {
        setScreen({ type: 'home' });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '読み込みに失敗しました');
    }
  };

  const handleExportAll = async () => {
    if (stages.length === 0) return;
    await exportStagesToJsonFile(stages, 'oekaki-album');
    showToast('すべてのステージを書き出しました！');
  };

  const handleRestoreSample = async () => {
    const existingSample = stages.find((s) => s.id === SAMPLE_STAGE_ID);
    if (existingSample) return;
    const sample = await createSampleStageRecord();
    await saveStage(sample);
    await refreshStages();
    showToast('おためしステージをアルバムに戻しました！');
  };

  const activeStage =
    screen.type === 'play' || screen.type === 'adjust'
      ? stages.find((s) => s.id === screen.stageId)
      : undefined;

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#FFFBF2] text-base font-extrabold text-[#6E5D54]">
        えほん を ひらいています…
      </div>
    );
  }

  return (
    <>
      {screen.type === 'home' && (
        <HomeScreen
          stages={stages}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPlayStage={(stageId) => setScreen({ type: 'play', stageId })}
          onAdjustStage={(stageId) => {
            setAdjustNotice(null);
            setScreen({ type: 'adjust', stageId });
          }}
          onOpenCreate={() => setScreen({ type: 'create' })}
          onOpenGemGuide={() => setGemModalOpen(true)}
          onImportBundleFile={handleImportBundleFile}
          onExportAll={handleExportAll}
          onRestoreSample={handleRestoreSample}
        />
      )}

      {screen.type === 'play' && activeStage && (
        <PlayScreen
          stage={activeStage}
          muted={muted}
          onToggleMute={handleToggleMute}
          onBackHome={() => setScreen({ type: 'home' })}
          onOpenAdjust={() => {
            setAdjustNotice(null);
            setScreen({ type: 'adjust', stageId: activeStage.id });
          }}
          onStageCleared={async (stageId, elapsedSec) => {
            await recordStageClear(stageId, elapsedSec);
            await refreshStages();
          }}
        />
      )}

      {screen.type === 'create' && (
        <CreateStageScreen
          onBackHome={() => setScreen({ type: 'home' })}
          onOpenGemGuide={() => setGemModalOpen(true)}
          onImportBundleFile={handleImportBundleFile}
          onStageCreated={async (newStage, nextAction, notice) => {
            await saveStage(newStage);
            await refreshStages();
            setAdjustNotice(notice ?? null);
            setScreen({ type: nextAction, stageId: newStage.id });
          }}
        />
      )}

      {screen.type === 'adjust' && activeStage && (
        <AdjustStageScreen
          stage={activeStage}
          initialNotice={adjustNotice}
          onBackHome={() => setScreen({ type: 'home' })}
          onSaveAndPlay={async (updated) => {
            await saveStage(updated);
            await refreshStages();
            setScreen({ type: 'play', stageId: updated.id });
          }}
          onSaveOnly={async (updated) => {
            await saveStage(updated);
            await refreshStages();
          }}
          onExportStage={async (updated) => {
            await exportStagesToJsonFile([updated], updated.title);
            showToast(`「${updated.title}」を書き出しました！`);
          }}
          onDeleteStage={async (stageId) => {
            await deleteStage(stageId);
            await refreshStages();
            setScreen({ type: 'home' });
            showToast('ステージを削除しました');
          }}
        />
      )}

      {/* Fallback if active stage missing */}
      {(screen.type === 'play' || screen.type === 'adjust') && !activeStage && (
        <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 p-6 text-center">
          <p className="text-base font-extrabold text-[#3A2E28]">
            え が みつかりませんでした
          </p>
          <button
            type="button"
            onClick={() => setScreen({ type: 'home' })}
            className="tactile-btn rounded-2xl bg-[#FF6B57] px-6 py-3 text-sm font-extrabold text-white"
          >
            アルバム に もどる
          </button>
        </div>
      )}

      <GemGuideModal open={gemModalOpen} onClose={() => setGemModalOpen(false)} />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-pop-in fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border-2 border-[#EADFD0] bg-[#3A2E28] px-5 py-2.5 text-xs font-extrabold text-white shadow-lg sm:text-sm"
        >
          {toast}
        </div>
      )}
    </>
  );
}

export default App;
