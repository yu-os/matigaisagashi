import {
  AlignOffset,
  DetectOptions,
  DetectionResult,
  DiffSpot,
} from '../types';
import { canvasToBlob, loadImageFromBlob } from './imageUtils';

export interface ComponentCluster {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  sumX: number;
  sumY: number;
  count: number;
  energy: number;
}

/**
 * Downscales an RGBA buffer to target dimensions using bilinear sampling.
 */
export function downscaleRgba(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(dstW * dstH * 4);
  for (let y = 0; y < dstH; y++) {
    const sy = ((y + 0.5) * srcH) / dstH - 0.5;
    const y0 = Math.max(0, Math.min(srcH - 1, Math.floor(sy)));
    const y1 = Math.max(0, Math.min(srcH - 1, y0 + 1));
    const fy = Math.max(0, sy - y0);
    for (let x = 0; x < dstW; x++) {
      const sx = ((x + 0.5) * srcW) / dstW - 0.5;
      const x0 = Math.max(0, Math.min(srcW - 1, Math.floor(sx)));
      const x1 = Math.max(0, Math.min(srcW - 1, x0 + 1));
      const fx = Math.max(0, sx - x0);

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = (y0 * srcW + x1) * 4;
      const i01 = (y1 * srcW + x0) * 4;
      const i11 = (y1 * srcW + x1) * 4;
      const o = (y * dstW + x) * 4;

      for (let c = 0; c < 4; c++) {
        const top = src[i00 + c] * (1 - fx) + src[i10 + c] * fx;
        const bot = src[i01 + c] * (1 - fx) + src[i11 + c] * fx;
        out[o + c] = Math.round(top * (1 - fy) + bot * fy);
      }
    }
  }
  return out;
}

/**
 * Estimates translational alignment offset (dx, dy) in normalized image coords
 * such that reading rawDiff at (x + dx, y + dy) aligns with clean at (x, y).
 */
export function estimateAlignmentFromBuffers(
  rgbaA: Uint8ClampedArray,
  rgbaB: Uint8ClampedArray,
  width: number,
  height: number,
  maxShiftPx = 8
): AlignOffset {
  const targetW = Math.min(160, width);
  const targetH = Math.max(1, Math.round((height * targetW) / width));

  const smallA =
    targetW === width ? rgbaA : downscaleRgba(rgbaA, width, height, targetW, targetH);
  const smallB =
    targetW === width ? rgbaB : downscaleRgba(rgbaB, width, height, targetW, targetH);

  const scaledRange = Math.max(
    1,
    Math.min(12, Math.round((maxShiftPx * targetW) / Math.max(1, width)))
  );
  const margin = scaledRange + 2;
  if (targetW <= margin * 2 || targetH <= margin * 2) {
    return { dx: 0, dy: 0 };
  }

  let bestDx = 0;
  let bestDy = 0;
  let bestSad = Number.POSITIVE_INFINITY;

  for (let dy = -scaledRange; dy <= scaledRange; dy++) {
    for (let dx = -scaledRange; dx <= scaledRange; dx++) {
      let sad = 0;
      let samples = 0;
      for (let y = margin; y < targetH - margin; y += 2) {
        for (let x = margin; x < targetW - margin; x += 2) {
          const ia = (y * targetW + x) * 4;
          const ib = ((y + dy) * targetW + (x + dx)) * 4;
          sad +=
            Math.abs(smallA[ia] - smallB[ib]) +
            Math.abs(smallA[ia + 1] - smallB[ib + 1]) +
            Math.abs(smallA[ia + 2] - smallB[ib + 2]);
          samples++;
        }
      }
      const meanSad = samples > 0 ? sad / samples : Number.POSITIVE_INFINITY;
      // Prefer zero offset on exact tie
      const tieBias = (Math.abs(dx) + Math.abs(dy)) * 0.001;
      if (meanSad + tieBias < bestSad) {
        bestSad = meanSad + tieBias;
        bestDx = dx;
        bestDy = dy;
      }
    }
  }

  return {
    dx: bestDx / targetW,
    dy: bestDy / targetH,
  };
}

function boxBlur3x3(rgba: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba.length);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - 1);
    const y1 = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - 1);
      const x1 = Math.min(w - 1, x + 1);
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let count = 0;
      for (let ny = y0; ny <= y1; ny++) {
        for (let nx = x0; nx <= x1; nx++) {
          const idx = (ny * w + nx) * 4;
          r += rgba[idx];
          g += rgba[idx + 1];
          b += rgba[idx + 2];
          a += rgba[idx + 3];
          count++;
        }
      }
      const o = (y * w + x) * 4;
      out[o] = Math.round(r / count);
      out[o + 1] = Math.round(g / count);
      out[o + 2] = Math.round(b / count);
      out[o + 3] = Math.round(a / count);
    }
  }
  return out;
}

