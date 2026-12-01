import { describe, expect, it } from 'vitest';
import {
  clipAboutOf,
  clipBlockOf,
  clipNoteOf,
  clipProblemOf,
  clipTitleOf,
  clipUrlOf,
  isInside,
} from '../logic/shared/index.ts';

const props = {
  removal: {
    start: 60,
    end: 98,
    kind: 'ad' as const,
    reason: 'A sponsor read.',
  },
  previous: 0,
  next: 2,
  origins: { ada: 'https://ada.example' },
  block: null,
  computerName: 'Ada-MacBook',
};

const model = {
  key: 'ada/default',
  id: 'seedDone001',
  n: 11,
  clip: null,
  making: true,
  problem: null,
};

const clip = (removed: ReadonlyArray<{ start: number; end: number }>) => ({
  ref: '/plugin-assets/ada/video/default/clips/11.mp4',
  removed,
});

describe('what the clip sheet says', () => {
  it('names the cut by its number from 1 and its kind, with its reason', () => {
    expect(clipTitleOf({ model, props })).toBe('Cut 12 · Ad');
    expect(clipAboutOf({ props })).toEqual({
      reason: 'A sponsor read.',
      span: '1:00–1:38 · 38 s',
    });
  });

  it('says where the cut was and how long, with or without a reason', () => {
    const { reason: _, ...plain } = props.removal;
    expect(clipAboutOf({ props: { ...props, removal: plain } })).toEqual({
      reason: null,
      span: '1:00–1:38 · 38 s',
    });
  });

  it('plays the clip from its Computer', () => {
    expect(clipUrlOf({ model, props })).toBeNull();
    expect(clipUrlOf({ model: { ...model, clip: clip([]) }, props })).toBe(
      'https://ada.example/plugin-assets/ada/video/default/clips/11.mp4',
    );
  });

  it('says how much of a long cut the clip shows', () => {
    expect(
      clipNoteOf({
        model: { ...model, clip: clip([{ start: 2, end: 40 }]) },
        props,
      }),
    ).toBe('Removed: 38 s. The clip starts 2 s before it.');
    expect(
      clipNoteOf({
        model: {
          ...model,
          clip: clip([
            { start: 2, end: 22 },
            { start: 22, end: 27 },
          ]),
        },
        props,
      }),
    ).toBe('Removed: this 38 s cut, shown by its first 20 s and last 5 s.');
  });

  it('says why a clip can’t be made', () => {
    expect(clipBlockOf({ props })).toBeNull();
    expect(clipBlockOf({ props: { ...props, block: 'Away' } })).toBe(
      'Ada-MacBook is offline, so this clip can’t be made.',
    );
    expect(clipBlockOf({ props: { ...props, block: 'Offline' } })).toBe(
      'You’re offline, so this clip can’t be made.',
    );
  });

  it('says plainly why making it failed', () => {
    expect(
      clipProblemOf(
        { _tag: 'ClipFailed', message: 'ffmpeg could not make the clip.' },
        'Ada-MacBook',
      ),
    ).toBe('ffmpeg could not make the clip.');
    expect(
      clipProblemOf({ _tag: 'VideoNotFound', id: 'x' }, 'Ada-MacBook'),
    ).toBe('This video isn’t on Ada-MacBook any more.');
    expect(clipProblemOf(new Error('socket closed'), 'Ada-MacBook')).toBe(
      'Couldn’t reach Ada-MacBook, so the clip wasn’t made.',
    );
  });

  it('knows when playback is inside a removed span', () => {
    const spans = [{ start: 2, end: 4 }];
    expect(isInside(spans, 1.9)).toBe(false);
    expect(isInside(spans, 2)).toBe(true);
    expect(isInside(spans, 4)).toBe(false);
  });
});
