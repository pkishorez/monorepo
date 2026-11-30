import { View } from '@kestack/kabuki/react';
import { readSaved } from '../../logic/shared/index.ts';
import { HomeShape, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Home = HomeShape.build({
  init: () => ({ model: {} }),
  on: updates,
  data: { saved: readSaved },
});

export const HomeView = View.make(Home, (self) => <Body {...self} />);
