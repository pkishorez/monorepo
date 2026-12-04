import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ConnectServerHost } from '@kestack/connect-plugin';
import { Step } from '../../../../../../../../../../contract/index.ts';
import { Claude } from '../../../../../../../../../services/claude/contract/index.ts';
import { Disk } from '../../../../../../../../../services/disk/contract/index.ts';
import { Media } from '../../../../../../../../../services/media/contract/index.ts';
import { Speech } from '../../../../../../../../../services/speech/contract/index.ts';
import { YouTube } from '../../../../../../../../../services/youtube/contract/index.ts';
import { Library } from '../../../../../../../../capabilities/library/contract/index.ts';
import { Lanes } from '../../../../capabilities/lanes/contract/index.ts';

export const VideoShape = Actor.define('Video', {
  description:
    'One video being made, step by step, each step its own State: info, download, audio, transcribe, clean-up, render, transcripts and summary, each heavy or network step in its lane',
  requires: [
    Library,
    Lanes,
    YouTube,
    Media,
    Speech,
    Claude,
    Disk,
    ConnectServerHost,
  ],
  input: { id: Schema.String },
  model: { id: Schema.String },
  state: {
    Opening: {},
    Info: {},
    Download: {},
    Audio: {},
    Transcribe: {},
    CleanUp: {},
    Render: {},
    Transcripts: {},
    Summary: {},
  },
  message: { Reached: { step: Step } },
});
