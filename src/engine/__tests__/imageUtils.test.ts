import { describe, expect, it } from 'vitest';
import { findSideBySideCropRects } from '../imageUtils';

describe('findSideBySideCropRects', () => {
  it('trims outer white borders and splits cleanly around a center white divider', () => {
    const w = 220;
    const h = 110;
    const buf = new Uint8ClampedArray(w * h * 4);
    // Fill entire canvas white
    buf.fill(255);

    const paintRect = (x0: number, y0: number, x1: number, y1: number) => {
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const p = (y * w + x) * 4;
          // Non-uniform colorful illustration pixels
          buf[p] = (x * 7 + y * 3) % 200;
          buf[p + 1] = 120 + ((y * 5) % 100);
          buf[p + 2] = 90 + ((x * 3) % 110);
          buf[p + 3] = 255;
        }
      }
    };

    // 10px outer white border on all sides + 8px center white divider [106..113]
    paintRect(10, 10, 106, 100);
    paintRect(114, 10, 210, 100);

    const { leftRect, rightRect } = findSideBySideCropRects(buf, w, h, 0);

    expect(leftRect.y).toBe(10);
    expect(leftRect.h).toBe(90);
    expect(leftRect.x).toBe(10);
    expect(leftRect.w).toBe(96);

    expect(rightRect.y).toBe(10);
    expect(rightRect.h).toBe(90);
    expect(rightRect.x).toBe(114);
    expect(rightRect.w).toBe(96);
  });
});
