import type { Score } from '../film/index.ts';
import type { Stage } from './stage/index.ts';
import { loadTracks, startTracks, type Track } from './sound.ts';

const STILL_SAMPLES = 8;
const CATCH_UP = 0.1;
const LOST = 0.1;

const heardAt = (audio: AudioContext, now: number) => {
  const { contextTime = 0, performanceTime = 0 } = audio.getOutputTimestamp();
  return performanceTime > 0
    ? contextTime + (now - performanceTime) / 1000
    : audio.currentTime - audio.baseLatency;
};

export interface Playing {
  readonly t: number;
  readonly playing: boolean;
}

export const makePlayer = (
  score: Score,
  stage: Stage,
  onChange: (now: Playing) => void,
) => {
  let t = 0;
  let context: AudioContext | undefined;
  let tracks: readonly Track[] = [];
  let playing: { readonly stop: () => void } | undefined;
  let frame = 0;
  let closed = false;

  const finish = async (at: number) => {
    await stage.settle(at);
    if (!closed && !playing && t === at) stage.drawFinished(at, STILL_SAMPLES);
  };
  const show = () => {
    stage.draw(t);
    onChange({ t, playing: playing !== undefined });
    if (!playing) void finish(t);
  };
  const stop = () => {
    playing?.stop();
    playing = undefined;
    cancelAnimationFrame(frame);
  };
  const pause = () => {
    stop();
    show();
  };
  const start = (audio: AudioContext) => {
    const silence = startTracks(tracks, audio, t);
    const since = audio.currentTime - t;
    let last = performance.now();
    playing = { stop: silence };
    const tick = (now: number) => {
      if (!playing) return;
      const next = t + Math.max(0, now - last) / 1000;
      const off = Math.max(t, heardAt(audio, now) - since) - next;
      last = now;
      t = Math.min(
        score.seconds,
        next + (Math.abs(off) > LOST ? off : off * CATCH_UP),
      );
      if (t >= score.seconds) return pause();
      show();
      frame = requestAnimationFrame(tick);
    };
    show();
    frame = requestAnimationFrame(tick);
  };

  return {
    show,
    redraw: () => {
      if (!playing) show();
    },
    pause,
    stop,
    play: async () => {
      if (playing) return;
      if (t >= score.seconds) t = 0;
      if (!context) {
        context = new AudioContext();
        tracks = await loadTracks(score, context);
      }
      await context.resume();
      start(context);
    },
    seek: (to: number) => {
      const audio = playing && context;
      stop();
      t = Math.min(score.seconds, Math.max(0, to));
      if (audio) start(audio);
      else show();
    },
    dispose: () => {
      closed = true;
      stop();
      void context?.close();
    },
  };
};

export type Player = ReturnType<typeof makePlayer>;
