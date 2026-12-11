import { shapeOf } from './shapes/index.ts';
import type { ShapeName } from './shapes/index.ts';

export type Side = 'left' | 'right' | 'center';

export type Chapter = {
  readonly shape: ShapeName;
  readonly side: Side;
  readonly middle: number;
};

const sideOf = (value: string | undefined): Side =>
  value === 'left' || value === 'right' ? value : 'center';

export function measure(): Chapter[] {
  const found = [
    ...document.querySelectorAll<HTMLElement>('[data-field-shape]'),
  ];
  const chapters = found.map((el) => {
    const words = el.querySelector<HTMLElement>('[data-field-words]') ?? el;
    const box = words.getBoundingClientRect();
    return {
      shape: shapeOf(el.dataset.fieldShape),
      side: sideOf(el.dataset.fieldSide),
      middle: box.top + window.scrollY + box.height / 2,
    };
  });
  return chapters.length > 0
    ? chapters
    : [{ shape: 'hero', side: 'center', middle: window.innerHeight / 2 }];
}

export function storyEnd(): number | null {
  const end = document.querySelector<HTMLElement>('[data-field-end]');
  return end ? end.getBoundingClientRect().top + window.scrollY : null;
}

export function storyStart(): number | null {
  const first = document.querySelector<HTMLElement>('[data-field-words]');
  return first ? first.getBoundingClientRect().top + window.scrollY : null;
}
