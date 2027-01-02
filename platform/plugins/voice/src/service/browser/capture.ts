/// <reference types="vite/client" />
import type {
  Capture,
  CaptureStatus,
  Named,
  Sound,
} from '../../contract/index.ts';
import { heard, RATE, transaction } from '../shared/index.ts';
import worklet from './worklet.js?url';

const LOCK = 'kestack-voice';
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

const samplesOf = (id: string) =>
  IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]);

const withCode = (code: string, message: string) =>
  Object.assign(new Error(message), { code });

const whyNot = (error: unknown) =>
  error instanceof DOMException &&
  (error.name === 'NotAllowedError' || error.name === 'SecurityError')
    ? withCode('Refused', 'The microphone is not allowed.')
    : error;

const reserve = () =>
  new Promise<() => void>((resolve, reject) => {
    if (!navigator.locks) {
      resolve(() => {});
      return;
    }
    navigator.locks
      .request(LOCK, { ifAvailable: true }, (lock) => {
        if (!lock) throw withCode('Busy', 'Another tab is recording.');
        return new Promise<void>((free) => resolve(free));
      })
      .catch(reject);
  });

const isTakenElsewhere = async () => {
  const { held = [] } = (await navigator.locks?.query()) ?? {};
  return held.some(({ name }) => name === LOCK);
};

export class BrowserCapture implements Capture {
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
  private giveUp = () => {};
  async isAllowed() {
    const microphone = await navigator.permissions
      ?.query({ name: 'microphone' })
      .catch(() => null);
    return microphone?.state === 'granted';
  }
  async start({ id }: Named) {
    if (this.active) throw withCode('Busy', 'Already recording.');
    const free = await reserve();
    const quiet = useMicrophone();
    this.quiet = () => {
      quiet();
      free();
    };
    const context = new AudioContext({ sampleRate: RATE });
    const asking = navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1 },
    });
    const givenUp = new Promise<never>((_, reject) => {
      this.giveUp = () =>
        reject(withCode('Failed', 'The recording was given up.'));
    });
    try {
      const [stream] = await Promise.race([
        Promise.all([
          asking,
          context.audioWorklet.addModule(worklet),
          asking.then(() => context.resume()),
        ]),
        givenUp,
      ]);
      const node = new AudioWorkletNode(context, 'kestack-voice', {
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
      void context.close();
      this.quiet();
      throw whyNot(error);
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
    this.giveUp();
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
  async status({ id }: Named): Promise<CaptureStatus> {
    if (this.active?.id === id) {
      const state = this.active.context.state;
      return {
        frames: this.frames,
        wave: this.sound.wave(),
        state: state === 'running' ? 'Recording' : 'Paused',
      };
    }
    await this.writing;
    const last = await transaction('samples', (s) =>
      s.openCursor(samplesOf(id), 'prev'),
    );
    return {
      frames: last
        ? Number((last.key as number[])[1]) + (last.value as Int16Array).length
        : 0,
      wave: { from: 0, peaks: [] },
      state: (await isTakenElsewhere()) ? 'Elsewhere' : 'Stopped',
    };
  }
  async read({ id, start, length }: Sound) {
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
  async remove({ id }: Named) {
    await transaction('samples', (s) => s.delete(samplesOf(id)), 'readwrite');
  }
}
