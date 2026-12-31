import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  keyboardHeight,
  setKeyboard,
  useKeyboard,
  watchKeyboard,
} from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const html = document.documentElement;

const view = Object.assign(new EventTarget(), {
  height: 852,
  offsetTop: 0,
});

const shell = (name: string, keyboardHeight?: number) =>
  dispatchEvent(Object.assign(new Event(name), { keyboardHeight }));

const pageAt = (height: number, width = innerWidth) => {
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height);
  dispatchEvent(new Event('resize'));
};

const onTouch = () =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(pointer: coarse)',
  }));

const typing = () => {
  const field = document.createElement('input');
  document.body.append(field);
  field.focus();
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
  document.body.replaceChildren();
  html.removeAttribute('style');
  vi.useRealTimers();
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

  it('makes no room in a browser, which moves the page itself', () => {
    onTouch();
    typing();
    stop = watchKeyboard();
    Object.assign(view, { height: 516, offsetTop: 100 });
    view.dispatchEvent(new Event('resize'));
    view.dispatchEvent(new Event('scroll'));
    expect(keyboardHeight()).toBe(0);
    expect(html.hasAttribute('data-keyboard-open')).toBe(false);
  });

  it('is up and covers nothing in a page made shorter for it, such as a frame', () => {
    onTouch();
    typing();
    stop = watchKeyboard();
    pageAt(516);
    expect(html.hasAttribute('data-keyboard-open')).toBe(true);
    expect(html.style.getPropertyValue('--keyboard-height')).toBe('0px');
    pageAt(852);
    expect(html.hasAttribute('data-keyboard-open')).toBe(false);
  });

  it('is not up when the phone is turned', () => {
    onTouch();
    typing();
    stop = watchKeyboard();
    pageAt(393, 852);
    expect(html.hasAttribute('data-keyboard-open')).toBe(false);
  });

  it('trusts the shell once it has spoken, so a web view the shell resizes never cancels it', () => {
    stop = watchKeyboard();
    shell('keyboardWillShow', 300);
    pageAt(552);
    expect(html.style.getPropertyValue('--keyboard-height')).toBe('300px');
  });

  it('stops when asked', () => {
    watchKeyboard()();
    shell('keyboardWillShow', 336);
    expect(html.hasAttribute('data-keyboard-open')).toBe(false);
  });
});

it('makes what rides the keyboard glide up with it, and down again', () => {
  const box = document.createElement('div');
  box.toggleAttribute('data-keyboard-rides', true);
  const animate = vi.fn();
  Object.assign(box, {
    animate,
    getBoundingClientRect: () => ({
      top: 700 - keyboardHeight(),
    }),
  });
  document.body.append(box);
  stop = watchKeyboard();
  shell('keyboardWillShow', 336);
  shell('keyboardWillHide');
  expect(animate.mock.calls.map(([frames]) => frames[0].transform)).toEqual([
    'translateY(336px)',
    'translateY(-336px)',
  ]);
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
