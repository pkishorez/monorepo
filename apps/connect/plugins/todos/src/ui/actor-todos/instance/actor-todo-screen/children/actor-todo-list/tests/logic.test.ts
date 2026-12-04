import { describe, expect, it } from 'vitest';
import { assetsShownOf } from '../logic/shared/index.ts';

describe('the assets of the shown Instance', () => {
  const listed = (origins: Record<string, string | null>) =>
    ({
      model: {
        assets: [
          '/plugin-assets/ada/todos/work/cat.png',
          '/plugin-assets/ada/todos/work/videos/clip%20one.mp4',
          '/plugin-assets/ada/todos/work/notes.pdf',
        ],
      },
      props: { origins },
    }) as unknown as Parameters<typeof assetsShownOf>[0];

  it('draws each from the tunnel the Computer has now, by its kind', () => {
    expect(assetsShownOf(listed({ ada: 'https://a.example' }))).toEqual([
      {
        ref: '/plugin-assets/ada/todos/work/cat.png',
        url: 'https://a.example/plugin-assets/ada/todos/work/cat.png',
        name: 'cat.png',
        kind: 'image',
      },
      {
        ref: '/plugin-assets/ada/todos/work/videos/clip%20one.mp4',
        url: 'https://a.example/plugin-assets/ada/todos/work/videos/clip%20one.mp4',
        name: 'clip one.mp4',
        kind: 'video',
      },
      {
        ref: '/plugin-assets/ada/todos/work/notes.pdf',
        url: 'https://a.example/plugin-assets/ada/todos/work/notes.pdf',
        name: 'notes.pdf',
        kind: 'file',
      },
    ]);
  });

  it('shows none while the Computer cannot be reached', () => {
    expect(assetsShownOf(listed({ ada: null }))).toEqual([]);
  });
});
