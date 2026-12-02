import { View } from '@kestack/kabuki/react';
import { readSaved } from '../../logic/shared/index.ts';
import { init, SandboxShape, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Sandbox = SandboxShape.build({
  init,
  on: updates,
  workers,
  data: { saved: readSaved },
});

export const SandboxView = View.make(Sandbox, (self) => <Body {...self} />);
