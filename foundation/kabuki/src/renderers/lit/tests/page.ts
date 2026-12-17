import { nothing, render } from 'lit-html';
import { Directive } from 'lit-html/directive.js';
import type { Drawn } from '../../tests/renderer.ts';
import { takeOver } from '../start/boot.ts';

const beforeAnyHtmlWasDrawn = Object.getOwnPropertyDescriptors(
  Directive.prototype,
);

export const asInBrowser = (): void => {
  Object.defineProperties(Directive.prototype, beforeAnyHtmlWasDrawn);
};

export const mount = (host: HTMLElement, node: unknown): Drawn<unknown> => {
  asInBrowser();
  render(node, host);
  return {
    redraw: (next) => void render(next, host),
    unmount: () => void render(nothing, host),
  };
};

export const hydrate = (host: HTMLElement, node: unknown): Drawn<unknown> => {
  asInBrowser();
  return takeOver(host, node);
};

export const flush = async (work?: () => unknown): Promise<void> => {
  await work?.();
  await new Promise((done) => setTimeout(done, 0));
};