function shiftRgbaBilinear(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  shiftX: number,
  shiftY: number
): Uint8ClampedArray {
  if (Math.abs(shiftX) < 0.05 && Math.abs(shiftY) < 0.05) {
    return rgba;
  }
  const out = new Uint8ClampedArray(rgba.length);
  for (let y = 0; y < h; y++) {
    const sy = Math.max(0, Math.min(h - 1, y + shiftY));
    const y0 = Math.floor(sy);
    const y1 = Math.min(h - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < w; x++) {
      const sx = Math.max(0, Math.min(w - 1, x + shiftX));
      const x0 = Math.floor(sx);
      const x1 = Math.min(w - 1, x0 + 1);
      const fx = sx - x0;

      const i00 = (y0 * w + x0) * 4;
      const i10 = (y0 * w + x1) * 4;
      const i01 = (y1 * w + x0) * 4;
      const i11 = (y1 * w + x1) * 4;
      const o = (y * w + x) * 4;

      for (let c = 0; c < 4; c++) {
        const top = rgba[i00 + c] * (1 - fx) + rgba[i10 + c] * fx;
        const bot = rgba[i01 + c] * (1 - fx) + rgba[i11 + c] * fx;
        out[o + c] = Math.round(top * (1 - fy) + bot * fy);
      }
    }
  }
  return out;
}

function morphErode(mask: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(mask.length);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (
        mask[idx] &&
        mask[idx - 1] &&
        mask[idx + 1] &&
        mask[idx - w] &&
        mask[idx + w]
      ) {
        out[idx] = 1;
      }
    }
  }
  return out;
}

function morphDilate(mask: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - 1);
    const y1 = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - 1);
      const x1 = Math.min(w - 1, x + 1);
      let hit = 0;
      for (let ny = y0; ny <= y1 && !hit; ny++) {
        for (let nx = x0; nx <= x1; nx++) {
          if (mask[ny * w + nx]) {
            hit = 1;
            break;
          }
        }
      }
      out[y * w + x] = hit;
    }
  }
  return out;
}

function buildSpiralOffsets(radius: number): Array<[number, number]> {
  const pts: Array<[number, number, number]> = [];
  const r2 = radius * radius;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 <= r2) {
        pts.push([dx, dy, d2]);
      }
    }
  }
  pts.sort((a, b) => a[2] - b[2]);
  return pts.map(([dx, dy]) => [dx, dy]);
}

/**
 * Pure pixel-buffer difference detection using Symmetric Local-Neighborhood
 * Minimum-Difference so AI outline wobble, slight scaling, and local warping
 * produce near-zero response while genuine differences stand out sharply.
 */
