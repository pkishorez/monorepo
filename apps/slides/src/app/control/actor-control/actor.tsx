import { View } from '@kestack/kabuki/react';
import type { InstanceOf } from '@kestack/kabuki/types';
import { FIRST_STAGE_SIZE } from '../../shared/index.ts';
import type { DeckEntry, SlideMeta } from '../../shared/index.ts';
import {
  catalogue,
  closeStage,
  configure,
  describeStage,
  keep,
  list,
  listen,
  openLibrary,
  openSettings,
  openStage,
  pin,
  picks,
  recall,
  showStage,
  signal,
  watchStage,
} from './effects.ts';
import { ControlShape } from './shape.ts';
import {
  currentSlide,
  isWatched,
  liveWindow,
  rematch,
  selectedWindow,
  showSummary,
  stepped,
  unwatchedSources,
  watchedSources,
} from './shared/index.ts';
import { Body } from './view/index.ts';

const titleOf = (decks: ReadonlyArray<DeckEntry>, deck: string | null) =>
  deck === null
    ? 'Windows only'
    : decks.find((each) => each.id === deck)?.title;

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

const stageMenu = (self: InstanceOf<typeof ControlShape>) => {
  const { model, state } = self;
  const showing =
    state._tag === 'Playing' && state.report?.showing._tag === 'Live'
      ? state.report.showing.id
      : state._tag === 'Playing' && state.report?.showing._tag === 'Waiting'
        ? ''
        : null;
  const windows = watchedSources(self)
    .filter((each) => each.source !== null)
    .map((each) => ({
      id: each.id,
      label: each.title ? `${each.app} — ${each.title}` : each.app,
    }));
  return {
    onTop: model.onTop,
    follow: model.follow,
    showing,
    choices: [
      ...(model.deck === null ? [] : [{ id: null, label: 'Slides' }]),
      ...windows,
    ],
  };
};

export const Control = ControlShape.build({
  init: ({ deck }) => ({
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
  }),
  on: {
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
  },
  workers: {
    recall: { run: recall },
    list: {
      each: ({ state, model }) => [`${state._tag}:${model.reloads}`],
      run: list,
    },
    keep: {
      each: ({ model }) =>
        model.recalled
          ? [
              JSON.stringify({
                watched: model.watched,
                follow: model.follow,
                stageSize: model.stageSize,
                onTop: model.onTop,
              }),
            ]
          : [],
      run: keep,
    },
    pin: {
      each: ({ model }) => (model.recalled ? [String(model.onTop)] : []),
      run: pin,
    },
    catalogue: { run: catalogue },
    picks: { run: picks },
    menu: {
      each: (self) => [JSON.stringify(stageMenu(self))],
      run: describeStage,
    },
    stage: { run: watchStage },
  },
  states: {
    Setup: {
      on: {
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
      },
    },
    Playing: {
      on: {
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
          if (heard._tag === 'Stepped')
            return step(model, state.report, heard.by);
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
      },
      workers: {
        link: { run: listen },
        configure: {
          each: ({ model }) => [
            JSON.stringify({
              deck: model.deck,
              watched: model.watched,
              follow: model.follow,
              stageSize: model.stageSize,
              greetings: model.greetings,
            }),
          ],
          run: configure,
        },
      },
    },
  },
});

export const ControlView = View.make(Control, (self) => (
  <Body
    {...self}
    live={liveWindow(self)}
    current={currentSlide(self)}
    summary={showSummary(self)}
    unwatched={unwatchedSources(self)}
    watchedList={watchedSources(self)}
    framing={selectedWindow(self)}
  />
));
