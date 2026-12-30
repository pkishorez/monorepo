import { Capacitor, registerPlugin } from '@capacitor/core';
import processor from './capture.js?url';
import { range, transaction } from './storage.ts';

export const rate = 16000;
type Key = { id: string };
interface Status {
  frames: number;
  state: 'recording' | 'paused' | 'stopped' | 'interrupted';
  level: number;
}
interface Capture {
  readonly browser?: boolean;
  start(key: Key): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  stop(): Promise<void>;
  status(key: Key): Promise<Status>;
  read(request: Key & { start: number; length: number }): Promise<Int16Array>;
  remove(key: Key): Promise<void>;
}
interface Native extends Omit<Capture, 'read'> {
  read(
    request: Key & { start: number; length: number },
  ): Promise<{ data: string }>;
}

export function capture(): Capture {
  if (!Capacitor.isNativePlatform()) return new BrowserCapture();
  const native = registerPlugin<Native>('HybridAudio');
  return {
    start: (key) => native.start(key),
    stop: () => native.stop(),
    pause: () => native.pause(),
    resume: () => native.resume(),
    status: (key) => native.status(key),
    remove: (key) => native.remove(key),
    async read(request) {
      const { data } = await native.read(request);
      return new Int16Array(
        Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer,
      );
    },
  };
}

class BrowserCapture implements Capture {
  readonly browser = true;
  private active:
    | {
        id: string;
        context: AudioContext;
        stream: MediaStream;
        node: AudioWorkletNode;
      }
    | undefined;
  private frames = 0;
  private level = 0;
  private writing = Promise.resolve();
  private failure: unknown;
  private flushed: (() => void) | undefined;
  async start({ id }: Key) {
    if (this.active) throw new Error('Already recording');
    const context = new AudioContext({ sampleRate: rate });
    let stream: MediaStream | undefined;
    try {
      await context.resume();
      await context.audioWorklet.addModule(processor);
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1 },
      });
      const node = new AudioWorkletNode(context, 'hybrid-capture', {
        channelCount: 1,
        channelCountMode: 'explicit',
      });
      this.active = { id, context, stream, node };
      this.frames = 0;
      this.failure = undefined;
      node.port.onmessage = ({ data }: MessageEvent<Int16Array | null>) => {
        if (!data) {
          this.flushed?.();
          return;
        }
        if (!data.length || this.failure) return;
        const start = this.frames;
        this.frames += data.length;
        this.level =
          data.reduce((max, n) => Math.max(max, Math.abs(n)), 0) / 32768;
        this.writing = this.writing
          .then(async () => {
            if (!this.failure)
              await transaction(
                'samples',
                (s) => s.put(data, [id, start]),
                'readwrite',
              );
          })
          .catch((error: unknown) => {
            this.failure = error;
            this.close();
          });
      };
      node.onprocessorerror = () => this.close();
      stream.getAudioTracks()[0]!.onended = () => this.close();
      context
        .createMediaStreamSource(stream)
        .connect(node)
        .connect(context.destination);
    } catch (error) {
      this.active = undefined;
      stream?.getTracks().forEach((t) => t.stop());
      await context.close();
      throw error;
    }
  }
  private close() {
    const active = this.active;
    this.active = undefined;
    active?.stream.getTracks().forEach((t) => t.stop());
    void active?.context.close();
    this.flushed?.();
  }
  async pause() {
    await this.active?.context.suspend();
  }
  async resume() {
    await this.active?.context.resume();
  }
  async stop() {
    const session = this.active;
    if (session) {
      session.stream.getTracks().forEach((t) => t.stop());
      if (session.context.state === 'running')
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 500);
          this.flushed = () => {
            clearTimeout(timer);
            resolve();
          };
          session.node.port.postMessage('flush');
        });
      this.close();
    }
    await this.writing;
    if (this.failure) throw this.failure;
  }
  async status({ id }: Key): Promise<Status> {
    if (this.active?.id === id) {
      const state = this.active.context.state;
      return {
        frames: this.frames,
        level: this.level,
        state: state === 'running' ? 'recording' : 'paused',
      };
    }
    await this.writing;
    const last = await transaction('samples', (s) =>
      s.openCursor(range(id), 'prev'),
    );
    return {
      frames: last
        ? Number((last.key as number[])[1]) + (last.value as Int16Array).length
        : 0,
      level: 0,
      state: 'stopped',
    };
  }
  async read({ id, start, length }: Key & { start: number; length: number }) {
    await this.writing;
    const result = new Int16Array(length);
    const keys = IDBKeyRange.bound(
      [id, Math.max(0, start - 511)],
      [id, start + length],
      false,
      true,
    );
    await transaction('samples', (store) => {
      const request = store.openCursor(keys);
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        const at = Number((cursor.key as IDBValidKey[])[1]) - start;
        const row: unknown = cursor.value;
        if (row instanceof Int16Array && row.length <= 512) {
          result.set(
            row.subarray(Math.max(0, -at), length - at),
            Math.max(0, at),
          );
        }
        cursor.continue();
      };
      return request;
    });
    return result;
  }
  async remove({ id }: Key) {
    await transaction('samples', (s) => s.delete(range(id)), 'readwrite');
  }
}
