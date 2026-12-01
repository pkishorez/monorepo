import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Stack } from '@kestack/web-platform/ui/blocks/stack';
import { Watch, type WatchProps } from '../index.ts';
import { dataWith, type Given, ID, KEY } from './fixtures.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let wide = false;

const realRect = Element.prototype.getBoundingClientRect;
Element.prototype.getBoundingClientRect = function (this: Element) {
  if (!(this instanceof HTMLElement && this.hasAttribute('data-layout')))
    return realRect.call(this);
  const width = wide ? 1200 : 390;
  return {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: width,
    bottom: 0,
    width,
    height: 0,
    toJSON: () => ({}),
  };
} as Element['getBoundingClientRect'];

window.matchMedia = (query: string) =>
  ({
    matches: query.includes('min-width') ? wide : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }) as unknown as MediaQueryList;

const play = vi.fn(function (this: HTMLMediaElement) {
  Object.defineProperty(this, 'paused', { value: false, configurable: true });
  return Promise.resolve();
});
const pause = vi.fn(function (this: HTMLMediaElement) {
  Object.defineProperty(this, 'paused', { value: true, configurable: true });
  this.dispatchEvent(new Event('pause'));
});

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  wide = false;
  play.mockClear();
  pause.mockClear();
  Object.assign(HTMLMediaElement.prototype, { play, pause });
  Element.prototype.scrollTo = function (this: Element, options) {
    if (typeof options === 'object' && options.top !== undefined)
      this.scrollTop = options.top;
  } as Element['scrollTo'];
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  MotionGlobalConfig.instantAnimations = false;
});

const BAR = {
  start: <span>Videos</span>,
  title: 'A river valley, walked',
  subtitle: 'Ada-MacBook',
  end: null,
};

const draw = (given: Given = {}) => {
  const send = vi.fn();
  const self = {
    ...dataWith(given),
    send,
    bar: BAR,
    clip: null,
  } as unknown as WatchProps;
  act(() =>
    root.render(
      <Stack screen="video" onBack={() => {}} below={<p>the list</p>}>
        <Watch {...self} />
      </Stack>,
    ),
  );
  return { send };
};

const screen = () =>
  host.querySelector<HTMLElement>('[data-stack-layer="top"]')!;

const video = () => screen().querySelector('video');

const button = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (each) => each.textContent?.trim() === name,
  );

const tab = (name: string) =>
  [...screen().querySelectorAll<HTMLElement>('[role="tab"]')].find((each) =>
    each.textContent?.startsWith(name),
  );

const sent = (send: ReturnType<typeof vi.fn>) =>
  send.mock.calls.map(([message]) => message as { _tag: string });

const loaded = (element: HTMLVideoElement, duration: number) => {
  Object.defineProperty(element, 'duration', {
    value: duration,
    configurable: true,
  });
  Object.defineProperty(element, 'readyState', {
    value: 1,
    configurable: true,
  });
  act(() => element.dispatchEvent(new Event('loadedmetadata')));
};

const watched = (time: number) => ({
  id: `${KEY}/${ID}`,
  time,
  tab: 'summary' as const,
  following: true,
  transcriptRow: 0,
  cutsRow: 0,
});

