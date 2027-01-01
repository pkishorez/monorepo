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
  const port = {
    onmessage: vi.fn<(event: { data: Int16Array | null }) => void>(),
    postMessage: () => port.onmessage({ data: null }),
  };
  const contexts = new Set<{ state: string }>();
  const track = { stop: () => {}, onended: () => {} };
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia: async () => {
        if (!isAllowed) throw new DOMException('no', 'NotAllowedError');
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
      async resume() {
        this.state = 'running';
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
      connect() {}
    },
  );
  return {
    hears: (frames: number) =>
      port.onmessage({ data: new Int16Array(frames).fill(3000) }),
    hearsSound: (data: Int16Array) => port.onmessage({ data }),
    isCalled: () => contexts.forEach((one) => (one.state = 'interrupted')),
    isRefused: () => {
      isAllowed = false;
    },
    isTaken: () => track.onended(),
    isInAnotherTab: () => held.add('kestack-voice'),
  };
};
