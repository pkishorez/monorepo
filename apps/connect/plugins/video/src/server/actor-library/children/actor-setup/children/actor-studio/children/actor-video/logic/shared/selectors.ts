import type { InstanceOf } from '@kestack/kabuki/types';
import type { Step } from '../../../../../../../../../../contract/index.ts';
import type { VideoShape } from './shape.ts';

type Tag = InstanceOf<typeof VideoShape>['state']['_tag'];

const STATE_OF: Record<Step, Exclude<Tag, 'Opening'>> = {
  info: 'Info',
  download: 'Download',
  audio: 'Audio',
  transcribe: 'Transcribe',
  'clean-up': 'CleanUp',
  render: 'Render',
  transcripts: 'Transcripts',
  summary: 'Summary',
};

export const stateOf = (step: Step) => STATE_OF[step];