export function detectDifferencesFromBuffers(
  rgbaA: Uint8ClampedArray,
  rgbaB: Uint8ClampedArray,
  width: number,
  height: number,
  options: DetectOptions = { sensitivity: 'medium', maxSpots: 6 }
): { spots: DiffSpot[]; alignOffset: AlignOffset; diffMap: Float32Array } {
  const alignOffset = estimateAlignmentFromBuffers(rgbaA, rgbaB, width, height, 14);
  const shiftedB = shiftRgbaBilinear(
    rgbaB,
    width,
    height,
    alignOffset.dx * width,
    alignOffset.dy * height
  );

  // Light 3x3 blur suppresses JPEG/WebP grain without erasing small object details
  const blurA = boxBlur3x3(rgbaA, width, height);
  const blurB = boxBlur3x3(shiftedB, width, height);

  const totalPixels = width * height;
  const minDim = Math.min(width, height);
  const searchRadius = Math.max(2, Math.min(5, Math.round(minDim * 0.02)));
  const margin = Math.min(Math.floor(minDim / 4), searchRadius + 2);

  // Global per-channel mean normalization removes slight overall warmth/brightness drift
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let interiorCount = 0;
  for (let y = margin; y < height - margin; y++) {
    for (let x = margin; x < width - margin; x++) {
      const p = (y * width + x) * 4;
      sumR += blurA[p] - blurB[p];
      sumG += blurA[p + 1] - blurB[p + 1];
      sumB += blurA[p + 2] - blurB[p + 2];
      interiorCount++;
    }
  }
  const meanDr = sumR / Math.max(1, interiorCount);
  const meanDg = sumG / Math.max(1, interiorCount);
  const meanDb = sumB / Math.max(1, interiorCount);

  // Pre-normalize channels into flat arrays for tight inner-loop access
  const aR = new Float32Array(totalPixels);
  const aG = new Float32Array(totalPixels);
  const aB = new Float32Array(totalPixels);
  const bR = new Float32Array(totalPixels);
  const bG = new Float32Array(totalPixels);
  const bB = new Float32Array(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    aR[i] = blurA[p] - meanDr;
    aG[i] = blurA[p + 1] - meanDg;
    aB[i] = blurA[p + 2] - meanDb;
    bR[i] = blurB[p];
    bG[i] = blurB[p + 1];
    bB[i] = blurB[p + 2];
  }

  const offsets = buildSpiralOffsets(searchRadius);
  const offsetCount = offsets.length;
  const offsetDeltaIdx = new Int32Array(offsetCount);
  for (let k = 0; k < offsetCount; k++) {
    offsetDeltaIdx[k] = offsets[k][1] * width + offsets[k][0];
  }

  const diffMap = new Float32Array(totalPixels);
  const hist = new Uint32Array(256);
  const EARLY_EXIT_SQ = 64; // perceptual dist <= 8

  for (let y = margin; y < height - margin; y++) {
    const rowBase = y * width;
    for (let x = margin; x < width - margin; x++) {
      const idx = rowBase + x;
      const ar = aR[idx];
      const ag = aG[idx];
      const ab = aB[idx];

      // Min distance A(x,y) -> B(neighborhood)
      let bestAB = 1e9;
      for (let k = 0; k < offsetCount; k++) {
        const nIdx = idx + offsetDeltaIdx[k];
        const dr = ar - bR[nIdx];
        const dg = ag - bG[nIdx];
        const db = ab - bB[nIdx];
        const dSq = 0.299 * dr * dr + 0.587 * dg * dg + 0.114 * db * db;
        if (dSq < bestAB) {
          bestAB = dSq;
          if (bestAB <= EARLY_EXIT_SQ) break;
        }
      }

      // Min distance B(x,y) -> A(neighborhood)
      const br = bR[idx];
      const bg = bG[idx];
      const bb = bB[idx];
      let bestBA = 1e9;
      for (let k = 0; k < offsetCount; k++) {
        const nIdx = idx + offsetDeltaIdx[k];
        const dr = br - aR[nIdx];
        const dg = bg - aG[nIdx];
        const db = bb - aB[nIdx];
        const dSq = 0.299 * dr * dr + 0.587 * dg * dg + 0.114 * db * db;
        if (dSq < bestBA) {
          bestBA = dSq;
          if (bestBA <= EARLY_EXIT_SQ) break;
        }
      }

      const d = Math.sqrt(bestAB > bestBA ? bestAB : bestBA);
      diffMap[idx] = d;
      hist[Math.min(255, Math.round(d))]++;
    }
  }

  // Exact O(N) median and MAD over interior pixels
  const half = interiorCount / 2;
  let acc = 0;
  let median = 0;
  for (let b = 0; b < 256; b++) {
    acc += hist[b];
    if (acc >= half) {
      median = b;
      break;
    }
  }

  const devHist = new Uint32Array(256);
  for (let b = 0; b < 256; b++) {
    if (hist[b] > 0) {
      devHist[Math.abs(b - median)] += hist[b];
    }
  }
  let devAcc = 0;
  let mad = 0;
  for (let d = 0; d < 256; d++) {
    devAcc += devHist[d];
    if (devAcc >= half) {
      mad = d;
      break;
    }
  }

  const sensitivityConfig = {
    low: { minThresh: 38, minDelta: 12, madMul: 6.0 },
    medium: { minThresh: 24, minDelta: 9, madMul: 4.5 },
    high: { minThresh: 16, minDelta: 6, madMul: 3.2 },
  }[options.sensitivity];

  const threshold = Math.min(
    85,
    Math.max(
      sensitivityConfig.minThresh,
      median + Math.max(sensitivityConfig.minDelta, sensitivityConfig.madMul * mad)
    )
  );

  const rawMask = new Uint8Array(totalPixels);
  for (let y = margin; y < height - margin; y++) {
    const rowBase = y * width;
    for (let x = margin; x < width - margin; x++) {
      const idx = rowBase + x;
      if (diffMap[idx] > threshold) {
        rawMask[idx] = 1;
      }
    }
  }

  // Erode isolated 1px speckles, then dilate to connect nearby pieces of one changed object
  const eroded = morphErode(rawMask, width, height);
  const dilated1 = morphDilate(eroded, width, height);
  const cleanMask = morphDilate(dilated1, width, height);

  // Connected components via BFS
  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  const clusters: ComponentCluster[] = [];
  const minArea = Math.max(4, Math.round(totalPixels * 0.0003));
  const maxArea = Math.round(totalPixels * 0.35);

  for (let i = 0; i < totalPixels; i++) {
    if (!cleanMask[i] || visited[i]) continue;

    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    visited[i] = 1;

    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    let sumX = 0;
    let sumY = 0;
    let count = 0;
    let energy = 0;

    while (head < tail) {
      const curr = queue[head++];
      const cy = Math.floor(curr / width);
      const cx = curr - cy * width;

      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;
      sumX += cx;
      sumY += cy;
      count++;
      const excess = diffMap[curr] - threshold;
      energy += excess > 0 ? excess : 1;

      for (let ny = Math.max(0, cy - 1); ny <= Math.min(height - 1, cy + 1); ny++) {
        for (let nx = Math.max(0, cx - 1); nx <= Math.min(width - 1, cx + 1); nx++) {
          const nIdx = ny * width + nx;
          if (cleanMask[nIdx] && !visited[nIdx]) {
            visited[nIdx] = 1;
            queue[tail++] = nIdx;
          }
        }
      }
    }

    if (count >= minArea && count <= maxArea) {
      clusters.push({ minX, maxX, minY, maxY, sumX, sumY, count, energy });
    }
  }

  // Merge nearby clusters that belong to the same object
  const mergeGap = minDim * 0.065;
  let merged = true;
  while (merged && clusters.length > 1) {
    merged = false;
    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        const a = clusters[i];
        const b = clusters[j];
        const gapX = Math.max(0, Math.max(a.minX - b.maxX, b.minX - a.maxX));
        const gapY = Math.max(0, Math.max(a.minY - b.maxY, b.minY - a.maxY));
        const boxDist = Math.hypot(gapX, gapY);

        const acx = a.sumX / a.count;
        const acy = a.sumY / a.count;
        const bcx = b.sumX / b.count;
        const bcy = b.sumY / b.count;
        const centerDist = Math.hypot(acx - bcx, acy - bcy);

        if (boxDist <= mergeGap || centerDist <= minDim * 0.07) {
          clusters[i] = {
            minX: Math.min(a.minX, b.minX),
            maxX: Math.max(a.maxX, b.maxX),
            minY: Math.min(a.minY, b.minY),
            maxY: Math.max(a.maxY, b.maxY),
            sumX: a.sumX + b.sumX,
            sumY: a.sumY + b.sumY,
            count: a.count + b.count,
            energy: a.energy + b.energy,
          };
          clusters.splice(j, 1);
          merged = true;
          break;
        }
      }
      if (merged) break;
    }
  }

  // Rank by perceptual difference energy, keep top maxSpots
  clusters.sort((a, b) => b.energy - a.energy);
  const selected = clusters.slice(0, Math.max(1, options.maxSpots));

  const spots: DiffSpot[] = selected.map((c, idx) => {
    const boxW = c.maxX - c.minX + 1;
    const boxH = c.maxY - c.minY + 1;
    const cx = ((c.minX + c.maxX) * 0.5) / width;
    const cy = ((c.minY + c.maxY) * 0.5) / height;
    const rawRadius = (Math.hypot(boxW, boxH) * 0.5) / minDim;
    const paddedRadius = Math.min(0.18, Math.max(0.052, rawRadius * 1.25));

    return {
      id: `spot-${idx + 1}-${Math.round(cx * 1000)}-${Math.round(cy * 1000)}`,
      x: Number(cx.toFixed(4)),
      y: Number(cy.toFixed(4)),
      radius: Number(paddedRadius.toFixed(4)),
    };
  });

  return { spots, alignOffset, diffMap };
}

