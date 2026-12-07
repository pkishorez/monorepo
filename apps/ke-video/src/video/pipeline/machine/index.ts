/*
 * What a run asks of this computer: the programs it starts (yt-dlp, ffmpeg,
 * ffprobe) and how their output is read, the files it writes whole or not
 * at all, and the two models it talks to, Claude and the speech model,
 * each behind a small service a test can replace.
 */
export {
  exists,
  folder,
  move,
  readBytes,
  readJson,
  readText,
  remove,
  write,
  writeJson,
} from './disk.ts';
export {
  encoder,
  encoderArgs,
  probe,
  progressTime,
  selectFilter,
  silenceReader,
} from './ffmpeg.ts';
export { claude, Claude, Ears, ears } from './models.ts';
export { capture, Failed, lines, pipe } from './process.ts';
export {
  downloadArgs,
  downloaded,
  downloadLine,
  downloadProgress,
  infoArgs,
  readInfo,
  youtubeFailure,
} from './youtube.ts';

export type { Encoder, Probe } from './ffmpeg.ts';
export type { Heard, Listener } from './models.ts';
export type { Ended } from './process.ts';
export type { Info } from './youtube.ts';
