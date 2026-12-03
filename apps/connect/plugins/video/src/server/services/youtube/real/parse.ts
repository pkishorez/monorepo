import { join } from 'node:path';
import type { Info, Started } from '../contract/index.ts';

export const FORMAT = [
  'bv*[vcodec^=avc1][height<=1080]+ba[ext=m4a]',
  'bv*[height<=1080][ext=mp4]+ba[ext=m4a]',
  'b[height<=1080][ext=mp4]',
  'b',
].join('/');

export const infoArgs = (url: string): ReadonlyArray<string> => [
  '-J',
  '--no-playlist',
  '--no-warnings',
  '-f',
  FORMAT,
  url,
];

export const ORIGINAL = 'original';

export const downloadArgs = (
  url: string,
  folder: string,
  format: string | null = null,
): ReadonlyArray<string> => [
  '-f',
  format === null ? FORMAT : `${format}/${FORMAT}`,
  '--merge-output-format',
  'mp4',
  '--remux-video',
  'mp4',
  '--newline',
  '--no-playlist',
  '--no-mtime',
  '-o',
  join(folder, `${ORIGINAL}.%(ext)s`),
  url,
];

const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {};

const text = (value: unknown) => (typeof value === 'string' ? value : null);
const number = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

const thumbnailsOf = (info: Record<string, unknown>): ReadonlyArray<string> => {
  const listed = Array.isArray(info['thumbnails'])
    ? info['thumbnails']
        .map(record)
        .map((thumbnail) => text(thumbnail['url']))
        .filter((url): url is string => url !== null)
        .reverse()
    : [];
  const named = text(info['thumbnail']);
  const jpeg = (url: string) => /\.jpe?g(?:[?#]|$)/i.test(url);
  return [
    ...new Set([
      ...listed.filter(jpeg),
      ...(named === null ? [] : [named]),
      ...listed,
    ]),
  ];
};

const bitrateSize = (kbps: number | null, seconds: number | null) =>
  kbps === null || seconds === null ? null : Math.round(kbps * 125 * seconds);

export const readInfo = (json: unknown): Info => {
  const info = record(json);
  const formats = Array.isArray(info['requested_formats'])
    ? info['requested_formats'].map(record)
    : [info];
  const chapters = Array.isArray(info['chapters'])
    ? info['chapters'].map(record)
    : [];
  return {
    id: text(info['id']) ?? '',
    title: text(info['title']) ?? text(info['fulltitle']) ?? 'Untitled',
    channel:
      text(info['channel']) ?? text(info['uploader']) ?? 'Unknown channel',
    duration: number(info['duration']) ?? 0,
    description: text(info['description']) ?? '',
    chapters: chapters.map((chapter) => ({
      title: text(chapter['title']) ?? '',
      start: number(chapter['start_time']) ?? 0,
      end: number(chapter['end_time']) ?? 0,
    })),
    live: info['is_live'] === true || info['live_status'] === 'is_upcoming',
    thumbnails: thumbnailsOf(info),
    format: text(info['format_id']),
    height:
      number(info['height']) ??
      formats.map((f) => number(f['height'])).find((h) => h !== null) ??
      null,
    parts: formats.map(
      (f) =>
        number(f['filesize']) ??
        number(f['filesize_approx']) ??
        bitrateSize(number(f['tbr']), number(info['duration'])),
    ),
  };
};

export type DownloadLine =
  | { readonly _tag: 'Part'; readonly file: string; readonly done: boolean }
  | {
      readonly _tag: 'Percent';
      readonly percent: number;
      readonly bytes: number | null;
    }
  | { readonly _tag: 'Other' };

const UNITS: Readonly<Record<string, number>> = {
  B: 1,
  KiB: 1024,
  MiB: 1024 ** 2,
  GiB: 1024 ** 3,
  TiB: 1024 ** 4,
};

export const downloadLine = (line: string): DownloadLine => {
  const destination = /^\[download\] Destination: (.+)$/.exec(line)?.[1];
  if (destination !== undefined)
    return { _tag: 'Part', file: destination, done: false };
  const already = /^\[download\] (.+) has already been downloaded/.exec(
    line,
  )?.[1];
  if (already !== undefined) return { _tag: 'Part', file: already, done: true };
  const percent = /^\[download\]\s+(\d+(?:\.\d+)?)%/.exec(line)?.[1];
  if (percent === undefined) return { _tag: 'Other' };
  const of = /% of\s+~?\s*(\d+(?:\.\d+)?)\s*(B|KiB|MiB|GiB|TiB)\b/.exec(line);
  const bytes = of === null ? null : Math.round(Number(of[1]) * UNITS[of[2]!]!);
  const fragments = /\(frag (\d+)\/(\d+)\)/.exec(line);
  return {
    _tag: 'Percent',
    percent:
      fragments === null || Number(fragments[2]) === 0
        ? Number(percent) / 100
        : Number(fragments[1]) / Number(fragments[2]),
    bytes,
  };
};

export const downloaded = (
  parts: ReadonlyArray<number | null>,
  part: number,
  percent: number,
): number => {
  if (parts.length === 0) return Math.min(1, percent);
  const count = parts.length;
  const at = Math.min(part, count - 1);
  const sizes = parts.every((p): p is number => p !== null && p > 0)
    ? parts
    : Array.from({ length: count }, () => 1);
  const total = sizes.reduce((sum, s) => sum + s, 0);
  const before = sizes.slice(0, at).reduce((sum, s) => sum + s, 0);
  return Math.min(1, (before + percent * sizes[at]!) / total);
};

export interface DownloadStep {
  readonly progress: number | null;
  readonly started: Started | null;
}

export const downloadProgress = (estimates: ReadonlyArray<number | null>) => {
  const sizes: Array<number | null> = [...estimates];
  let part = -1;
  let file = '';
  let announced = -1;
  let furthest = 0;
  const whatOf = (name: string) =>
    /\.(m4a|mp3|opus|aac|ogg)$/i.test(name)
      ? ('sound' as const)
      : sizes.length > 1
        ? ('picture' as const)
        : ('video' as const);
  return (line: string): DownloadStep => {
    const read = downloadLine(line);
    if (read._tag === 'Other') return { progress: null, started: null };
    if (read._tag === 'Part') {
      part += 1;
      file = read.file;
      if (part >= sizes.length) sizes.push(null);
      if (!read.done) return { progress: null, started: null };
      furthest = Math.max(furthest, downloaded(sizes, part, 1));
      return { progress: furthest, started: null };
    }
    const at = Math.max(0, part);
    if (at >= sizes.length) sizes.push(null);
    if (read.bytes !== null && read.bytes > 0) sizes[at] = read.bytes;
    furthest = Math.max(furthest, downloaded(sizes, at, read.percent));
    const started =
      announced < at ? { what: whatOf(file), bytes: sizes[at] ?? null } : null;
    announced = Math.max(announced, at);
    return { progress: furthest, started };
  };
};

const BOT = /sign in to confirm/i;

const CHANGED = [
  /unable to extract/i,
  /nsig|signature/i,
  /http error 403/i,
  /requested format is not available/i,
  /player/i,
  /please report this issue/i,
];

export const youtubeFailure = (
  doing: string,
  tail: ReadonlyArray<string>,
): string => {
  const errors = tail.filter((line) => line.startsWith('ERROR:'));
  const shown = (errors.length > 0 ? errors : tail).slice(-3).join('\n');
  const advice = BOT.test(shown)
    ? "YouTube wants a signed-in browser: let yt-dlp use your browser's cookies from the video Plugin's Setup, then resume."
    : CHANGED.some((pattern) => pattern.test(shown))
      ? 'YouTube may have changed: update yt-dlp with `brew upgrade yt-dlp`, then resume.'
      : null;
  return [`yt-dlp could not ${doing}.`, shown === '' ? null : shown, advice]
    .filter((line) => line !== null)
    .join('\n');
};
