import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
} from 'mediabunny';
import type { Score } from '../film/index.ts';
import type { Stage } from './stage/index.ts';
import { loadTracks, startTracks } from './sound.ts';

const RATE = 48_000;

const mixSound = async (score: Score) => {
  const room = new OfflineAudioContext(
    2,
    Math.ceil(score.seconds * RATE),
    RATE,
  );
  startTracks(await loadTracks(score, room), room, 0);
  return room.startRendering();
};

export const saveVideo = async (
  score: Score,
  stage: Stage,
  {
    fps = 60,
    samples = 4,
    onProgress,
  }: {
    readonly fps?: number;
    readonly samples?: number;
    readonly onProgress?: (share: number) => void;
  } = {},
): Promise<Blob> => {
  const target = new BufferTarget();
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target,
  });
  const picture = new CanvasSource(stage.canvas, {
    codec: 'avc',
    bitrate: 10e6,
    keyFrameInterval: 1,
  });
  output.addVideoTrack(picture, { frameRate: fps });
  const heard =
    score.lines.some((line) => line.file) || score.sounds.length > 0;
  const sound = new AudioBufferSource({ codec: 'aac', bitrate: 160e3 });
  if (heard) output.addAudioTrack(sound);
  await output.start();
  if (heard) await sound.add(await mixSound(score));
  const frames = Math.floor(score.seconds * fps);
  for (let frame = 0; frame < frames; frame += 1) {
    await stage.settle(frame / fps);
    stage.drawFinished(frame / fps, samples);
    await picture.add(frame / fps, 1 / fps);
    onProgress?.((frame + 1) / frames);
  }
  await output.finalize();
  if (!target.buffer) throw new Error('The video came out empty');
  return new Blob([target.buffer], { type: 'video/mp4' });
};
