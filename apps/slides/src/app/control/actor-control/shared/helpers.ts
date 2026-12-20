import type {
  SlideMeta,
  Watched,
} from '../../../services/show-link/contract/index.ts';
import type { SourceInfo } from '../../../services/sources/contract/index.ts';

export const rematch = (
  watched: ReadonlyArray<Watched>,
  sources: ReadonlyArray<SourceInfo>,
): ReadonlyArray<Watched> =>
  watched.map((each) => {
    if (sources.some((source) => source.id === each.id)) return each;
    const sameApp = sources.filter((source) => source.app === each.app);
    const same =
      sameApp.find((source) => source.title === each.title) ??
      (sameApp.length === 1 ? sameApp[0] : undefined);
    return same
      ? { ...each, id: same.id, app: same.app, title: same.title }
      : each;
  });

const stepsAt = (slides: ReadonlyArray<SlideMeta>, slide: number) =>
  slides[slide]?.steps ?? 0;

export const stepped = (
  slides: ReadonlyArray<SlideMeta>,
  slide: number,
  step: number,
  by: 1 | -1,
) => {
  if (by === 1) {
    if (step < stepsAt(slides, slide)) return { slide, step: step + 1 };
    return slide + 1 < slides.length
      ? { slide: slide + 1, step: 0 }
      : { slide, step };
  }
  if (step > 0) return { slide, step: step - 1 };
  return slide > 0
    ? { slide: slide - 1, step: stepsAt(slides, slide - 1) }
    : { slide, step };
};
