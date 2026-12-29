import { describe, expect, it } from 'vitest';
import {
  LibraryContract,
  originalTime,
  shortTime,
  youtubeId,
  youtubeLink,
} from '../contract/index.ts';

const ID = 'jNQXAC9IVRw';

describe('youtubeId', () => {
  it('finds the video in each kind of link', () => {
    for (const link of [
      `https://www.youtube.com/watch?v=${ID}`,
      `https://www.youtube.com/watch?list=PL1&v=${ID}&t=10s`,
      `https://m.youtube.com/watch?v=${ID}`,
      `https://music.youtube.com/watch?v=${ID}`,
      `https://youtu.be/${ID}?si=abc`,
      `https://www.youtube.com/shorts/${ID}`,
      `https://www.youtube.com/live/${ID}?feature=share`,
      `https://www.youtube-nocookie.com/embed/${ID}`,
      `  youtube.com/watch?v=${ID}  `,
      youtubeLink(ID),
    ])
      expect(youtubeId(link), `in "${link}"`).toBe(ID);
  });

  it('finds none in what is no link to a video', () => {
    for (const link of [
      '',
      'bees',
      ID,
      'https://www.youtube.com/',
      'https://www.youtube.com/@bees',
      'https://www.youtube.com/playlist?list=PL1',
      'https://www.youtube.com/watch?v=short',
      `https://www.youtube.com/watch?v=${ID}x`,
      'https://www.youtube.com/watch?v=--exec=evil',
      'https://www.youtube.com/watch?v=../../../etc',
      'https://www.youtube.com/watch?v=$(whoami)xx',
      `https://youtube.com.evil.example/watch?v=${ID}`,
      `https://evil.example/watch?v=${ID}`,
      `https://user:pass@www.youtube.com/watch?v=${ID}`,
      `https://www.youtube.com:8443/watch?v=${ID}`,
      `file:///watch?v=${ID}`,
      `javascript:alert("${ID}")`,
      `--exec https://youtu.be/${ID}`,
    ])
      expect(youtubeId(link), `in "${link}"`).toBeNull();
  });
});

describe('the card of a video', () => {
  const card = LibraryContract.parts.Videos.card as (row: unknown) => unknown;
  const added = {
    youtubeId: ID,
    title: null,
    channel: null,
    seconds: null,
    picture: null,
  };

  it('is its link until it is described, then what it is', () => {
    expect(card(added)).toEqual({
      title: `youtube.com/watch?v=${ID}`,
      line: null,
      picture: null,
    });
    const found = { title: 'Me at the zoo', channel: 'jawed', seconds: 19 };
    expect(card({ ...added, ...found, picture: 'one/picture.jpg' })).toEqual({
      title: 'Me at the zoo',
      line: 'jawed · 0:19',
      picture: 'one/picture.jpg',
    });
  });
});

describe('times', () => {
  const cuts = [
    { start: 10, end: 20 },
    { start: 30, end: 35 },
  ];

  it('go from the original to the short video and back', () => {
    for (const [original, short] of [
      [5, 5],
      [25, 15],
      [40, 25],
    ] as const) {
      expect(shortTime(cuts, original)).toBe(short);
      expect(originalTime(cuts, short)).toBe(original);
    }
  });

  it('put a moment that was cut where the cut is', () =>
    expect(shortTime(cuts, 15)).toBe(10));
});
