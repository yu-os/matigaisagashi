import { blobToDataUrl, dataUrlToBlob } from '../engine/imageUtils';
import { ExportedStageBundle, ExportedStageItem, StageRecord } from '../types';

export const BUNDLE_FORMAT = 'oekaki-matigaisagashi-v1' as const;

export async function serializeStagesToBundle(
  stages: StageRecord[]
): Promise<ExportedStageBundle> {
  const exported: ExportedStageItem[] = await Promise.all(
    stages.map(async (stage) => ({
      title: stage.title,
      artistName: stage.artistName,
      createdAt: stage.createdAt,
      originalDrawingDataUrl: stage.originalDrawingBlob
        ? await blobToDataUrl(stage.originalDrawingBlob)
        : undefined,
      cleanImageDataUrl: await blobToDataUrl(stage.cleanImageBlob),
      rawDiffImageDataUrl: await blobToDataUrl(stage.rawDiffImageBlob),
      diffImageDataUrl: await blobToDataUrl(stage.diffImageBlob),
      driftCleanupEnabled: stage.driftCleanupEnabled,
      alignOffset: stage.alignOffset,
      spots: stage.spots,
    }))
  );

  return {
    format: BUNDLE_FORMAT,
    exportedAt: Date.now(),
    stages: exported,
  };
}

export async function exportStagesToJsonFile(
  stages: StageRecord[],
  filenamePrefix: string
): Promise<void> {
  const bundle = await serializeStagesToBundle(stages);
  const json = JSON.stringify(bundle);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const safeName =
    filenamePrefix.replace(/[\\/:*?"<>|]/g, '_').trim() || 'matigaisagashi';
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.matigai.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `stage-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function parseImportedStageJson(jsonText: string): StageRecord[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('ファイルの形式が正しくありません（JSONとして読み込めませんでした）');
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    (parsed as ExportedStageBundle).format !== BUNDLE_FORMAT ||
    !Array.isArray((parsed as ExportedStageBundle).stages)
  ) {
    throw new Error('「おえかき まちがいさがし」の共有ファイル（.matigai.json）ではありません');
  }

  const bundle = parsed as ExportedStageBundle;
  if (bundle.stages.length === 0) {
    throw new Error('読み込めるステージが入っていませんでした');
  }

  return bundle.stages.map((item, idx) => {
    if (
      !item ||
      typeof item.title !== 'string' ||
      typeof item.cleanImageDataUrl !== 'string' ||
      typeof item.rawDiffImageDataUrl !== 'string' ||
      typeof item.diffImageDataUrl !== 'string' ||
      !Array.isArray(item.spots)
    ) {
      throw new Error(`${idx + 1}番目のステージデータが不完全です`);
    }

    return {
      id: generateId(),
      title: item.title,
      artistName: typeof item.artistName === 'string' ? item.artistName : '',
      createdAt: Date.now() + idx,
      originalDrawingBlob: item.originalDrawingDataUrl
        ? dataUrlToBlob(item.originalDrawingDataUrl)
        : undefined,
      cleanImageBlob: dataUrlToBlob(item.cleanImageDataUrl),
      rawDiffImageBlob: dataUrlToBlob(item.rawDiffImageDataUrl),
      diffImageBlob: dataUrlToBlob(item.diffImageDataUrl),
      driftCleanupEnabled:
        typeof item.driftCleanupEnabled === 'boolean' ? item.driftCleanupEnabled : true,
      alignOffset:
        item.alignOffset &&
        typeof item.alignOffset.dx === 'number' &&
        typeof item.alignOffset.dy === 'number'
          ? item.alignOffset
          : { dx: 0, dy: 0 },
      spots: item.spots.map((s, sIdx) => ({
        id: typeof s.id === 'string' ? s.id : `imported-spot-${sIdx + 1}`,
        x: Number(s.x),
        y: Number(s.y),
        radius: Number(s.radius),
        label: typeof s.label === 'string' ? s.label : undefined,
      })),
      clearedCount: 0,
    };
  });
}
