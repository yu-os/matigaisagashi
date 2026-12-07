import { describe, expect, it } from 'vitest';
import {
  BUNDLE_FORMAT,
  parseImportedStageJson,
  serializeStagesToBundle,
} from '../stageExchange';
import { StageRecord } from '../../types';

describe('stageExchange import/export', () => {
  it('round-trips a stage record cleanly through JSON', async () => {
    const sampleBlob = new Blob([new Uint8Array([137, 80, 78, 71])], {
      type: 'image/png',
    });

    const stage: StageRecord = {
      id: 'orig-id-1',
      title: 'テストのえ',
      artistName: 'たろう',
      createdAt: 1700000000000,
      originalDrawingBlob: sampleBlob,
      cleanImageBlob: sampleBlob,
      rawDiffImageBlob: sampleBlob,
      diffImageBlob: sampleBlob,
      driftCleanupEnabled: true,
      alignOffset: { dx: 0.01, dy: -0.02 },
      spots: [{ id: 's1', x: 0.25, y: 0.5, radius: 0.06 }],
      clearedCount: 3,
    };

    const bundle = await serializeStagesToBundle([stage]);
    expect(bundle.format).toBe(BUNDLE_FORMAT);
    expect(bundle.stages).toHaveLength(1);

    const parsed = parseImportedStageJson(JSON.stringify(bundle));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].id).not.toBe('orig-id-1');
    expect(parsed[0].title).toBe('テストのえ');
    expect(parsed[0].artistName).toBe('たろう');
    expect(parsed[0].spots).toHaveLength(1);
    expect(parsed[0].spots[0].x).toBe(0.25);
    expect(parsed[0].originalDrawingBlob).toBeInstanceOf(Blob);
    expect(parsed[0].cleanImageBlob).toBeInstanceOf(Blob);
  });

  it('rejects invalid or wrong-format JSON files', () => {
    expect(() => parseImportedStageJson('not json')).toThrow();
    expect(() => parseImportedStageJson(JSON.stringify({ format: 'wrong', stages: [] }))).toThrow();
    expect(() =>
      parseImportedStageJson(JSON.stringify({ format: BUNDLE_FORMAT, stages: [] }))
    ).toThrow();
  });
});
