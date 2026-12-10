import type { Frame } from './shape.ts';

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Rect extends Size {
  readonly x: number;
  readonly y: number;
}

export interface Placed {
  readonly mode: Frame['mode'];
  readonly window: Size;
  readonly crop: Rect;
  readonly cropped: boolean;
  readonly zoom: number;
  readonly stage: Size | null;
}

export const SIZE_MIN = 0.25;
export const SIZE_MAX = 2;

const ROOM: Size = { width: 1600, height: 1000 };
const SMALLEST: Size = { width: 80, height: 45 };

export const FRAME_SIZES: ReadonlyArray<Size & { readonly label: string }> = [
  { label: '1280 × 720', width: 1280, height: 720 },
  { label: '1600 × 900', width: 1600, height: 900 },
  { label: '1920 × 1080', width: 1920, height: 1080 },
];

export const FIRST_STAGE_SIZE: Size = { width: 1280, height: 720 };

const within = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), Math.max(low, high));

export const inPoints = (pixels: Size, ratio: number): Size => ({
  width: pixels.width / ratio,
  height: pixels.height / ratio,
});

export const clampCrop = (window: Size, crop: Rect): Rect => {
  const width = within(crop.width, SMALLEST.width, window.width);
  const height = within(crop.height, SMALLEST.height, window.height);
  return {
    width,
    height,
    x: within(crop.x, 0, window.width - width),
    y: within(crop.y, 0, window.height - height),
  };
};

export const placed = (window: Size, frame: Frame | undefined): Placed => {
  const whole = { x: 0, y: 0, ...window };
  if (frame?.mode !== 'window') {
    const fixed = frame?.width != null && frame.height != null;
    return {
      mode: 'frame',
      window,
      crop: whole,
      cropped: false,
      zoom: 1,
      stage: fixed ? { width: frame.width!, height: frame.height! } : null,
    };
  }
  const crop = frame.crop ? clampCrop(window, frame.crop) : whole;
  const zoom = within(
    frame.zoom ??
      Math.min(1, ROOM.width / window.width, ROOM.height / window.height),
    SIZE_MIN,
    SIZE_MAX,
  );
  return {
    mode: 'window',
    window,
    crop,
    cropped: crop.width < window.width - 1 || crop.height < window.height - 1,
    zoom,
    stage: {
      width: Math.round(crop.width * zoom),
      height: Math.round(crop.height * zoom),
    },
  };
};
