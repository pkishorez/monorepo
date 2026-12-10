import { describe, expect, it } from 'vitest';
import { rematch, stepped } from '../logic/updates.ts';

const source = (id: string, app: string, title: string) => ({
  id,
  kind: 'window' as const,
  app,
  title,
  thumbnail: '',
  icon: null,
});

describe('rematch', () => {
  const watched = [{ id: 'window:1:0', app: 'Google Chrome', title: 'Demo' }];

  it('keeps a Watched Source whose window is still open', () => {
    expect(
      rematch(watched, [source('window:1:0', 'Google Chrome', 'Renamed')]),
    ).toEqual(watched);
  });

  it('finds a reopened window by its app and title', () => {
    const sources = [
      source('window:7:0', 'Google Chrome', 'Other'),
      source('window:9:0', 'Google Chrome', 'Demo'),
    ];
    expect(rematch(watched, sources)[0]?.id).toBe('window:9:0');
  });

  it('takes the only window of the same app, and leaves it alone when there are several', () => {
    expect(
      rematch(watched, [source('window:9:0', 'Google Chrome', 'New tab')])[0]
        ?.id,
    ).toBe('window:9:0');
    const two = [
      source('window:8:0', 'Google Chrome', 'A'),
      source('window:9:0', 'Google Chrome', 'B'),
    ];
    expect(rematch(watched, two)).toEqual(watched);
  });
});

describe('stepped', () => {
  const slides = [
    { title: 'A', notes: '', steps: 1 },
    { title: 'B', notes: '', steps: 0 },
  ];

  it('walks reveals, then Slides, and stops at both ends', () => {
    expect(stepped(slides, 0, 0, 1)).toEqual({ slide: 0, step: 1 });
    expect(stepped(slides, 0, 1, 1)).toEqual({ slide: 1, step: 0 });
    expect(stepped(slides, 1, 0, 1)).toEqual({ slide: 1, step: 0 });
    expect(stepped(slides, 1, 0, -1)).toEqual({ slide: 0, step: 1 });
    expect(stepped(slides, 0, 0, -1)).toEqual({ slide: 0, step: 0 });
  });
});
