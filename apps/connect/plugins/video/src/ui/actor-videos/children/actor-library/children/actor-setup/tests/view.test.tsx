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

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  MotionGlobalConfig.instantAnimations = false;
});

const NAMES = [
  'ffmpeg',
  'ffprobe',
  'yt-dlp',
  'claude',
  'cookies',
  'speech-runtime',
  'speech-model',
  'ready',
];

const DONE = { _tag: 'Done', detail: null };
const WARNED = {
  _tag: 'Warning',
  message: 'no cookies',
  browsers: ['safari', 'firefox'],
};

const draw = (
  statuses: Readonly<Record<string, unknown>>,
  { sheet = false, block = null as string | null, send = vi.fn() } = {},
) => {
  const self = {
    _tag: 'Main',
    model: {
      key: 'ada/default',
      sheet,
      browser: null,
      busy: null,
      problem: null,
    },
    props: { computerName: 'Ada-MacBook', name: 'default', block },
    data: {
      steps: {
        value: {
          _tag: 'Success',
          value: NAMES.map((id, at) => ({
            id,
            title: id,
            status: statuses[id] ?? { _tag: 'Pending' },
            at,
          })),
        },
      },
    },
    send,
  } as unknown as ComponentProps<typeof Body>;
  act(() => root.render(<Body {...self} />));
  return send;
};

const text = () => document.body.textContent ?? '';

const button = (name: string) =>
  [...document.querySelectorAll('button')].find(
    (each) => each.textContent?.trim() === name,
  );

describe('the Setup card', () => {
  it('shows Setup as one line and one bar, its stages behind Details', () => {
    draw({
      ffmpeg: DONE,
      ffprobe: DONE,
      'yt-dlp': DONE,
      claude: DONE,
      cookies: DONE,
      'speech-runtime': {
        _tag: 'Running',
        percent: 30,
        detail: '30.0 MB of 100.0 MB',
      },
    });
    expect(text()).toContain('Setting up · Installing the speech runtime');
    expect(text()).toContain('43%');
    expect(text()).not.toMatch(/Step \d of \d/);
    const bars = host.querySelectorAll('[role="progressbar"]');
    expect(bars).toHaveLength(1);
    expect(bars[0]!.getAttribute('aria-valuenow')).toBe('43');
    const details = button('Details')!;
    const panel = document.getElementById(
      details.getAttribute('aria-controls')!,
    )!;
    expect(details.getAttribute('aria-expanded')).toBe('false');
    expect(panel.hidden).toBe(true);
    act(() => details.click());
    expect(details.getAttribute('aria-expanded')).toBe('true');
    expect(panel.hidden).toBe(false);
    expect(panel.textContent).toContain('Speech runtime');
  });

  it('turns Failed with the command to copy and a way to check again', () => {
    const send = draw({
      ffmpeg: {
        _tag: 'Blocked',
        message: 'ffmpeg is not installed on this computer.',
        instruction: 'Install it with `brew install ffmpeg`, then retry.',
        command: 'brew install ffmpeg',
      },
    });
    expect(text()).toContain('Setup needs you on Ada-MacBook');
    expect(host.querySelector('section')?.className).toContain(
      'bg-failed-surface',
    );
    expect(host.querySelector('code')?.textContent).toBe('brew install ffmpeg');
    expect(
      host.querySelector('[aria-label="Copy the command"]'),
    ).not.toBeNull();
    act(() => button('Check again')!.click());
    expect(send).toHaveBeenCalledWith({ _tag: 'RetryAsked' });
  });

  it('says why it can’t check again while the Computer is away', () => {
    draw(
      {
        ffmpeg: {
          _tag: 'Blocked',
          message: 'ffmpeg is not installed on this computer.',
          instruction: 'Install it.',
          command: null,
        },
      },
      { block: 'Away' },
    );
    expect(text()).toContain(
      'Ada-MacBook is offline. Try again once it’s back.',
    );
  });

  it('leaves one line about sign-in once ready, which opens the question', () => {
    const send = draw({
      ffmpeg: DONE,
      ffprobe: DONE,
      'yt-dlp': DONE,
      claude: DONE,
      cookies: WARNED,
      'speech-runtime': DONE,
      'speech-model': DONE,
      ready: DONE,
    });
    expect(text()).not.toContain('Setting up');
    expect(text()).toContain('Browser sign-in isn’t set up');
    act(() => button('Set up')!.click());
    expect(send).toHaveBeenCalledWith({ _tag: 'SheetOpened' });
  });

  it('shows nothing once ready with sign-in set up', () => {
    draw({
      ffmpeg: DONE,
      ffprobe: DONE,
      'yt-dlp': DONE,
      claude: DONE,
      cookies: DONE,
      'speech-runtime': DONE,
      'speech-model': DONE,
      ready: DONE,
    });
    expect(host.textContent).toBe('');
  });
});

describe('the sign-in question', () => {
  it('offers the browsers the Computer has, and uses the picked one', () => {
    const send = draw({ cookies: WARNED }, { sheet: true });
    expect(text()).toContain('Use your browser’s YouTube sign-in?');
    expect(
      [...document.querySelectorAll('label')].map((each) => each.textContent),
    ).toEqual(expect.arrayContaining(['Safari', 'Firefox']));
    act(() => button('Use Safari')!.click());
    expect(send).toHaveBeenCalledWith({ _tag: 'CookiesAsked' });
    act(() => button('Not now')!.click());
    expect(send).toHaveBeenCalledWith({ _tag: 'SheetClosed' });
  });
});
