// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Avatar } from '../index.ts';
import type { AvatarProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const draw = (props: AvatarProps) => {
  act(() => root.render(<Avatar {...props} />));
  return host.querySelector<HTMLElement>('[data-slot=avatar]')!;
};

describe('Avatar', () => {
  it('shows the first letter of a name with no picture', () => {
    const avatar = draw({ name: ' ada lovelace' });
    expect(avatar.textContent).toBe('A');
    expect(avatar.querySelector('img')).toBeNull();
    expect(avatar.getAttribute('aria-hidden')).toBe('true');
  });

  it('lays the picture over the letter', () => {
    const avatar = draw({ name: 'Ada', src: 'https://x.test/ada.png' });
    const image = avatar.querySelector('img')!;
    expect(image.getAttribute('src')).toBe('https://x.test/ada.png');
    expect(image.getAttribute('alt')).toBe('');
    expect(avatar.textContent).toBe('A');
  });

  it('drops a picture that fails to load, keeping the letter', () => {
    const avatar = draw({ name: 'Ada', src: 'https://x.test/gone.png' });
    act(() => {
      avatar.querySelector('img')!.dispatchEvent(new Event('error'));
    });
    expect(avatar.querySelector('img')).toBeNull();
    expect(avatar.textContent).toBe('A');
  });

  it('drops a picture that failed before the page hydrated', () => {
    const complete = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      'complete',
    );
    Object.defineProperty(HTMLImageElement.prototype, 'complete', {
      configurable: true,
      get: () => true,
    });
    try {
      const avatar = draw({ name: 'Ada', src: 'https://x.test/gone.png' });
      expect(avatar.querySelector('img')).toBeNull();
      expect(avatar.textContent).toBe('A');
    } finally {
      if (complete === undefined)
        Reflect.deleteProperty(HTMLImageElement.prototype, 'complete');
      else
        Object.defineProperty(HTMLImageElement.prototype, 'complete', complete);
    }
  });

  it('is 32px by default and 40px large, with the app’s class last', () => {
    expect(draw({ name: 'Ada' }).className).toContain('size-8');
    const large = draw({ name: 'Ada', size: 'lg', className: 'ms-2' });
    expect(large.className).toContain('size-10');
    expect(large.className.endsWith('ms-2')).toBe(true);
  });
});
