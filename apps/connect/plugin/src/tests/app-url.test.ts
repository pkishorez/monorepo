import { describe, expect, it } from 'vitest';
import { Plugin } from '../ui/index.ts';

describe('Plugin.appUrl', () => {
  it('names another Plugin beside this one, on the same stage', () => {
    expect(
      Plugin.appUrl(
        'video',
        { add: 'https://youtu.be/a?b=1' },
        'https://bookmarks-plugin.kishore.app/?x=1',
      ),
    ).toBe(
      'https://video-plugin.kishore.app/?add=https%3A%2F%2Fyoutu.be%2Fa%3Fb%3D1',
    );
    expect(
      Plugin.appUrl('video', {}, 'https://pr12-bookmarks-plugin.kishore.app/'),
    ).toBe('https://pr12-video-plugin.kishore.app/');
    expect(
      Plugin.appUrl('video', {}, 'http://demo-todos-plugin.kishore.test:8787/'),
    ).toBe('http://demo-video-plugin.kishore.test:8787/');
  });

  it('gives null away from a Plugin page', () => {
    expect(Plugin.appUrl('video', {}, 'https://connect.kishore.app/')).toBe(
      null,
    );
    expect(Plugin.appUrl('video', {}, 'http://localhost:5173/')).toBe(null);
    expect(Plugin.appUrl('video')).toBe(null);
  });
});