describe('watching a done video on a phone', () => {
  it('plays the short video inline, with its meta line and three tabs', () => {
    draw();
    const player = video()!;
    expect(player.getAttribute('src')).toBe(
      'https://ada.example/plugin-assets/ada/video/default/videos/seedDone001/short.mp4',
    );
    expect(player.hasAttribute('controls')).toBe(true);
    expect(player.hasAttribute('playsinline')).toBe(true);
    expect(player.getAttribute('preload')).toBe('metadata');
    expect(player.closest('[data-zone-gesture="disabled"]')).not.toBeNull();
    expect(screen().textContent).toContain('27:55 · 34% shorter · 4 cuts');
    expect(screen().querySelector('h1')?.textContent).toBe(
      'A river valley, walked',
    );
    expect(screen().querySelector('header')?.textContent).not.toContain(
      'A river valley, walked',
    );
    expect(
      [...screen().querySelectorAll('h2')].map((each) => each.textContent),
    ).not.toContain('Summary');
    expect(
      [...screen().querySelectorAll('[role="tab"]')].map(
        (each) => each.firstChild?.textContent,
      ),
    ).toEqual(['Summary', 'Transcript', 'Cuts']);
    expect(tab('Cuts')?.textContent).toContain('4');
    expect(screen().textContent).toContain(
      'A walk along a river, from its source to the sea.',
    );
  });

  it('seeks from a chapter and marks the one playing', () => {
    draw();
    const player = video()!;
    act(() => button('0:12The bank')?.click());
    expect(player.currentTime).toBe(12);
    expect(play).toHaveBeenCalled();
    act(() => player.dispatchEvent(new Event('timeupdate')));
    const current = screen().querySelector(
      'ul[aria-label="Chapters"] [aria-current="time"]',
    );
    expect(current?.textContent).toContain('The bank');
  });

  it('asks for another tab', () => {
    const { send } = draw();
    act(() => tab('Transcript')!.click());
    expect(sent(send)).toContainEqual({
      _tag: 'TabChanged',
      tab: 'transcript',
    });
  });

  it('shows the transcript, each line seeking, the line playing in ink', () => {
    draw({ model: { tab: 'transcript' } });
    const list = screen().querySelector('ul[aria-label="Transcript"]')!;
    expect(list.querySelectorAll('li')).toHaveLength(3);
    const player = video()!;
    act(() =>
      [...list.querySelectorAll('button')][1]!.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      ),
    );
    expect(player.currentTime).toBe(4);
    act(() => player.dispatchEvent(new Event('timeupdate')));
    const current = list.querySelector('[aria-current="true"]')!;
    expect(current.textContent).toContain('The river runs north from here.');
    expect(current.querySelector('.text-foreground')).not.toBeNull();
    expect(
      list.querySelectorAll('.text-muted-foreground.text-body'),
    ).toHaveLength(2);
  });

  it('offers “Back to now” once the transcript is scrolled away', () => {
    draw({ model: { tab: 'transcript' } });
    const list = screen().querySelector('ul[aria-label="Transcript"]')!;
    expect(button('Back to now')).toBeUndefined();
    act(() =>
      list.parentElement!.parentElement!.dispatchEvent(new Event('wheel')),
    );
    expect(button('Back to now')).toBeDefined();
    act(() => button('Back to now')!.click());
    expect(button('Back to now')).toBeUndefined();
  });

  it('lists the cuts, how much went, and opens one, pausing the video', () => {
    const { send } = draw({ model: { tab: 'cuts' } });
    const text = screen().textContent;
    expect(text).toContain('All 4');
    expect(text).toContain('1:33 removed');
    const rows = screen().querySelectorAll('ul[aria-label="Cuts"] li');
    expect(rows).toHaveLength(4);
    expect(rows[1]!.textContent).toContain('Ad');
    expect(rows[1]!.textContent).toContain('1:00–2:00');
    expect(rows[1]!.textContent).toContain('A sponsor read.');
    act(() => rows[1]!.querySelector('button')!.click());
    expect(pause).toHaveBeenCalled();
    expect(sent(send)).toContainEqual({ _tag: 'CutOpened', n: 1 });
  });

  it('shows the cuts of one kind', () => {
    draw({ model: { tab: 'cuts', filter: 'ad' } });
    expect(screen().textContent).toContain('Ads 2');
    expect(screen().textContent).toContain('1:30 removed');
    expect(screen().querySelectorAll('ul[aria-label="Cuts"] li')).toHaveLength(
      2,
    );
  });

  it('says why it can’t play while its Computer is away, and keeps the tabs', () => {
    draw({ block: 'Away' });
    expect(video()).toBeNull();
    expect(screen().textContent).toContain(
      'Ada-MacBook is offline, so this video can’t play.',
    );
    expect(screen().querySelectorAll('[role="tab"]')).toHaveLength(3);
  });

  it('resumes where it was left, and says so for 4 s', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    draw({ watched: watched(723) });
    const player = video()!;
    loaded(player, 1675);
    expect(player.currentTime).toBe(723);
    const chip = screen().querySelector('[role="status"]')!;
    expect(chip.textContent).toContain('Resumed at 12:03');
    expect(chip.getAttribute('aria-hidden')).toBeNull();
    act(() => vi.advanceTimersByTime(4100));
    expect(chip.getAttribute('aria-hidden')).toBe('true');
  });

  it('keeps the chip while it is focused, and starts over', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    draw({ watched: watched(723) });
    const player = video()!;
    loaded(player, 1675);
    const chip = screen().querySelector<HTMLElement>('[role="status"]')!;
    act(() => button('Start over')!.focus());
    act(() => vi.advanceTimersByTime(10_000));
    expect(chip.getAttribute('aria-hidden')).toBeNull();
    act(() => button('Start over')!.click());
    expect(player.currentTime).toBe(0);
    expect(chip.getAttribute('aria-hidden')).toBe('true');
  });

  it('keeps where it is on a pause', () => {
    const { send } = draw({ watched: watched(0) });
    const player = video()!;
    loaded(player, 1675);
    player.currentTime = 300;
    act(() => player.pause());
    expect(sent(send)).toContainEqual({
      _tag: 'PlaceKept',
      time: 300,
      following: true,
      transcriptRow: 0,
      cutsRow: 0,
    });
  });

  it('keeps nothing before it knows where it was left', () => {
    const { send } = draw({ watched: 'pending' });
    const player = video()!;
    loaded(player, 1675);
    player.currentTime = 300;
    act(() => player.pause());
    expect(sent(send).map(({ _tag }) => _tag)).not.toContain('PlaceKept');
  });

  it('remembers a new speed', () => {
    const { send } = draw();
    const player = video()!;
    act(() => {
      player.playbackRate = 1.5;
      player.dispatchEvent(new Event('ratechange'));
    });
    expect(sent(send)).toContainEqual({
      _tag: 'PlayerChanged',
      speed: 1.5,
      volume: 1,
      muted: false,
    });
  });

  it('plays and skips from the keyboard', () => {
    draw();
    const player = video()!;
    player.currentTime = 30;
    const layout = screen().querySelector('[data-layout]')!;
    act(() =>
      layout.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'k', bubbles: true }),
      ),
    );
    expect(play).toHaveBeenCalled();
    act(() =>
      layout.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'j', bubbles: true }),
      ),
    );
    expect(player.currentTime).toBe(20);
  });
});

describe('watching a done video on a wide screen', () => {
  it('puts the summary beside the player and the transcript and cuts in tabs', () => {
    wide = true;
    draw();
    expect(
      [...screen().querySelectorAll('[role="tab"]')].map(
        (each) => each.firstChild?.textContent,
      ),
    ).toEqual(['Transcript', 'Cuts']);
    expect(tab('Transcript')?.getAttribute('aria-selected')).toBe('true');
    expect(screen().textContent).toContain(
      'A walk along a river, from its source to the sea.',
    );
    expect(
      [...screen().querySelectorAll('h2')].map((each) => each.textContent),
    ).toContain('Summary');
    expect(screen().querySelector('header')?.textContent).toContain(
      'A river valley, walked',
    );
  });

  it('turns theater on and off', () => {
    wide = true;
    const { send } = draw();
    const theater = screen().querySelector<HTMLButtonElement>(
      'button[aria-label="Theater"]',
    )!;
    expect(theater.getAttribute('aria-pressed')).toBe('false');
    act(() => theater.click());
    expect(sent(send)).toContainEqual({
      _tag: 'LayoutChanged',
      layout: 'theater',
    });
  });
});
