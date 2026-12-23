import { describe, expect, it } from 'vitest';
import { captionTrack, captionWords } from '../real/captions.ts';
import { describedIn } from '../real/described.ts';
import { captionArgs, describeArgs, downloadArgs } from '../real/index.ts';
import { progressReader, whyIn } from '../real/said.ts';

const ZOO = 'jNQXAC9IVRw';

describe('what yt-dlp is asked', () => {
  for (const args of [
    describeArgs(ZOO, '/work'),
    downloadArgs(ZOO, '/work'),
    captionArgs(ZOO, '/work', 'en'),
  ])
    it(`reads no settings of the person, and takes the address as no option: ${args.length} words`, () => {
      expect(args[0]).toBe('--ignore-config');
      expect(args.slice(-2)).toEqual([
        '--',
        `https://www.youtube.com/watch?v=${ZOO}`,
      ]);
    });
});

describe('what a video is', () => {
  it('is its title, channel, length and language', () =>
    expect(
      describedIn({
        title: ' Bees ',
        channel: null,
        uploader: 'Ada',
        duration: 61.5,
        language: 'en-US',
      }),
    ).toEqual({
      title: 'Bees',
      channel: 'Ada',
      seconds: 61.5,
      language: 'en-US',
    }));

  it('is nothing yet while it is live', () =>
    expect(describedIn({ title: 'Now', live_status: 'is_live' })).toEqual({
      why: 'This video is still live. Add it once it has ended.',
    }));

  it('is nothing when YouTube says something else', () =>
    expect(describedIn({ entries: [] })).toHaveProperty('why'));
});

describe('captions', () => {
  it('are those of the language spoken, written by a person first', () => {
    const tracks = { language: 'en', automatic_captions: { 'en-orig': [] } };
    expect(
      captionTrack({ ...tracks, subtitles: { de: [], 'en-GB': [] } }),
    ).toBe('en-GB');
    expect(captionTrack({ ...tracks, subtitles: { de: [] } })).toBe('en-orig');
  });

  it('are none when the language is not known, or its name is odd', () => {
    expect(captionTrack({ subtitles: { de: [], fr: [] } })).toBeNull();
    expect(
      captionTrack({ language: '--exec', subtitles: { '--exec x': [] } }),
    ).toBeNull();
  });

  it('are words in order, without sounds or marks', () =>
    expect(
      captionWords({
        events: [
          {
            tStartMs: 1000,
            dDurationMs: 1000,
            segs: [{ utf8: '[Music] keep' }, { utf8: ' bees', tOffsetMs: 500 }],
          },
          { tStartMs: 9000, segs: [{ utf8: '\n' }] },
        ],
      }),
    ).toEqual([
      { text: 'keep', start: 1, end: 1.5 },
      { text: 'bees', start: 1.5, end: 2.5 },
    ]));
});

describe('what yt-dlp says', () => {
  it('is one progress over the picture and the sound', () => {
    const read = progressReader();
    expect(read('parts ["137", "140"]')).toBeNull();
    expect(read('progress 50 100')).toBe(0.25);
    expect(read('progress 100 100')).toBe(0.5);
    expect(read('progress 5 10')).toBe(0.75);
    expect(read('progress NA NA')).toBeNull();
    expect(read('progress 10 10')).toBe(1);
  });

  it('is why it failed, in its own words', () =>
    expect(
      whyIn(['WARNING: x', `ERROR: [youtube] ${ZOO}: Private video`], 1),
    ).toBe('Private video'));
});
