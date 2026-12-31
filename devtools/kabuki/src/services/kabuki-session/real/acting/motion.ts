export interface Point {
  readonly x: number;
  readonly y: number;
}

export type Styles = Partial<CSSStyleDeclaration>;

export const PLACED: Styles = {
  position: 'absolute',
  left: '0',
  top: '0',
  boxSizing: 'border-box',
  opacity: '0',
};

export const clamp = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));

export const share = (passed: number, whole: number) =>
  clamp(passed / whole, 0, 1);

export const settling = (at: number) => 1 - (1 - at) ** 3;

export const gliding = (at: number) => at ** 3 * (10 - 15 * at + 6 * at * at);

export const sinking = (at: number) =>
  at < 0.5 ? 2 * at * at : 1 - 2 * (1 - at) ** 2;

export const isStill = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches;

export const styler = (element: HTMLElement) => {
  let last = '';
  return (styles: Styles) => {
    const next = JSON.stringify(styles);
    if (next === last) return;
    last = next;
    Object.assign(element.style, styles);
  };
};

export const easer = (value: number) => ({
  value,
  to(target: number, passed: number, takes: number) {
    this.value += (target - this.value) * (1 - Math.exp((-passed * 3) / takes));
    if (Math.abs(target - this.value) < 0.001) this.value = target;
    return this.value;
  },
});
