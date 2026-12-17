import { describe, expect, it } from 'vitest';
import { containerDimensions, frameSize } from '../frameSize';

const BOX = { width: 1000, height: 700 };

describe('frameSize', () => {
  it('is the Width control, with the app setting the height, inline', () => {
    expect(frameSize('inline', 720, BOX)).toEqual({
      width: 720,
      maxHeight: 2000,
    });
  });

  it('fills the stage in fullscreen', () => {
    expect(frameSize('fullscreen', 720, BOX)).toEqual({
      width: 1000,
      height: 700,
    });
  });

  it('is a fixed narrow, capped window in pip, whatever the Width control says', () => {
    expect(frameSize('pip', 720, BOX)).toEqual({ width: 360, maxHeight: 480 });
  });
});

describe('containerDimensions', () => {
  it('reports the iframe the app really gets, per mode', () => {
    expect(containerDimensions(frameSize('inline', 720, BOX))).toEqual({
      width: 720,
      maxHeight: 2000,
    });
    expect(containerDimensions(frameSize('fullscreen', 720, BOX))).toEqual({
      width: 1000,
      height: 700,
    });
    expect(containerDimensions(frameSize('pip', 720, BOX))).toEqual({
      width: 360,
      maxHeight: 480,
    });
  });
});
