import type { Positions } from './selector.ts';

export const STORAGE = '@kestack/kabuki/routing:scroll';

export const read = (): Positions => {
  try {
    const saved: unknown = JSON.parse(
      globalThis.sessionStorage?.getItem(STORAGE) || '{}',
    );
    return saved && typeof saved === 'object' ? (saved as Positions) : {};
  } catch {
    return {};
  }
};

export const write = (positions: Positions) => {
  try {
    globalThis.sessionStorage?.setItem(STORAGE, JSON.stringify(positions));
  } catch {}
};