export function createHeatmapDataUrl(
  diffMap: Float32Array,
  width: number,
  height: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const imgData = ctx.createImageData(width, height);
  const data = imgData.data;
  for (let i = 0; i < diffMap.length; i++) {
    const val = diffMap[i];
    const p = i * 4;
    if (val < 14) {
      data[p + 3] = 0;
    } else {
      const intensity = Math.min(1, (val - 14) / 70);
      data[p] = 255;
      data[p + 1] = Math.round(145 * (1 - intensity));
      data[p + 2] = 45;
      data[p + 3] = Math.round(50 + intensity * 175);
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * Browser Canvas wrapper: loads clean & diff Blobs, analyzes at up to 280px
 * (optimal resolution for local-neighborhood min-diff), and returns spots,
 * alignment offset, and heatmap DataURL.
 */
export async function analyzeStageImages(
  cleanBlob: Blob,
  diffBlob: Blob,
  options: DetectOptions = { sensitivity: 'medium', maxSpots: 5 }
): Promise<DetectionResult> {
  const [imgA, imgB] = await Promise.all([
    loadImageFromBlob(cleanBlob),
    loadImageFromBlob(diffBlob),
  ]);

  const fullW = imgA.naturalWidth || imgA.width;
  const fullH = imgA.naturalHeight || imgA.height;
  const scale = Math.min(1, 280 / Math.max(fullW, fullH));
  const anaW = Math.max(32, Math.round(fullW * scale));
  const anaH = Math.max(32, Math.round(fullH * scale));

  const canvasA = document.createElement('canvas');
  canvasA.width = anaW;
  canvasA.height = anaH;
  const ctxA = canvasA.getContext('2d');
  if (!ctxA) throw new Error('Canvasが利用できません');
  ctxA.drawImage(imgA, 0, 0, anaW, anaH);
  const rgbaA = ctxA.getImageData(0, 0, anaW, anaH).data;

  const canvasB = document.createElement('canvas');
  canvasB.width = anaW;
  canvasB.height = anaH;
  const ctxB = canvasB.getContext('2d');
  if (!ctxB) throw new Error('Canvasが利用できません');
  ctxB.drawImage(imgB, 0, 0, anaW, anaH);
  const rgbaB = ctxB.getImageData(0, 0, anaW, anaH).data;

  const { spots, alignOffset, diffMap } = detectDifferencesFromBuffers(
    rgbaA,
    rgbaB,
    anaW,
    anaH,
    options
  );

  const heatmapDataUrl = createHeatmapDataUrl(diffMap, anaW, anaH);

  return {
    spots,
    alignOffset,
    heatmapDataUrl,
    width: fullW,
    height: fullH,
  };
}

/**
 * Eliminates subtle AI regeneration drift outside detected spots by compositing
 * radial-feathered patches of aligned rawDiffImage onto cleanImage.
 */
export async function buildCompositedDiffImage(
  cleanBlob: Blob,
  rawDiffBlob: Blob,
  spots: DiffSpot[],
  alignOffset: AlignOffset
): Promise<Blob> {
  const [cleanImg, rawImg] = await Promise.all([
    loadImageFromBlob(cleanBlob),
    loadImageFromBlob(rawDiffBlob),
  ]);

  const w = cleanImg.naturalWidth || cleanImg.width;
  const h = cleanImg.naturalHeight || cleanImg.height;
  const minDim = Math.min(w, h);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) throw new Error('Canvasが利用できません');

  if (spots.length === 0) {
    return rawDiffBlob;
  }

  // Base layer is 100% clean image
  outCtx.drawImage(cleanImg, 0, 0, w, h);

  // Aligned rawDiff layer
  const alignedCanvas = document.createElement('canvas');
  alignedCanvas.width = w;
  alignedCanvas.height = h;
  const alignedCtx = alignedCanvas.getContext('2d');
  if (!alignedCtx) throw new Error('Canvasが利用できません');

  // Draw clean behind edges in case shift leaves a tiny border strip
  alignedCtx.drawImage(cleanImg, 0, 0, w, h);
  alignedCtx.drawImage(
    rawImg,
    -alignOffset.dx * w,
    -alignOffset.dy * h,
    w,
    h
  );

  // Reusable patch canvas for feathered radial alpha masking
  const patchCanvas = document.createElement('canvas');
  patchCanvas.width = w;
  patchCanvas.height = h;
  const patchCtx = patchCanvas.getContext('2d');
  if (!patchCtx) throw new Error('Canvasが利用できません');

  for (const spot of spots) {
    const cx = spot.x * w;
    const cy = spot.y * h;
    const outerR = Math.max(24, spot.radius * minDim * 1.45);
    const innerR = outerR * 0.58;

    patchCtx.clearRect(0, 0, w, h);
    patchCtx.globalCompositeOperation = 'source-over';
    patchCtx.drawImage(alignedCanvas, 0, 0);

    patchCtx.globalCompositeOperation = 'destination-in';
    const grad = patchCtx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.7, 'rgba(0,0,0,0.92)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    patchCtx.fillStyle = grad;
    patchCtx.beginPath();
    patchCtx.arc(cx, cy, outerR + 2, 0, Math.PI * 2);
    patchCtx.fill();

    outCtx.drawImage(patchCanvas, 0, 0);
  }

  return canvasToBlob(outCanvas, 'image/webp', 0.92);
}
