import * as THREE from 'three';

const TALL = 128;
const SIZE = 96;

const FONTS = {
  words: {
    font: `500 ${SIZE}px "Inter Variable", Inter, system-ui, sans-serif`,
    tracking: '-1.5px',
  },
  title: {
    font: `650 ${SIZE}px "Inter Variable", Inter, system-ui, sans-serif`,
    tracking: '-3px',
  },
  code: {
    font: `500 ${SIZE}px "JetBrains Mono Variable", ui-monospace, monospace`,
    tracking: '0px',
  },
};

export const LETTER_ROOM = TALL / SIZE;

export const letters = (text: string, as: keyof typeof FONTS) => {
  const { font, tracking } = FONTS[as];
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('This browser gives no 2D canvas');
  pen.font = font;
  pen.letterSpacing = tracking;
  canvas.width = Math.ceil(pen.measureText(text).width) + 16;
  canvas.height = TALL;
  pen.font = font;
  pen.letterSpacing = tracking;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(text, canvas.width / 2, 66);
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 8;
  return { map, ratio: canvas.width / canvas.height };
};

export const loadFonts = async () => {
  await Promise.all(
    Object.values(FONTS).map(({ font }) => document.fonts.load(font)),
  );
};
