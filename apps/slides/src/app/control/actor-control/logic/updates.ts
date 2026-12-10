import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type {
  SlideMeta,
  Watched,
} from '../../../services/show-link/contract/index.ts';
import type { SourceInfo } from '../../../services/sources/contract/index.ts';
import type { DeckEntry } from '../../../services/decks/contract/index.ts';
import type { ControlShape } from './shared/index.ts';
import { FIRST_STAGE_SIZE } from '../../../logic/shared/index.ts';
import { isWatched } from './shared/index.ts';
import {
  closeStage,
  openLibrary,
  openSettings,
  openStage,
  showStage,
  signal,
} from './commands.ts';

const titleOf = (decks: ReadonlyArray<DeckEntry>, deck: string | null) =>
  deck === null
    ? 'Windows only'
    : decks.find((each) => each.id === deck)?.title;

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

export const init: InitOf<typeof ControlShape> = ({ deck }) => ({
  model: {
    deck,
    decks: null,
    title: deck === null ? 'Windows only' : deck,
    slides: [],
    preview: 0,
    sources: null,
    permission: 'unknown',
    watched: [],
    follow: true,
    stageSize: FIRST_STAGE_SIZE,
    onTop: false,
    hidden: false,
    recalled: false,
    greetings: 0,
    selected: null,
    reloads: 0,
    reloading: false,
  },
  state: { _tag: 'Setup' },
});

export const updates: UpdatesOf<typeof ControlShape> = {
  Recalled: ({ watched, follow, stageSize, onTop }, { model }) => ({
    model: {
      watched:
        model.sources === null ? watched : rematch(watched, model.sources),
      follow,
      stageSize,
      onTop,
      recalled: true,
    },
  }),
  Listed: ({ sources, permission }, { model }) => ({
    model: {
      sources,
      permission,
      watched: rematch(model.watched, sources),
      reloading: false,
    },
  }),
  Reloaded: (_, { model }) => ({
    model: { reloads: model.reloads + 1, reloading: true },
  }),
  Loaded: ({ title, slides }) => ({ model: { title, slides } }),
  Catalogued: ({ decks }, { model }) => ({
    model: { decks, title: titleOf(decks, model.deck) ?? model.title },
  }),
  Switched: ({ deck }, { model }) =>
    deck === model.deck
      ? {}
      : {
          model: {
            deck,
            title: titleOf(model.decks ?? [], deck) ?? deck ?? 'Windows only',
            slides: [],
            preview: 0,
          },
        },
  Toggled: ({ source }, { model }) =>
    isWatched(model.watched, source.id)
      ? {
          model: {
            watched: model.watched.filter((each) => each.id !== source.id),
            selected: model.selected === source.id ? null : model.selected,
          },
        }
      : {
          model: {
            watched: [
              ...model.watched,
              { id: source.id, app: source.app, title: source.title },
            ],
            selected: source.id,
          },
        },
  Selected: ({ id }, { model }) => ({
    model: {
      selected: id !== null && isWatched(model.watched, id) ? id : null,
    },
  }),
  Framed: ({ id, frame }, { model }) => ({
    model: {
      watched: model.watched.map((each) =>
        each.id !== id
          ? each
          : frame === null
            ? { id: each.id, app: each.app, title: each.title }
            : { ...each, frame },
      ),
    },
  }),
  Followed: ({ follow }) => ({ model: { follow } }),
  Resized: ({ size }) => ({ model: { stageSize: size } }),
  DecksOpened: () => ({ command: openLibrary() }),
  Pinned: ({ onTop }) => ({ model: { onTop } }),
  Chosen: ({ pick }, { model }) => ({
    model:
      pick === 'follow' ? { follow: !model.follow } : { onTop: !model.onTop },
  }),
  Previewed: ({ slide }) => ({ model: { preview: slide } }),
  SettingsOpened: () => ({ command: openSettings() }),
};

export const setupUpdates: UpdatesOf<typeof ControlShape, 'Setup'> = {
  Started: (_, { model }) => ({
    state: { _tag: 'Playing' as const, report: null },
    model: { hidden: false },
    command: openStage({ deck: model.deck }),
  }),
  Went: ({ slide }) => ({ model: { preview: slide } }),
  Stepped: ({ by }, { model }) => ({
    model: {
      preview: Math.min(
        Math.max(0, model.preview + by),
        Math.max(0, model.slides.length - 1),
      ),
    },
  }),
};

const step = (
  model: { readonly slides: ReadonlyArray<SlideMeta> },
  report: { readonly slide: number; readonly step: number } | null,
  by: 1 | -1,
) => {
  const at = report ?? { slide: 0, step: 0 };
  return {
    command: signal({
      signal: { _tag: 'Went', ...stepped(model.slides, at.slide, at.step, by) },
    }),
  };
};

const ended = (
  model: { readonly preview: number },
  report: { readonly slide: number } | null,
) => ({
  state: { _tag: 'Setup' as const },
  model: { preview: report?.slide ?? model.preview, hidden: false },
});

export const playingUpdates: UpdatesOf<typeof ControlShape, 'Playing'> = {
  Hid: ({ hidden }) => ({
    model: { hidden },
    command: showStage({ visible: !hidden }),
  }),
  Went: ({ slide, step }) => ({
    command: signal({ signal: { _tag: 'Went', slide, step } }),
  }),
  Stepped: ({ by }, { model, state }) => step(model, state.report, by),
  Picked: ({ id }) => ({
    model: { selected: id },
    command: signal({ signal: { _tag: 'Picked', id } }),
  }),
  Ended: (_, { model, state }) => ({
    ...ended(model, state.report),
    command: closeStage(),
  }),
  StageChanged: ({ open }, { model, state }) =>
    open ? {} : ended(model, state.report),
  Heard: ({ signal: heard }, { model, state }) => {
    if (heard._tag === 'Hello')
      return { model: { greetings: model.greetings + 1 } };
    if (heard._tag === 'Stepped') return step(model, state.report, heard.by);
    if (heard._tag === 'Reported')
      return {
        state: {
          _tag: 'Playing' as const,
          report: {
            slide: heard.slide,
            step: heard.step,
            showing: heard.showing,
          },
        },
        ...(heard.slides.length > 0 && model.slides.length === 0
          ? { model: { slides: heard.slides } }
          : {}),
      };
    return {};
  },
};
