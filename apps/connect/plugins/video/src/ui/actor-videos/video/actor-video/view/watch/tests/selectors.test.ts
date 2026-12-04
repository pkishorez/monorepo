import { describe, expect, it } from 'vitest';
import {
  cutSpanOf,
  cutsShownOf,
  filterLabelOf,
  isTab,
  kindsOf,
  layoutOf,
  metaLineOf,
  placeOf,
  playerOf,
  removedLineOf,
  resumeAtOf,
  shownTabOf,
  summaryOf,
  transcriptOf,
} from '../../../logic/shared/selectors/index.ts';
import { dataWith, doneVideo, ID, KEY } from './fixtures.ts';

const watched = (time: number) => ({
  id: `${KEY}/${ID}`,
  time,
  tab: 'cuts' as const,
  following: false,
  transcriptRow: 7,
  cutsRow: 2,
});

const prefs = {
  id: 'prefs',
  strength: 'normal' as const,
  instance: null,
  layout: 'theater' as const,
  speed: 1.5,
  volume: 0.4,
  muted: true,
};

describe('the meta line', () => {
  it('says how long it is, how much shorter, and how many cuts', () => {
    expect(metaLineOf(dataWith())).toBe('27:55 · 34% shorter · 4 cuts');
  });

  it('says nothing before a result', () => {
    expect(metaLineOf(dataWith({ video: doneVideo({ result: null }) }))).toBe(
      null,
    );
  });
});

describe('the player', () => {
  it('plays the short video from its Computer, as this device set it', () => {
    expect(playerOf(dataWith({ prefs }))).toMatchObject({
      url: 'https://ada.example/plugin-assets/ada/video/default/videos/seedDone001/short.mp4',
      unplayable: null,
      speed: 1.5,
      volume: 0.4,
      muted: true,
    });
    expect(layoutOf(dataWith({ prefs }))).toBe('theater');
    expect(layoutOf(dataWith())).toBe('split');
  });

  it('says why it can’t play while its Computer is away', () => {
    const away = playerOf(dataWith({ block: 'Away' }));
    expect(away.url).toBeNull();
    expect(away.unplayable).toBe(
      'Ada-MacBook is offline, so this video can’t play. The summary and transcript are what this phone saved.',
    );
    expect(playerOf(dataWith({ block: 'Offline' })).unplayable).toMatch(
      /^You’re offline/,
    );
  });

  it('plays at a normal speed when the one kept is out of range', () => {
    expect(playerOf(dataWith({ prefs: { ...prefs, speed: 40 } })).speed).toBe(
      1,
    );
  });
});

describe('where it was left', () => {
  it('is unknown until this device has read it', () => {
    expect(placeOf(dataWith({ watched: 'pending' }))).toBeNull();
    expect(resumeAtOf(dataWith({ watched: 'pending' }))).toBeNull();
  });

  it('starts at the top, following, when nothing was kept', () => {
    expect(placeOf(dataWith())).toEqual({
      time: 0,
      following: true,
      transcriptRow: 0,
      cutsRow: 0,
    });
  });

  it('resumes where it was, but not near either end', () => {
    expect(resumeAtOf(dataWith({ watched: watched(723) }))).toBe(723);
    expect(resumeAtOf(dataWith({ watched: watched(1670) }))).toBeNull();
    expect(placeOf(dataWith({ watched: watched(723) }))).toMatchObject({
      following: false,
      transcriptRow: 7,
      cutsRow: 2,
    });
  });
});

describe('the tabs', () => {
  it('opens the tab kept, the one picked since, and never Summary when wide', () => {
    expect(shownTabOf(dataWith(), false)).toBe('summary');
    expect(shownTabOf(dataWith(), true)).toBe('transcript');
    expect(shownTabOf(dataWith({ watched: watched(0) }), false)).toBe('cuts');
    expect(shownTabOf(dataWith({ model: { tab: 'transcript' } }), false)).toBe(
      'transcript',
    );
    expect(isTab('cuts')).toBe(true);
    expect(isTab('everything')).toBe(false);
  });

  it('reads the summary and the trimmed transcript', () => {
    expect(summaryOf(dataWith())?.chapters).toHaveLength(2);
    expect(transcriptOf(dataWith())).toHaveLength(3);
    expect(transcriptOf(dataWith({ detail: null }))).toEqual([]);
  });
});

describe('the cuts', () => {
  it('counts each kind it has, in a fixed order', () => {
    expect(kindsOf(dataWith())).toEqual([
      { kind: 'ad', label: 'Ads', count: 2 },
      { kind: 'fillers', label: 'Fillers', count: 1 },
      { kind: 'silence', label: 'Silence', count: 1 },
    ]);
  });

  it('shows every cut, or one kind, keeping each one’s number', () => {
    expect(cutsShownOf(dataWith()).map(({ n }) => n)).toEqual([0, 1, 2, 3]);
    const ads = dataWith({ model: { filter: 'ad' } });
    expect(cutsShownOf(ads).map(({ n }) => n)).toEqual([1, 3]);
    expect(filterLabelOf(ads)).toBe('Ads 2');
    expect(filterLabelOf(dataWith())).toBe('All 4');
  });

  it('adds up the time removed of what is shown', () => {
    expect(removedLineOf(dataWith())).toBe('1:33 removed');
    expect(removedLineOf(dataWith({ model: { filter: 'ad' } }))).toBe(
      '1:30 removed',
    );
  });

  it('says one time for a cut that starts and ends in the same second', () => {
    const cut = { kind: 'silence', start: 19.2, end: 19.5 } as const;
    expect(cutSpanOf(cut)).toBe('0:19');
    expect(cutSpanOf({ ...cut, end: 21 })).toBe('0:19–0:21');
  });
});
