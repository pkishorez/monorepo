import { Page } from '@kestack/kabuki/routing';
import { ControlPage, ControlPageLive } from './control/page.tsx';
import { LibraryPage, LibraryPageLive } from './library/page.tsx';
import { StagePage, StagePageLive } from './stage/page.tsx';

export const Slides = Page.define({
  pages: {
    Library: LibraryPage,
    Control: ControlPage,
    Stage: StagePage,
  },
});

export const SlidesLive = Slides.build({
  pages: {
    Library: LibraryPageLive,
    Control: ControlPageLive,
    Stage: StagePageLive,
  },
});
