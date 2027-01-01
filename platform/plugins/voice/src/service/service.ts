import { Context, Layer } from 'effect';
import { unavailableVoice } from './unavailable.ts';
import type { VoiceService } from './voice.ts';

export class Voice extends Context.Service<Voice, VoiceService>()(
  '@kestack/plugin-voice/Voice',
) {
  static readonly layer: Layer.Layer<Voice> = Layer.sync(Voice, () =>
    unavailableVoice('NoMicrophone'),
  );
}
