import type { PluginListenerHandle } from '@capacitor/core';
import { nativePlugin } from '@kestack/web-platform/plugins';
import { Option } from 'effect';
import type { Engine, Part, Said } from './engine.ts';

interface Native {
  warm(): Promise<void>;
  hear(part: Part): Promise<Said>;
  close(): Promise<void>;
  addListener(
    event: 'progress',
    listener: (now: { percent: number }) => void,
  ): Promise<PluginListenerHandle>;
}

export const appleEngine = (): Option.Option<Engine> =>
  Option.map(nativePlugin<Native>('HybridSpeech'), (native) => {
    let progress = 0;
    void native.addListener('progress', ({ percent }) => {
      progress = percent;
    });
    return {
      name: 'Apple',
      progress: () => progress,
      warm: () => void native.warm().catch(() => {}),
      hear: (part) => native.hear(part),
      close: () => void native.close().catch(() => {}),
    };
  });
