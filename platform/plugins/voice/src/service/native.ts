import type { Capture, Engine, VoicePlugin } from '../contract/index.ts';

const bytes = (base64: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.fromBase64
    ? Uint8Array.fromBase64(base64)
    : Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0));

export const nativeCapture = (plugin: VoicePlugin): Capture => ({
  isAllowed: () =>
    plugin.checkPermissions().then(
      ({ microphone }) => microphone === 'granted',
      () => false,
    ),
  start: (named) => plugin.start(named),
  pause: () => plugin.pause(),
  resume: () => plugin.resume(),
  stop: () => plugin.stop(),
  status: (named) => plugin.status(named),
  remove: (named) => plugin.remove(named),
  read: async (sound) =>
    new Int16Array(bytes((await plugin.read(sound)).data).buffer),
});

export const nativeEngine = (plugin: VoicePlugin): Engine => {
  let preparing: number | null = null;
  void plugin.addListener('preparing', ({ percent }) => {
    preparing = percent < 100 ? percent : null;
  });
  return {
    preparing: () => preparing,
    warm: () => plugin.warm(),
    hear: (part) => plugin.hear(part),
    close: () => void plugin.close().catch(() => {}),
  };
};
