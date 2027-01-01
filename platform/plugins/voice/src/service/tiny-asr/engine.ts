/// <reference types="vite/client" />
import type { Engine, Part, Said } from '../../contract/index.ts';
import type { Reply, Request } from './messages.ts';
import program from './tinyasr.wasm?url';
import TinyWorker from './worker.js?worker&inline';

export const tinyEngine = (
  samples: (part: Part) => Promise<Int16Array<ArrayBuffer>>,
): Engine => {
  let worker: Worker | undefined;
  let preparing: number | null = null;
  let waiting: PromiseWithResolvers<Said> | undefined;
  const fail = (error: Error) => {
    worker?.terminate();
    worker = undefined;
    preparing = null;
    waiting?.reject(error);
    waiting = undefined;
  };
  const running = () => {
    if (worker) return worker;
    worker = new TinyWorker();
    worker.onerror = ({ message }) => fail(new Error(message));
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if ('error' in data) fail(new Error(data.error));
      else if ('preparing' in data) preparing = data.preparing;
      else waiting?.resolve(data);
    };
    const load: Request = { program: new URL(program, location.href).href };
    worker.postMessage(load);
    return worker;
  };
  return {
    preparing: () => preparing,
    warm: async () => void running(),
    hear: async (part) => {
      const pcm = await samples(part);
      waiting = Promise.withResolvers<Said>();
      const { promise } = waiting;
      const { isFirst, isLast } = part;
      const heard: Request = { pcm, isFirst, isLast };
      running().postMessage(heard, [pcm.buffer]);
      return promise;
    },
    close: () => fail(new Error('The words were no longer wanted.')),
  };
};
