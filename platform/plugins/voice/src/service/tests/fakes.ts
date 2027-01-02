import { vi } from 'vitest';
import type { Reply, Request } from '../tiny-asr/index.ts';

export type Heard = Exclude<Request, { program: string }>;

export const listenInPage = (answer: (heard: Heard) => Reply) => {
  vi.stubGlobal('location', { href: 'https://voice.test/' });
  vi.stubGlobal(
    'Worker',
    class {
      onmessage = vi.fn<(event: { data: Reply }) => void>();
      postMessage(request: Request) {
        if ('program' in request) return;
        const data = answer(request);
        queueMicrotask(() => this.onmessage({ data }));
      }
      terminate() {}
    },
  );
};

export const plugInMicrophone = () => {
  const held = new Set<string>();
  let isAllowed = true;
  let answer = Promise.resolve();
  let listening = 0;
  let opens = true;
  let isCapturing = false;
  let isOpened = false;
  let flushes = 0;
  const port = {
    onmessage: vi.fn<(event: { data: Int16Array | null }) => void>(),
    postMessage: () => {
      flushes += 1;
      port.onmessage({ data: null });
    },
  };
  const contexts = new Set<{ state: string }>();
  const track = {
    stop: () => {
      listening = 0;
    },
    onended: () => {},
  };
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia: async () => {
        await answer;
        if (!isAllowed) throw new DOMException('no', 'NotAllowedError');
        isCapturing = true;
        listening = 1;
        return { getTracks: () => [track], getAudioTracks: () => [track] };
      },
    },
    locks: {
      query: async () => ({ held: [...held].map((name) => ({ name })) }),
      request: async (
        name: string,
        _: object,
        run: (lock: object | null) => Promise<void>,
      ) => {
        if (held.has(name)) return run(null);
        held.add(name);
        await run({});
        held.delete(name);
      },
    },
  });
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'running';
      constructor() {
        contexts.add(this);
      }
      audioWorklet = { addModule: async () => {} };
      createMediaStreamSource() {
        return { connect: (node: unknown) => node };
      }
      async suspend() {
        this.state = 'suspended';
      }
      resume() {
        if (!isCapturing) return new Promise<void>(() => {});
        this.state = 'running';
        return Promise.resolve();
      }
      async close() {
        this.state = 'closed';
        contexts.delete(this);
      }
    },
  );
  vi.stubGlobal(
    'AudioWorkletNode',
    class {
      port = port;
      connect() {
        if (opens) firstSound();
      }
    },
  );
  const firstSound = () => {
    isOpened = true;
    port.onmessage({ data: new Int16Array(1) });
  };
  const hearsSound = (data: Int16Array) => {
    port.onmessage({ data: isOpened ? data.subarray(1) : data });
    isOpened = false;
  };
  return {
    hears: (frames: number) => hearsSound(new Int16Array(frames).fill(3000)),
    hearsSound,
    flushes: () => flushes,
    isListening: () => listening === 1,
    asksFirst: () => {
      const { promise, resolve } = Promise.withResolvers<void>();
      answer = promise;
      return resolve;
    },
    givesNoSound: () => {
      opens = false;
    },
    givesSound: () => {
      opens = true;
    },
    firstSound,
    isCalled: () => contexts.forEach((one) => (one.state = 'interrupted')),
    isRefused: () => {
      isAllowed = false;
    },
    isTaken: () => track.onended(),
    isInAnotherTab: () => held.add('kestack-voice'),
  };
};
