import { View } from '@kestack/kabuki/react';
import { readSaved } from '../../logic/shared/index.ts';
import { data, init, StatusShape, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Status = StatusShape.build({
  init,
  on: updates,
  workers,
  data: { saved: readSaved, log: data.log },
});

export const StatusView = View.make(Status, (self) => <Body {...self} />);
