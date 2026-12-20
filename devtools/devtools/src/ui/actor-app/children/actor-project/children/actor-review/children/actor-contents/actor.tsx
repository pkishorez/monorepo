import { View } from '@kestack/kabuki/react';
import { Contents as ContentsData } from '../../../../../../../replica/index.js';
import { ContentsShape } from './shape.js';
import { Body } from './view/index.js';

export const Contents = ContentsShape.build({
  init: () => ({ model: {} }),
  on: {
    NextAsked: () => ({ emit: { _tag: 'Next' } }),
    PreviousAsked: () => ({ emit: { _tag: 'Previous' } }),
    Closed: () => ({ emit: { _tag: 'Closed' } }),
  },
  data: {
    contents: ContentsData.read(({ props }) => ({
      project: props.project,
      source: props.source,
      path: props.path,
    })),
  },
});

export const ContentsView = View.make(Contents, (self) => <Body {...self} />);
