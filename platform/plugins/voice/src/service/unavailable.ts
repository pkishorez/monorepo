import { Effect, Stream } from 'effect';
import { VoiceError, type VoiceService, type VoiceSupport } from './voice.ts';

type Reason = Extract<VoiceSupport, { _tag: 'Unavailable' }>['reason'];

const WHY: Record<Reason, string> = {
  NoMicrophone: 'There is no microphone here.',
  AppLacksPlugin: 'This app is too old to use the microphone.',
};

export const unavailableVoice = (reason: Reason): VoiceService => {
  const refused = Effect.fail(
    new VoiceError({ reason: 'Failed', why: WHY[reason] }),
  );
  return {
    support: Stream.succeed({ _tag: 'Unavailable', reason }),
    warm: Effect.void,
    record: () => refused,
    current: Effect.succeed(null),
    notes: {
      list: Effect.succeed([]),
      playback: () => refused,
      write: () => Stream.empty,
      remove: () => Effect.void,
      keepOnly: () => Effect.void,
    },
  };
};
