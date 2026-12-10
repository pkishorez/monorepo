import { View } from '@kestack/kabuki/react';
import { SlidesLive } from './actor.ts';
import { ControlPageView } from './control/page.tsx';
import { LibraryPageView } from './library/page.tsx';
import { StagePageView } from './stage/page.tsx';

export const SlidesView = View.make(SlidesLive, ({ children }) =>
  children.Stage ? (
    <StagePageView instance={children.Stage} />
  ) : children.Control ? (
    <ControlPageView instance={children.Control} />
  ) : children.Library ? (
    <LibraryPageView instance={children.Library} />
  ) : null,
);
