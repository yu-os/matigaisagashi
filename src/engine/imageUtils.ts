/**
 * Utilities for reading, compressing, and converting image Blobs/DataURLs.
 */

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('画像の読み込みに失敗しました'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('画像の読み込みエラー'));
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('不正なDataURL形式です');
  }
  const header = dataUrl.slice(0, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  const mimeMatch = /data:([^;]+)(;base64)?/i.exec(header);
  const mime = mimeMatch?.[1] ?? 'image/png';
  const isBase64 = Boolean(mimeMatch?.[2]);

  if (!isBase64) {
    const decoded = decodeURIComponent(body);
    return new Blob([decoded], { type: mime });
  }

  const binStr = atob(body);
  const len = binStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('画像のデコードに失敗しました'));
    };
    img.src = url;
  });
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType = 'image/webp',
  quality = 0.9
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          // Fallback to PNG if webp unsupported
          canvas.toBlob((pngBlob) => {
            if (pngBlob) resolve(pngBlob);
            else reject(new Error('画像の書き出しに失敗しました'));
          }, 'image/png');
        }
      },
      mimeType,
      quality
    );
  });
}

/**
 * Scales down overly large camera/AI images so IndexedDB stays fast and compact,
 * while preserving exact aspect ratio.
 */
export async function compressImageFile(file: Blob, maxEdge = 1600): Promise<Blob> {
  const img = await loadImageFromBlob(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('画像サイズが読み取れませんでした');
  }

  const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvasが利用できません');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  return canvasToBlob(canvas, 'image/webp', 0.9);
}

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Pure pixel-buffer analyzer that trims uniform outer borders and finds the
 * vertical center divider of a side-by-side spot-the-difference image.
 */
export function findSideBySideCropRects(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  splitShiftPct = 0
): { leftRect: CropRect; rightRect: CropRect } {
  // Reference outer border color from top-left pixel
  const bgR = rgba[0];
  const bgG = rgba[1];
  const bgB = rgba[2];

  const isUniformRow = (y: number): boolean => {
    let diffSum = 0;
    let count = 0;
    for (let x = 0; x < width; x += 2) {
      const p = (y * width + x) * 4;
      diffSum +=
        Math.abs(rgba[p] - bgR) +
        Math.abs(rgba[p + 1] - bgG) +
        Math.abs(rgba[p + 2] - bgB);
      count++;
    }
    return count > 0 && diffSum / count < 18;
  };

  const isUniformCol = (x: number, yStart: number, yEnd: number): boolean => {
    let diffSum = 0;
    let count = 0;
    for (let y = yStart; y < yEnd; y += 2) {
      const p = (y * width + x) * 4;
      diffSum +=
        Math.abs(rgba[p] - bgR) +
        Math.abs(rgba[p + 1] - bgG) +
        Math.abs(rgba[p + 2] - bgB);
      count++;
    }
    return count > 0 && diffSum / count < 18;
  };

  const maxTrimY = Math.floor(height * 0.1);
  const maxTrimX = Math.floor(width * 0.1);

  let top = 0;
  while (top < maxTrimY && isUniformRow(top)) top++;
  let bottom = height - 1;
  while (bottom > height - 1 - maxTrimY && isUniformRow(bottom)) bottom--;

  let left = 0;
  while (left < maxTrimX && isUniformCol(left, top, bottom + 1)) left++;
  let right = width - 1;
  while (right > width - 1 - maxTrimX && isUniformCol(right, top, bottom + 1)) right--;

  const contentW = Math.max(4, right - left + 1);
  const contentH = Math.max(4, bottom - top + 1);

  // Scan center band [44% .. 56%] for a uniform vertical divider strip (white/black/solid)
  const shiftPx = Math.round((splitShiftPct / 100) * contentW);
  const bandStart = Math.max(left + 2, left + Math.floor(contentW * 0.44) + shiftPx);
  const bandEnd = Math.min(right - 2, left + Math.ceil(contentW * 0.56) + shiftPx);

  const colLowVar: boolean[] = new Array(width).fill(false);
  for (let x = bandStart; x <= bandEnd; x++) {
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let n = 0;
    for (let y = top; y <= bottom; y += 2) {
      const p = (y * width + x) * 4;
      rSum += rgba[p];
      gSum += rgba[p + 1];
      bSum += rgba[p + 2];
      n++;
    }
    const mr = rSum / Math.max(1, n);
    const mg = gSum / Math.max(1, n);
    const mb = bSum / Math.max(1, n);
    let mad = 0;
    for (let y = top; y <= bottom; y += 2) {
      const p = (y * width + x) * 4;
      mad +=
        Math.abs(rgba[p] - mr) +
        Math.abs(rgba[p + 1] - mg) +
        Math.abs(rgba[p + 2] - mb);
    }
    if (mad / Math.max(1, n) < 14) {
      colLowVar[x] = true;
    }
  }

  // Pick contiguous divider run closest to the center
  const centerTarget = left + contentW / 2 + shiftPx;
  let bestRunStart = -1;
  let bestRunEnd = -1;
  let bestRunDist = Number.POSITIVE_INFINITY;

  let x = bandStart;
  while (x <= bandEnd) {
    if (!colLowVar[x]) {
      x++;
      continue;
    }
    const s = x;
    while (x <= bandEnd && colLowVar[x]) x++;
    const e = x - 1;
    const mid = (s + e) / 2;
    const dist = Math.abs(mid - centerTarget);
    if (dist < bestRunDist) {
      bestRunDist = dist;
      bestRunStart = s;
      bestRunEnd = e;
    }
  }

  let leftEnd: number;
  let rightStart: number;
  if (bestRunStart !== -1) {
    leftEnd = Math.max(left + 1, bestRunStart - 1);
    rightStart = Math.min(right - 1, bestRunEnd + 1);
  } else {
    const mid = Math.max(left + 2, Math.min(right - 2, Math.round(centerTarget)));
    leftEnd = mid - 1;
    rightStart = mid;
  }

  const leftW = Math.max(2, leftEnd - left + 1);
  const rightW = Math.max(2, right - rightStart + 1);
  const panelW = Math.min(leftW, rightW);

  return {
    leftRect: { x: left, y: top, w: panelW, h: contentH },
    rightRect: { x: rightStart, y: top, w: panelW, h: contentH },
  };
}

