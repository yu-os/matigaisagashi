import { describe, expect, it } from 'vitest';
import {
  detectDifferencesFromBuffers,
  estimateAlignmentFromBuffers,
} from '../diffDetector';

function makeImageBuffer(w: number, h: number, bg: [number, number, number] = [245, 240, 230]) {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    buf[i * 4] = bg[0];
    buf[i * 4 + 1] = bg[1];
    buf[i * 4 + 2] = bg[2];
    buf[i * 4 + 3] = 255;
  }
  return buf;
}

function drawCircle(
  buf: Uint8ClampedArray,
  w: number,
  h: number,
  cx: number,
  cy: number,
  r: number,
  color: [number, number, number]
) {
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, Math.ceil(cy + r)); y++) {
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, Math.ceil(cx + r)); x++) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) {
        const p = (y * w + x) * 4;
        buf[p] = color[0];
        buf[p + 1] = color[1];
        buf[p + 2] = color[2];
      }
    }
  }
}

describe('diffDetector pure buffer engine', () => {
  it('returns 0 spots for identical images', () => {
    const w = 160;
    const h = 120;
    const a = makeImageBuffer(w, h);
    drawCircle(a, w, h, 80, 60, 15, [255, 100, 80]);
    const b = new Uint8ClampedArray(a);

    const res = detectDifferencesFromBuffers(a, b, w, h, {
      sensitivity: 'medium',
      maxSpots: 6,
    });
    expect(res.spots).toHaveLength(0);
    expect(res.alignOffset.dx).toBe(0);
    expect(res.alignOffset.dy).toBe(0);
  });

  it('detects 5 distinct synthetic spot differences accurately', () => {
    const w = 240;
    const h = 180;
    const a = makeImageBuffer(w, h);
    // Shared background landmark
    drawCircle(a, w, h, 120, 90, 26, [110, 195, 130]);

    const b = new Uint8ClampedArray(a);
    const targets: Array<[number, number]> = [
      [42, 36],
      [196, 38],
      [46, 142],
      [198, 140],
      [120, 34],
    ];
    for (const [cx, cy] of targets) {
      drawCircle(b, w, h, cx, cy, 10, [255, 65, 65]);
    }

    const res = detectDifferencesFromBuffers(a, b, w, h, {
      sensitivity: 'medium',
      maxSpots: 6,
    });

    expect(res.spots).toHaveLength(5);

    // Every target should be matched by a detected spot near its normalized coords
    for (const [cx, cy] of targets) {
      const nx = cx / w;
      const ny = cy / h;
      const found = res.spots.some((s) => Math.hypot(s.x - nx, s.y - ny) < 0.05);
      expect(found).toBe(true);
    }
  });

  it('estimates translational shift and suppresses false edge diffs', () => {
    const w = 160;
    const h = 120;
    const a = makeImageBuffer(w, h);
    // Rich shared structures so alignment locks on strongly
    drawCircle(a, w, h, 55, 55, 18, [80, 150, 230]);
    drawCircle(a, w, h, 110, 70, 20, [90, 190, 110]);

    // Shift image B right by +3px and add 1 true difference at (30, 95)
    const b = makeImageBuffer(w, h);
    drawCircle(b, w, h, 58, 55, 18, [80, 150, 230]);
    drawCircle(b, w, h, 113, 70, 20, [90, 190, 110]);
    drawCircle(b, w, h, 33, 95, 8, [255, 60, 90]);

    const align = estimateAlignmentFromBuffers(a, b, w, h, 8);
    expect(Math.round(align.dx * w)).toBe(3);
    expect(Math.round(align.dy * h)).toBe(0);

    const res = detectDifferencesFromBuffers(a, b, w, h, {
      sensitivity: 'medium',
      maxSpots: 5,
    });
    expect(res.spots).toHaveLength(1);
    expect(Math.hypot(res.spots[0].x - 30 / w, res.spots[0].y - 95 / h)).toBeLessThan(0.06);
  });

  it('merges nearby sub-blobs belonging to the same object', () => {
    const w = 200;
    const h = 150;
    const a = makeImageBuffer(w, h);
    const b = new Uint8ClampedArray(a);
    // Two very close dots (6px apart) -> should merge into 1 spot
    drawCircle(b, w, h, 96, 75, 5, [255, 70, 70]);
    drawCircle(b, w, h, 105, 75, 5, [255, 70, 70]);

    const res = detectDifferencesFromBuffers(a, b, w, h, {
      sensitivity: 'medium',
      maxSpots: 5,
    });
    expect(res.spots).toHaveLength(1);
  });

  it('detects 5 differences cleanly despite global color-temperature shift and mild texture noise', () => {
    const w = 240;
    const h = 180;
    const a = makeImageBuffer(w, h, [220, 215, 200]);
    drawCircle(a, w, h, 120, 90, 28, [100, 185, 130]);

    const b = new Uint8ClampedArray(a);
    // Simulate subtle AI global warmth shift (+10 R, +6 G, -4 B) and mild pixel jitter
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        const jitter = ((x * 13 + y * 7) % 9) - 4;
        b[p] = Math.max(0, Math.min(255, b[p] + 10 + jitter));
        b[p + 1] = Math.max(0, Math.min(255, b[p + 1] + 6 - jitter));
        b[p + 2] = Math.max(0, Math.min(255, b[p + 2] - 4 + jitter));
      }
    }

    const targets: Array<[number, number]> = [
      [40, 35],
      [198, 36],
      [44, 144],
      [196, 142],
      [120, 34],
    ];
    for (const [cx, cy] of targets) {
      drawCircle(b, w, h, cx, cy, 11, [240, 60, 70]);
    }

    const res = detectDifferencesFromBuffers(a, b, w, h, {
      sensitivity: 'medium',
      maxSpots: 6,
    });
    expect(res.spots).toHaveLength(5);
    for (const [cx, cy] of targets) {
      const nx = cx / w;
      const ny = cy / h;
      expect(res.spots.some((s) => Math.hypot(s.x - nx, s.y - ny) < 0.05)).toBe(true);
    }
  });

  it('ignores AI outline wobble / local 2px shifts and detects only the 5 genuine differences', () => {
    const w = 240;
    const h = 180;
    const a = makeImageBuffer(w, h, [235, 242, 250]);
    const b = makeImageBuffer(w, h, [235, 242, 250]);

    // Draw bold dark structural outlines across the scene, locally shifted by +-2px in B
    for (let x = 20; x < 220; x++) {
      const yA = 90 + Math.round(Math.sin(x / 18) * 14);
      const yB = yA + (x < 120 ? 2 : -2); // Opposite local shifts (cannot be fixed by global translation!)
      for (let t = -1; t <= 1; t++) {
        const pA = ((yA + t) * w + x) * 4;
        a[pA] = 35;
        a[pA + 1] = 28;
        a[pA + 2] = 24;
        const pB = ((yB + t) * w + x) * 4;
        b[pB] = 35;
        b[pB + 1] = 28;
        b[pB + 2] = 24;
      }
    }

    // Add 5 genuine object differences far from edges
    const targets: Array<[number, number]> = [
      [44, 40],
      [196, 40],
      [46, 142],
      [194, 142],
      [120, 42],
    ];
    for (const [cx, cy] of targets) {
      drawCircle(b, w, h, cx, cy, 11, [245, 70, 80]);
    }

    const res = detectDifferencesFromBuffers(a, b, w, h, {
      sensitivity: 'medium',
      maxSpots: 5,
    });
    expect(res.spots).toHaveLength(5);
    for (const [cx, cy] of targets) {
      const nx = cx / w;
      const ny = cy / h;
      expect(res.spots.some((s) => Math.hypot(s.x - nx, s.y - ny) < 0.06)).toBe(true);
    }
  });
});
