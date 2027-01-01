import {
  type BigPictureParts,
  voiceIn,
} from '../../../shared/big-picture/index.ts';
import { END } from './end.ts';
import { topics } from './topics/index.ts';
import told from './voice/voice.json';

export const stdToolkit: BigPictureParts = {
  topics,
  end: END,
  voice: voiceIn(
    told,
    import.meta.glob<string>('./voice/*.m4a', {
      eager: true,
      query: '?url',
      import: 'default',
    }),
  ),
};
