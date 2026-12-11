import { View } from '@kestack/kabuki/react';
import {
  cutsArgsOf,
  init,
  OpenedShape,
  readCuts,
  readSummary,
  readTranscript,
  summaryArgsOf,
  transcriptArgsOf,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Opened = OpenedShape.build({
  init,
  on: updates,
  workers,
  data: {
    summary: { args: summaryArgsOf, read: readSummary },
    transcript: { args: transcriptArgsOf, read: readTranscript },
    cuts: { args: cutsArgsOf, read: readCuts },
  },
});

export const OpenedView = View.make(Opened, (self) => <Body {...self} />);