/**
 * Splits a single side-by-side spot-the-difference image into two matched Blobs.
 */
export async function splitSideBySideImage(
  file: Blob,
  splitShiftPct = 0,
  maxEdge = 1600
): Promise<{ cleanBlob: Blob; diffBlob: Blob }> {
  const img = await loadImageFromBlob(file);
  const fullW = img.naturalWidth || img.width;
  const fullH = img.naturalHeight || img.height;
  if (!fullW || !fullH) {
    throw new Error('画像サイズが読み取れませんでした');
  }

  // Analyze borders/divider on a fast downscaled canvas
  const anaScale = Math.min(1, 480 / Math.max(fullW, fullH));
  const anaW = Math.max(32, Math.round(fullW * anaScale));
  const anaH = Math.max(32, Math.round(fullH * anaScale));

  const anaCanvas = document.createElement('canvas');
  anaCanvas.width = anaW;
  anaCanvas.height = anaH;
  const anaCtx = anaCanvas.getContext('2d');
  if (!anaCtx) throw new Error('Canvasが利用できません');
  anaCtx.drawImage(img, 0, 0, anaW, anaH);
  const rgba = anaCtx.getImageData(0, 0, anaW, anaH).data;

  const { leftRect, rightRect } = findSideBySideCropRects(
    rgba,
    anaW,
    anaH,
    splitShiftPct
  );

  const scaleX = fullW / anaW;
  const scaleY = fullH / anaH;

  const cropToBlob = async (rect: CropRect): Promise<Blob> => {
    const sx = Math.max(0, Math.round(rect.x * scaleX));
    const sy = Math.max(0, Math.round(rect.y * scaleY));
    const sw = Math.max(1, Math.min(fullW - sx, Math.round(rect.w * scaleX)));
    const sh = Math.max(1, Math.min(fullH - sy, Math.round(rect.h * scaleY)));

    const outScale = Math.min(1, maxEdge / Math.max(sw, sh));
    const outW = Math.max(1, Math.round(sw * outScale));
    const outH = Math.max(1, Math.round(sh * outScale));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvasが利用できません');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
    return canvasToBlob(canvas, 'image/webp', 0.92);
  };

  const [cleanBlob, diffBlob] = await Promise.all([
    cropToBlob(leftRect),
    cropToBlob(rightRect),
  ]);

  return { cleanBlob, diffBlob };
}
