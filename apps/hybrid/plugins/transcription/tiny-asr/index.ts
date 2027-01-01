import type { Engine, Part, Said } from '../engine.ts';

export function tinyEngine(
  samples: (part: Part) => Promise<Int16Array<ArrayBuffer>>,
): Engine {
  let worker: Worker | undefined;
  let progress = 0;
  let settle:
    | { resolve: (said: Said) => void; reject: (error: Error) => void }
    | undefined;
  const close = () => {
    worker?.terminate();
    worker = undefined;
    progress = 0;
    settle?.reject(new Error('Transcription closed'));
    settle = undefined;
  };
  const fail = (error: Error) => {
    settle?.reject(error);
    close();
  };
  const running = () => {
    if (worker) return worker;
    worker = new Worker(new URL('./worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onerror = (e) => fail(new Error(e.message));
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if ('error' in data) fail(new Error(data.error));
      else if ('progress' in data) progress = data.progress;
      else settle?.resolve(data);
    };
    return worker;
  };
  return {
    name: 'TinyASR',
    progress: () => progress,
    warm: () => void running(),
    async hear(part) {
      const pcm = await samples(part);
      const { first, last } = part;
      return new Promise<Said>((resolve, reject) => {
        settle = { resolve, reject };
        const sound: Sound = { pcm, first, last };
        running().postMessage(sound, [pcm.buffer]);
      });
    },
    close,
  };
}

export interface Sound {
  pcm: Int16Array<ArrayBuffer>;
  first: boolean;
  last: boolean;
}
export type Reply = Said | { progress: number } | { error: string };
