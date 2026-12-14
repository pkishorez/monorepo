import { describe, expect, it } from 'vitest';
import { cleanLink, sameLink } from '../../../../actions.ts';
import { installLine } from '../../setup/real/index.ts';
import {
  downloadArgs,
  fileOf,
  infoArgs,
  infoOf,
  progressTracker,
  whyOf,
} from '../real/index.ts';

describe('asking yt-dlp', () => {
  it('passes the link last, after --, and prefers mp4 up to 1080p', () => {
    const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    for (const args of [infoArgs(url), downloadArgs(url, '/tmp/x')]) {
      expect(args.slice(-2)).toEqual(['--', url]);
      expect(args).toContain('--no-playlist');
      expect(args.join(' ')).toContain('[height<=1080]');
      expect(args.join(' ')).toContain('--merge-output-format mp4');
    }
    expect(downloadArgs(url, '/tmp/x')).toContain('/tmp/x/video.%(ext)s');
  });

  it('asks for the sound alone when only a summary is wanted', () => {
    const args = downloadArgs('https://vimeo.com/1', '/tmp/x', true).join(' ');
    expect(args).toContain('--format ba[ext=m4a]/ba/b ');
    expect(args).not.toContain('height');
  });

  it('reads what a video is from its JSON', () => {
    expect(
      infoOf({
        title: ' A talk ',
        uploader: 'Ada',
        duration: 212.4,
        thumbnail: 'https://i.example.com/t.jpg',
        requested_formats: [{}, {}],
        language: 'en',
      }),
    ).toEqual({
      title: 'A talk',
      channel: 'Ada',
      duration: 212,
      thumbnail: 'https://i.example.com/t.jpg',
      parts: 2,
      language: 'en',
    });
    expect(infoOf(null)).toEqual({
      title: null,
      channel: null,
      duration: null,
      thumbnail: null,
      parts: 1,
      language: null,
    });
  });

  it('follows the progress of a video and its audio as one', () => {
    const tracked = progressTracker(2);
    expect(tracked('progress 0 1000')).toBe(0);
    expect(tracked('progress 500 1000')).toBe(0.25);
    expect(tracked('progress 1000 1000')).toBe(0.5);
    expect(tracked('progress 10 100')).toBeCloseTo(0.55);
    expect(tracked('progress 100 100')).toBe(1);
    expect(tracked('progress 5 NA')).toBeNull();
    expect(tracked('[Merger] Merging formats')).toBeNull();
  });

  it('finds the file it wrote, and why it failed', () => {
    expect(fileOf(['progress 1 1', 'file /tmp/x/video.mp4'])).toBe(
      '/tmp/x/video.mp4',
    );
    expect(fileOf(['progress 1 1'])).toBeNull();
    expect(
      whyOf(['WARNING: slow', 'ERROR: [youtube] abc: Item unavailable', ''], 1),
    ).toBe('[youtube] abc: Item unavailable');
    expect(whyOf([], 2)).toBe('yt-dlp stopped with code 2');
  });

  it.each([
    ['darwin', ['yt-dlp', 'ffmpeg'], 'brew install yt-dlp ffmpeg'],
    ['darwin', ['ffmpeg'], 'brew install ffmpeg'],
    ['win32', ['yt-dlp'], 'winget install yt-dlp.yt-dlp'],
    [
      'linux',
      ['yt-dlp', 'ffmpeg'],
      'pipx install yt-dlp && sudo apt install ffmpeg',
    ],
  ] as const)('on %s, missing %j, says %s', (platform, missing, line) => {
    expect(installLine(platform, missing)).toBe(line);
  });
});

describe('a video link', () => {
  it.each([
    ['https://www.youtube.com/watch?v=abc_1', 'youtube:abc_1'],
    ['https://youtu.be/abc_1', 'youtube:abc_1'],
    ['https://youtube.com/shorts/abc_1', 'youtube:abc_1'],
    ['https://vimeo.com/channels/staff/76979871', 'vimeo:76979871'],
    ['https://player.vimeo.com/video/76979871', 'vimeo:76979871'],
    ['https://cdn.example.com/a/talk.mp4/', 'cdn.example.com/a/talk.mp4'],
  ])('%s is the same video as %s', (link, key) => {
    expect(sameLink(link)).toBe(key);
  });

  it.each([
    ['youtu.be/abc?si=x#t=3', 'https://youtu.be/abc'],
    ['javascript:alert(1)', null],
    ['nothing', null],
  ])('%s is kept as %s', (given, kept) => {
    expect(cleanLink(given)).toBe(kept);
  });
});
