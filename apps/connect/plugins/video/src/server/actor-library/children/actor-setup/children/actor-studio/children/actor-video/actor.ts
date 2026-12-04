import {
  init,
  making,
  openingWorkers,
  updates,
  VideoShape,
} from './logic/index.ts';

export const Video = VideoShape.build({
  init,
  on: updates,
  states: {
    Opening: { workers: openingWorkers },
    Info: { workers: making('info') },
    Download: { workers: making('download') },
    Audio: { workers: making('audio') },
    Transcribe: { workers: making('transcribe') },
    CleanUp: { workers: making('clean-up') },
    Render: { workers: making('render') },
    Transcripts: { workers: making('transcripts') },
    Summary: { workers: making('summary') },
  },
});
