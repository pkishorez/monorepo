import { zeroInsets } from '@kestack/connect-host-contract';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { applyPage, prepareDocument } from '../shared/index.ts';

const root = document.documentElement;

const system = (scheme: 'light' | 'dark') =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes(scheme),
  }));

const page = (theme: 'light' | 'dark', themeName?: string) => ({
  insets: { top: 0, right: 0, bottom: 34, left: 0 },
  screen: zeroInsets,
  theme,
  ...(themeName === undefined ? {} : { themeName }),
  version: null,
  installed: null,
});

beforeEach(() => {
  localStorage.clear();
  document.title = '';
});

afterEach(() => {
  vi.unstubAllGlobals();
  root.removeAttribute('style');
  root.removeAttribute('data-ui-theme');
  root.removeAttribute('data-framed');
});

it('shows the system’s theme before the Host tells its own, and names the page', () => {
  system('dark');
  prepareDocument('Todos');
  expect(root.getAttribute('data-ui-theme')).toBe('dark');
  expect(root.style.colorScheme).toBe('dark');
  expect(root.hasAttribute('data-framed')).toBe(false);
  expect(document.title).toBe('Todos');
});

it('starts in a sandboxed frame, where reading storage throws, on the system’s theme', () => {
  system('light');
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('The document is sandboxed', 'SecurityError');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('The document is sandboxed', 'SecurityError');
  });
  vi.stubGlobal('parent', {});
  expect(() => prepareDocument('Todos')).not.toThrow();
  expect(root.getAttribute('data-ui-theme')).toBe('light');
  expect(() => applyPage(page('dark'))).not.toThrow();
  expect(root.getAttribute('data-ui-theme')).toBe('dark');
  vi.restoreAllMocks();
});

it('marks a framed page and keeps no room for the screen’s edges until the Host tells its own', () => {
  system('light');
  vi.stubGlobal('parent', {});
  prepareDocument('Todos');
  expect(root.hasAttribute('data-framed')).toBe(true);
  expect(root.style.getPropertyValue('--safe-bottom')).toBe('0px');
  applyPage(page('light'));
  expect(root.style.getPropertyValue('--safe-bottom')).toBe('34px');
});

it('follows the Host’s theme, by name when the kit has it and it matches the Host’s light or dark', () => {
  system('dark');
  prepareDocument('Todos');
  applyPage(page('light'));
  expect(root.getAttribute('data-ui-theme')).toBe('light');
  expect(root.style.colorScheme).toBe('light');
  applyPage(page('light', 'paper'));
  expect(root.getAttribute('data-ui-theme')).toBe('paper');
  applyPage(page('dark', 'midnight'));
  expect(root.getAttribute('data-ui-theme')).toBe('midnight');
  expect(root.style.colorScheme).toBe('dark');
  applyPage(page('light', 'midnight'));
  expect(root.getAttribute('data-ui-theme')).toBe('light');
  applyPage(page('dark', 'a-theme-from-a-newer-hub'));
  expect(root.getAttribute('data-ui-theme')).toBe('dark');
});

it('starts again on the theme the Host told last, where the page keeps anything', () => {
  system('dark');
  applyPage(page('light', 'paper'));
  root.removeAttribute('data-ui-theme');
  prepareDocument('Todos');
  expect(root.getAttribute('data-ui-theme')).toBe('paper');
});

it('takes how far the keyboard reaches into the frame from the Host, and none once the Host stops saying', () => {
  const root = document.documentElement;
  applyPage({ ...page('light'), keyboard: 336 });
  expect(root.style.getPropertyValue('--keyboard-height')).toBe('336px');
  expect(root.hasAttribute('data-keyboard-open')).toBe(true);
  applyPage(page('light'));
  expect(root.style.getPropertyValue('--keyboard-height')).toBe('0px');
  expect(root.hasAttribute('data-keyboard-open')).toBe(false);
});
