import { MotionGlobalConfig } from 'motion/react';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Body } from '../view/index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

window.matchMedia = (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }) as unknown as MediaQueryList;

const play = vi.fn(() => Promise.resolve());

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  play.mockClear();
  Object.assign(HTMLMediaElement.prototype, { play, pause: () => {} });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  MotionGlobalConfig.instantAnimations = false;
});

type Self = ComponentProps<typeof Body>;

const CLIP = {
  ref: '/plugin-assets/ada/video/default/seedDone001/clips/11.mp4',
  removed: [{ start: 2, end: 40 }],
};

const draw = ({
  model = {},
  props = {},
}: {
  readonly model?: Partial<Self['model']>;
  readonly props?: Partial<Self['props']>;
} = {}) => {
  const send = vi.fn();
  const self = {
    _tag: 'CutClip',
    model: {
      key: 'ada/default',
      id: 'seedDone001',
      n: 11,
      clip: null,
      making: true,
      problem: null,
      ...model,
    },
    props: {
      removal: { start: 60, end: 98, kind: 'ad', reason: 'A sponsor read.' },
      previous: null,
      next: 14,
      origins: { ada: 'https://ada.example' },
      block: null,
      computerName: 'Ada-MacBook',
      ...props,
    },
    data: {},
    send,
  } as unknown as Self;
  act(() => root.render(<Body {...self} />));
  return { send };
};

const button = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (each) => each.textContent?.trim() === name,
  );

const sent = (send: ReturnType<typeof vi.fn>) =>
  send.mock.calls.map(([message]) => message as { _tag: string });

describe('the clip of one cut', () => {
  it('says it is preparing the clip, under the cut’s name and reason', () => {
    draw();
    const text = document.body.textContent;
    expect(text).toContain('Cut 12 · Ad');
    expect(text).toContain('A sponsor read.');
    expect(text).toContain('Preparing clip…');
    expect(document.querySelector('video')).toBeNull();
  });

  it('plays the clip from its start, marking the removed span', () => {
    draw({ model: { making: false, clip: CLIP } });
    const video = document.querySelector('video')!;
    expect(video.getAttribute('src')).toBe(
      'https://ada.example/plugin-assets/ada/video/default/seedDone001/clips/11.mp4',
    );
    expect(video.hasAttribute('playsinline')).toBe(true);
    expect(play).toHaveBeenCalled();
    expect(document.body.textContent).toContain(
      'Removed: 38 s. The clip starts 2 s before it.',
    );
    const label = [...document.querySelectorAll('span')].find(
      (each) => each.textContent === 'Removed',
    )!;
    expect(label.dataset.shown).toBe('false');
    video.currentTime = 5;
    act(() => video.dispatchEvent(new Event('timeupdate')));
    expect(label.dataset.shown).toBe('true');
    video.currentTime = 41;
    act(() => video.dispatchEvent(new Event('timeupdate')));
    expect(label.dataset.shown).toBe('false');
  });

  it('moves to the next cut, and has no previous one at the first', () => {
    const { send } = draw({ model: { making: false, clip: CLIP } });
    expect(button('Previous')!.hasAttribute('data-disabled')).toBe(true);
    act(() => button('Next')!.click());
    expect(sent(send)).toEqual([{ _tag: 'MoveAsked', n: 14 }]);
  });

  it('says why a clip failed, with Try again', () => {
    const { send } = draw({
      model: { making: false, problem: 'ffmpeg could not make the clip.' },
    });
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      'ffmpeg could not make the clip.',
    );
    act(() => button('Try again')!.click());
    expect(sent(send)).toEqual([{ _tag: 'RetryAsked' }]);
  });

  it('says it can’t make the clip while its Computer is away', () => {
    draw({ props: { block: 'Away' } });
    expect(document.body.textContent).toContain(
      'Ada-MacBook is offline, so this clip can’t be made.',
    );
    expect(document.body.textContent).not.toContain('Preparing clip…');
  });
});
