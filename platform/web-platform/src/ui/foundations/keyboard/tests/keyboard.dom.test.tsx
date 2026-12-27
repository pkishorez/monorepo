import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setKeyboard, useKeyboard, watchKeyboard } from '../keyboard.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const html = document.documentElement;

const view = Object.assign(new EventTarget(), { height: 852, offsetTop: 0 });

const shell = (name: string, keyboardHeight?: number) =>
  dispatchEvent(Object.assign(new Event(name), { keyboardHeight }));

const viewAt = (height: number, offsetTop = 0) => {
  Object.assign(view, { height, offsetTop });
  view.dispatchEvent(new Event('resize'));
};

let stop = () => undefined as void;

beforeEach(() => {
  vi.stubGlobal('visualViewport', view);
  vi.stubGlobal('innerHeight', 852);
  Object.assign(view, { height: 852, offsetTop: 0 });
  setKeyboard(0);
});

afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

describe('the keyboard on <html>', () => {
  it('is its height and an open mark while it is up, and nothing once it is down', () => {
    setKeyboard(336);
    expect(html.style.getPropertyValue('--keyboard-height')).toBe('336px');
    expect(html.hasAttribute('data-keyboard-open')).toBe(true);
    setKeyboard(0);
    expect(html.style.getPropertyValue('--keyboard-height')).toBe('0px');
    expect(html.hasAttribute('data-keyboard-open')).toBe(false);
  });
});

describe('watching the keyboard', () => {
  it('takes the height the app’s shell gives as the keyboard starts to rise, and none as it starts to fall', () => {
    stop = watchKeyboard();
    shell('keyboardWillShow', 336);
    expect(html.style.getPropertyValue('--keyboard-height')).toBe('336px');
    shell('keyboardWillHide');
    expect(html.style.getPropertyValue('--keyboard-height')).toBe('0px');
  });

  it('in a browser, measures what the visual viewport no longer shows, a scrolled page included', () => {
    stop = watchKeyboard();
    viewAt(516);
    expect(html.style.getPropertyValue('--keyboard-height')).toBe('336px');
    viewAt(516, 100);
    expect(html.style.getPropertyValue('--keyboard-height')).toBe('236px');
    viewAt(852);
    expect(html.style.getPropertyValue('--keyboard-height')).toBe('0px');
  });

  it('is up and covers nothing in a browser that shrinks the page for it', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const field = document.createElement('input');
    document.body.append(field);
    field.focus();
    stop = watchKeyboard();
    vi.stubGlobal('innerHeight', 516);
    viewAt(516);
    expect(html.hasAttribute('data-keyboard-open')).toBe(true);
    expect(html.style.getPropertyValue('--keyboard-height')).toBe('0px');
    vi.stubGlobal('innerHeight', 852);
    viewAt(852);
    expect(html.hasAttribute('data-keyboard-open')).toBe(false);
    field.remove();
  });

  it('is up in a frame that shrinks for it', () => {
    vi.stubGlobal('parent', {});
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const field = document.createElement('input');
    document.body.append(field);
    field.focus();
    stop = watchKeyboard();
    vi.stubGlobal('innerHeight', 516);
    viewAt(516);
    expect(html.hasAttribute('data-keyboard-open')).toBe(true);
    expect(html.style.getPropertyValue('--keyboard-height')).toBe('0px');
    field.remove();
  });

  it('covers nothing once the page has shrunk, even when the page shrinks last', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const field = document.createElement('input');
    document.body.append(field);
    field.focus();
    stop = watchKeyboard();
    viewAt(516);
    expect(html.style.getPropertyValue('--keyboard-height')).toBe('336px');
    vi.stubGlobal('innerHeight', 516);
    dispatchEvent(new Event('resize'));
    expect(html.style.getPropertyValue('--keyboard-height')).toBe('0px');
    expect(html.hasAttribute('data-keyboard-open')).toBe(true);
    field.remove();
  });

  it('trusts the shell once it has spoken, so a web view the shell resizes never cancels it', () => {
    stop = watchKeyboard();
    shell('keyboardWillShow', 300);
    vi.stubGlobal('innerHeight', 552);
    viewAt(552);
    expect(html.style.getPropertyValue('--keyboard-height')).toBe('300px');
  });

  it('stops when asked', () => {
    watchKeyboard()();
    shell('keyboardWillShow', 336);
    expect(html.hasAttribute('data-keyboard-open')).toBe(false);
  });
});

function Shown() {
  const { open, height } = useKeyboard();
  return <p>{open ? `up, ${height}` : 'down'}</p>;
}

describe('useKeyboard', () => {
  it('says whether the keyboard is up, and how much it covers', () => {
    const host = document.createElement('div');
    const root = createRoot(host);
    act(() => root.render(<Shown />));
    expect(host.textContent).toBe('down');
    act(() => setKeyboard(336));
    expect(host.textContent).toBe('up, 336');
    act(() => setKeyboard(0));
    expect(host.textContent).toBe('down');
    act(() => root.unmount());
  });
});
