import { Capacitor, registerPlugin } from '@capacitor/core';
import processor from './capture.js?url';
import { heard, type Wave } from './peaks.ts';
import { range, transaction } from './storage.ts';

export const rate = 16000;
type Key = { id: string };
interface Status {
  frames: number;
  state: 'recording' | 'paused' | 'stopped' | 'interrupted';
  wave: Wave;
}
interface Capture {
  readonly browser?: boolean;
  start(key: Key): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  stop(): Promise<void>;
  status(key: Key): Promise<Status>;
  read(
    request: Key & { start: number; length: number },
  ): Promise<Int16Array<ArrayBuffer>>;
  remove(key: Key): Promise<void>;
}
interface Native extends Omit<Capture, 'read'> {
  read(
    request: Key & { start: number; length: number },
  ): Promise<{ data: string }>;
}

function bytes(base64: string) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(base64);
  const text = atob(base64);
  const found = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) found[i] = text.charCodeAt(i);
  return found;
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
      return new Int16Array(bytes(data).buffer);
    },
  };
}

const ROW = 4096;

function useMicrophone() {
  const { audioSession } = navigator as { audioSession?: { type: string } };
  if (!audioSession) return () => {};
  const before = audioSession.type;
  audioSession.type = 'play-and-record';
  return () => {
    audioSession.type = before;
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
  private sound = heard();
  private fresh: Int16Array<ArrayBuffer>[] = [];
  private fill = 0;
  private writing = Promise.resolve();
  private failure: unknown;
  private flushed: (() => void) | undefined;
  private quiet = () => {};
  async start({ id }: Key) {
    if (this.active) throw new Error('Already recording');
    this.quiet = useMicrophone();
    const context = new AudioContext({ sampleRate: rate });
    const asking = navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1 },
    });
    try {
      const [stream] = await Promise.all([
        asking,
        context.audioWorklet.addModule(processor),
        context.resume(),
      ]);
      const node = new AudioWorkletNode(context, 'hybrid-capture', {
        channelCount: 1,
        channelCountMode: 'explicit',
      });
      this.active = { id, context, stream, node };
      this.frames = 0;
      this.sound = heard();
      this.failure = undefined;
      node.port.onmessage = ({
        data,
      }: MessageEvent<Int16Array<ArrayBuffer> | null>) => {
        if (!data) {
          this.flushed?.();
          return;
        }
        if (!data.length || this.failure) return;
        this.frames += data.length;
        this.sound.add(data);
        this.fresh.push(data);
        this.fill += data.length;
        if (this.fill >= ROW) this.keep(id);
      };
      node.onprocessorerror = () => this.close();
      stream.getAudioTracks()[0]!.onended = () => this.close();
      context
        .createMediaStreamSource(stream)
        .connect(node)
        .connect(context.destination);
    } catch (error) {
      this.active = undefined;
      void asking.then(
        (stream) => stream.getTracks().forEach((t) => t.stop()),
        () => {},
      );
      await context.close();
      this.quiet();
      throw error;
    }
  }
  private keep(id: string) {
    if (!this.fill) return;
    const row = new Int16Array(this.fill);
    let at = 0;
    for (const part of this.fresh) {
      row.set(part, at);
      at += part.length;
    }
    const start = this.frames - this.fill;
    this.fresh = [];
    this.fill = 0;
    this.writing = this.writing
      .then(async () => {
        if (!this.failure)
          await transaction(
            'samples',
            (s) => s.put(row, [id, start]),
            'readwrite',
          );
      })
      .catch((error: unknown) => {
        this.failure = error;
        this.close();
      });
  }
  private close() {
    const active = this.active;
    this.active = undefined;
    if (active) this.keep(active.id);
    active?.stream.getTracks().forEach((t) => t.stop());
    void active?.context.close();
    if (active) this.quiet();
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
        wave: this.sound.wave(),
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
      wave: { from: 0, peaks: [] },
      state: 'stopped',
    };
  }
  async read({ id, start, length }: Key & { start: number; length: number }) {
    if (this.active?.id === id) this.keep(id);
    await this.writing;
    const result = new Int16Array(length);
    const keys = IDBKeyRange.bound(
      [id, Math.max(0, start - ROW - 511)],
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
        if (row instanceof Int16Array && row.length < ROW + 512) {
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
