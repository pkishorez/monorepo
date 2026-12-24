import { Schema } from 'effect';
import type { KeptFile } from '@kestack/connect-sdk/ui';
import {
  toolsFor,
  VideoRow,
  youtubeLink,
} from '../../../server/rpc/library/contract/index.ts';
import type {
  ToolSeen,
  VideoFile,
} from '../../../server/rpc/library/contract/index.ts';
import { clock, spell, statusWords } from './words.ts';

export const Place = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  reachable: Schema.Boolean,
});

export type Place = typeof Place.Type;

export { VideoRow };

export const keptFile = (
  files: ReadonlyArray<KeptFile>,
  { computerId }: Place,
  file: VideoFile | null,
) =>
  files.find(
    (one) => one.computerId === computerId && one.path === file?.path,
  ) ?? null;

export const fileVideoId = (path: string) => path.split('/')[1];

export const isOnDevice = (
  files: ReadonlyArray<KeptFile>,
  computer: Place,
  file: VideoFile | null,
) => keptFile(files, computer, file)?.status._tag === 'Kept';

export const playsOffline = (
  files: ReadonlyArray<KeptFile>,
  computer: Place,
  { original, short }: VideoRow,
) =>
  [short?.file ?? null, original].some((file) =>
    isOnDevice(files, computer, file),
  );

export const videoTitle = ({ title, youtubeId }: VideoRow) =>
  title ?? youtubeLink(youtubeId).replace('https://www.', '');

export const toolMissing = (
  { status }: VideoRow,
  tools: ReadonlyArray<ToolSeen>,
) =>
  status._tag !== 'Waiting'
    ? null
    : (tools.find(
        ({ tool, state, fix }) =>
          fix !== null &&
          (state === 'Missing' || state === 'SignedOut') &&
          toolsFor(status.step).includes(tool),
      ) ?? null);

export const secondsCut = ({ original, seconds, short }: VideoRow) => {
  const whole = original?.seconds ?? seconds;
  return whole === null || !short?.file
    ? 0
    : Math.max(0, whole - short.file.seconds);
};

export const lengthWords = (video: VideoRow) => {
  const whole = video.original?.seconds ?? video.seconds;
  if (whole === null) return null;
  const cut = secondsCut(video);
  return cut < 1
    ? clock(whole)
    : `${clock(whole - cut)} · ${spell(cut)} shorter`;
};

export const videoLine = (
  computer: Place,
  video: VideoRow,
  tools: ReadonlyArray<ToolSeen>,
  files: ReadonlyArray<KeptFile>,
) => {
  if (video.status._tag === 'Ready')
    return playsOffline(files, computer, video)
      ? `${lengthWords(video)} · On this device`
      : lengthWords(video);
  if (!computer.reachable)
    return video.status._tag === 'Failed'
      ? statusWords(video.status)
      : 'Not finished yet';
  const missing = toolMissing(video, tools);
  return missing === null
    ? statusWords(video.status)
    : `Waiting for ${missing.tool}`;
};
