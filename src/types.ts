export interface DiffSpot {
  id: string;
  /** Normalized center X (0..1) */
  x: number;
  /** Normalized center Y (0..1) */
  y: number;
  /** Normalized hit radius relative to image diagonal / width (0..1) */
  radius: number;
  /** Optional parent-written or auto hint label */
  label?: string;
}

export type DetectionSensitivity = 'low' | 'medium' | 'high';

export interface DetectOptions {
  sensitivity: DetectionSensitivity;
  maxSpots: number;
}

export interface AlignOffset {
  /** Normalized shift applied to rawDiffImage so it aligns with cleanImage */
  dx: number;
  dy: number;
}

export interface DetectionResult {
  spots: DiffSpot[];
  alignOffset: AlignOffset;
  heatmapDataUrl: string;
  width: number;
  height: number;
}

export interface StageRecord {
  id: string;
  title: string;
  artistName: string;
  createdAt: number;
  /** Optional photo of the child's original paper drawing */
  originalDrawingBlob?: Blob;
  /** Cleaned-up picture-book illustration */
  cleanImageBlob: Blob;
  /** Raw spot-the-difference image uploaded by the parent */
  rawDiffImageBlob: Blob;
  /** Playable diff image (with optional background drift eliminated) */
  diffImageBlob: Blob;
  /** Whether background drift cleanup compositing is enabled */
  driftCleanupEnabled: boolean;
  /** Stored alignment offset from rawDiffImage to cleanImage */
  alignOffset: AlignOffset;
  spots: DiffSpot[];
  isSample?: boolean;
  clearedCount: number;
  bestTimeSec?: number;
}

export interface ExportedStageItem {
  title: string;
  artistName: string;
  createdAt: number;
  originalDrawingDataUrl?: string;
  cleanImageDataUrl: string;
  rawDiffImageDataUrl: string;
  diffImageDataUrl: string;
  driftCleanupEnabled: boolean;
  alignOffset: AlignOffset;
  spots: DiffSpot[];
}

export interface ExportedStageBundle {
  format: 'oekaki-matigaisagashi-v1';
  exportedAt: number;
  stages: ExportedStageItem[];
}

export type AppScreen =
  | { type: 'home' }
  | { type: 'play'; stageId: string }
  | { type: 'create' }
  | { type: 'adjust'; stageId: string };
