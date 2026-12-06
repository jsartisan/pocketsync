import { describe, expect, it } from 'vitest';

import {
  constrainPan,
  panBy,
  stepZoom,
  wheelScale,
  ZOOM_FIT,
  ZOOM_MAX,
  ZOOM_MIN,
  zoomTo,
} from '../image-zoom';

const bounds = {
  media: { width: 400, height: 300 },
  viewport: { width: 400, height: 300 },
};

describe('zoomTo', () => {
  it('keeps the media point under the focus fixed', () => {
    const zoomed = zoomTo(ZOOM_FIT, 2, { x: 100, y: 50 }, bounds);
    expect(zoomed.scale).toBe(2);
    expect(zoomed.x).toBe(-100);
    expect(zoomed.y).toBe(-50);
  });

  it('clamps the scale to the allowed range', () => {
    expect(zoomTo(ZOOM_FIT, 50, { x: 0, y: 0 }, bounds).scale).toBe(ZOOM_MAX);
    expect(zoomTo(ZOOM_FIT, 0.1, { x: 0, y: 0 }, bounds)).toEqual(ZOOM_FIT);
  });

  it('never leaves a gap at an edge', () => {
    const zoomed = zoomTo(ZOOM_FIT, 2, { x: 200, y: 150 }, bounds);
    expect(zoomed).toEqual({ scale: 2, x: -200, y: -150 });
  });
});

describe('constrainPan / panBy', () => {
  it('recenters while the media still fits the frame', () => {
    expect(constrainPan({ scale: 1, x: 40, y: -20 }, bounds)).toEqual(ZOOM_FIT);
  });

  it('limits a pan to the overflow on each axis', () => {
    const zoomed = { scale: 2, x: 0, y: 0 };
    expect(panBy(zoomed, 500, -500, bounds)).toEqual({
      scale: 2,
      x: 200,
      y: -150,
    });
    expect(panBy(zoomed, -30, 10, bounds)).toEqual({ scale: 2, x: -30, y: 10 });
  });
});

describe('stepZoom', () => {
  it('walks the discrete steps and stops at the ends', () => {
    expect(stepZoom(1, 1)).toBe(1.5);
    expect(stepZoom(1.7, 1)).toBe(2);
    expect(stepZoom(1.7, -1)).toBe(1.5);
    expect(stepZoom(ZOOM_MAX, 1)).toBe(ZOOM_MAX);
    expect(stepZoom(ZOOM_MIN, -1)).toBe(ZOOM_MIN);
  });
});

describe('wheelScale', () => {
  it('zooms in on scroll up and out on scroll down, within range', () => {
    expect(wheelScale(2, -100, false)).toBeGreaterThan(2);
    expect(wheelScale(2, 100, false)).toBeLessThan(2);
    expect(wheelScale(1, 100, false)).toBe(ZOOM_MIN);
    expect(wheelScale(ZOOM_MAX, -100, false)).toBe(ZOOM_MAX);
  });

  it('treats a pinch delta as a larger change than a wheel notch', () => {
    expect(wheelScale(2, -10, true)).toBeGreaterThan(wheelScale(2, -10, false));
  });
});
