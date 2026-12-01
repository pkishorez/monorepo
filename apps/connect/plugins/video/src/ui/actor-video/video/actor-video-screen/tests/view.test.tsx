import { MotionGlobalConfig } from 'motion/react';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Stack } from '@kestack/web-platform/ui/blocks/stack';
import { Body } from '../view/index.ts';
import { dataWith, type Given, videoWith } from './fixtures.ts';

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

type Self = ComponentProps<typeof Body>;

const draw = (given: Given = {}) => {
  const send = vi.fn();
  const self = {
    ...dataWith(given),
    send,
    log: <p>the log</p>,
    clip: null,
  } as unknown as Self;
  act(() =>
    root.render(
      <Stack screen="video" onBack={() => {}} below={<p>the list</p>}>
        <Body {...self} />
      </Stack>,
    ),
  );
  return { send, self };
};

const top = () => host.querySelector<HTMLElement>('[data-stack-layer="top"]')!;

const button = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (each) => each.textContent?.trim() === name,
  );

const sent = (send: ReturnType<typeof vi.fn>) =>
  send.mock.calls.map(([message]) => (message as { _tag: string })._tag);

describe('the video screen', () => {
  it('shows a skeleton while nothing is saved yet', () => {
    draw({ video: 'pending' });
    expect(top().querySelector('[role="status"]')?.ariaLabel).toBe(
      'Loading the video',
    );
    const title = top().querySelector('h1');
    expect(title?.textContent).toBe('');
    expect(title?.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
  });

  it('shows a video being made: its step, all eight steps, the log and Stop', () => {
    const { send } = draw();
    const screen = top();
    expect(screen.querySelector('h1')?.textContent).toBe(
      'A river valley, walked',
    );
    expect(screen.textContent).not.toContain('of 8');
    expect(screen.querySelector('[role="status"]')?.textContent).toBe(
      'Transcribing',
    );
    expect(screen.textContent).toContain('42%');
    expect(screen.textContent).toContain('Transcribing 12:03 of 42:10');
    const bars = screen.querySelectorAll('[role="progressbar"]');
    expect(bars).toHaveLength(1);
    const details = button('Details')!;
    const panel = document.getElementById(
      details.getAttribute('aria-controls')!,
    )!;
    expect(panel.hidden).toBe(true);
    act(() => details.click());
    expect(panel.hidden).toBe(false);
    expect(panel.querySelectorAll('ol[aria-label="Steps"] > li')).toHaveLength(
      8,
    );
    expect(panel.querySelector('[aria-current="step"]')?.textContent).toBe(
      'Transcribing',
    );
    expect(panel.textContent).toContain('the log');
    expect(screen.textContent).toContain('Ada-MacBook · default');
    act(() => button('Stop')!.click());
    expect(sent(send)).toEqual(['StopAsked']);
  });

  it('keeps the title’s place with skeleton lines before it has a title', () => {
    draw({ video: videoWith({ title: null }) });
    const title = top().querySelector('h1');
    expect(title?.textContent).toBe('');
    expect(title?.querySelector('span')?.className).toContain('min-h-[2lh]');
    expect(top().textContent).not.toContain('Getting the video…');
  });

  it('turns every write off while offline, and says why', () => {
    const { send } = draw({ block: 'Offline' });
    const stop = button('Stop')!;
    expect(stop.disabled).toBe(true);
    expect(top().textContent).toContain(
      'You’re offline. You can change this video once you’re back.',
    );
    expect(top().querySelector('[role="status"]')?.textContent).toContain(
      'You’re offline.',
    );
    act(() => stop.click());
    expect(send).not.toHaveBeenCalled();
  });

  it('shows a stopped video with Resume', () => {
    const { send } = draw({ video: videoWith({ state: 'stopped' }) });
    expect(top().textContent).toContain('Stopped while transcribing');
    expect(top().textContent).toContain('Finished steps are kept.');
    act(() => button('Resume')!.click());
    expect(sent(send)).toEqual(['ResumeAsked']);
  });

  it('shows why a video failed, and Try again', () => {
    const { send } = draw({
      video: videoWith({
        state: 'failed',
        error: { step: 'download', message: 'yt-dlp could not download it.' },
      }),
    });
    const text = top().textContent;
    expect(text).toContain('Failed while downloading');
    expect(text).toContain('yt-dlp could not download it.');
    expect(text).toContain('Resume starts again from downloading.');
    act(() => button('Try again')!.click());
    expect(sent(send)).toEqual(['ResumeAsked']);
  });

  it('says when a video is gone from its Computer', () => {
    draw({ video: null });
    expect(top().textContent).toContain(
      'This video isn’t on Ada-MacBook any more.',
    );
    expect(button('Stop')).toBeUndefined();
  });

  it('says why a write failed, under the dock', () => {
    draw({ model: { problem: 'Couldn’t reach its Computer.' } });
    expect(top().querySelector('[role="alert"]')?.textContent).toBe(
      'Couldn’t reach its Computer.',
    );
  });

  it('asks before it deletes', () => {
    const { send } = draw({ model: { sheet: 'delete' } });
    expect(document.body.textContent).toContain(
      'Delete “A river valley, walked”?',
    );
    expect(document.body.textContent).toContain(
      'Its short video, transcripts, summary and clips go from Ada-MacBook for good.',
    );
    expect(button('Keep it')).toBeDefined();
    act(() => button('Delete video')!.click());
    expect(sent(send)).toEqual(['DeleteConfirmed']);
  });

  it('keeps the video drawn while it goes, never “gone”', () => {
    const send = vi.fn();
    const shown = (given: Given) =>
      ({
        ...dataWith(given),
        send,
        log: null,
        clip: null,
      }) as unknown as Self;
    const draw = (self: Self) =>
      act(() =>
        root.render(
          <Stack screen="video" onBack={() => {}} below={<p>the list</p>}>
            <Body {...self} />
          </Stack>,
        ),
      );
    draw(
      shown({
        video: videoWith({ state: 'stopped' }),
        model: { busy: 'remove' },
      }),
    );
    draw(shown({ video: null, model: { busy: 'remove' } }));
    expect(top().textContent).not.toContain('any more');
    expect(top().querySelector('h1')?.textContent).toBe(
      'A river valley, walked',
    );
  });
});
