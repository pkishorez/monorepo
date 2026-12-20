import { View } from '@kestack/kabuki/react';
import type { InstanceOf } from '@kestack/kabuki/types';
import { FIRST_STAGE_SIZE } from '../../shared/index.ts';
import type { Focus, Signal, SlideMeta } from '../../shared/index.ts';
import {
  fit,
  followFocus,
  listen,
  moveStage,
  report,
  tell,
} from './effects.ts';
import { StageShape } from './shape.ts';
import type { State } from './shape.ts';
import { placedOf } from './shared/index.ts';
import { Body } from './view/index.ts';

type Model = InstanceOf<typeof StageShape>['model'];

const FORWARD = new Set(['ArrowRight', 'ArrowDown', ' ', 'PageDown']);
const BACK = new Set(['ArrowLeft', 'ArrowUp', 'PageUp']);

const idleState = (deck: string | null): State =>
  deck === null ? { _tag: 'Waiting' } : { _tag: 'Slides' };

const clamp = (
  slides: ReadonlyArray<SlideMeta>,
  place: { readonly slide: number; readonly step: number },
) => {
  if (slides.length === 0)
    return { slide: Math.max(0, place.slide), step: Math.max(0, place.step) };
  const slide = Math.min(Math.max(0, place.slide), slides.length - 1);
  return {
    slide,
    step: Math.min(Math.max(0, place.step), slides[slide]?.steps ?? 0),
  };
};

const heard = (signal: Signal, model: Model, live: string | null) => {
  switch (signal._tag) {
    case 'Configured': {
      if (signal.deck !== model.deck)
        return {
          model: {
            deck: signal.deck,
            slides: [],
            slide: 0,
            step: 0,
            watched: signal.watched,
            follow: signal.follow,
            stageSize: signal.stageSize,
            ratio: signal.ratio,
          },
          state: idleState(signal.deck),
        };
      const stillWatched =
        live === null || signal.watched.some((each) => each.id === live);
      return {
        model: {
          watched: signal.watched,
          follow: signal.follow,
          stageSize: signal.stageSize,
          ratio: signal.ratio,
        },
        ...(stillWatched ? {} : { state: idleState(model.deck) }),
      };
    }
    case 'Went':
      return model.deck === null
        ? {}
        : {
            model: clamp(model.slides, signal),
            state: { _tag: 'Slides' as const },
          };
    case 'Picked':
      return {
        state:
          signal.id === null
            ? idleState(model.deck)
            : { _tag: 'Live' as const, id: signal.id },
      };
    default:
      return {};
  }
};

const focused = (focus: Focus, model: Model, live: string | null) => {
  if (!model.follow || focus._tag !== 'Window') return {};
  if (!model.watched.some((each) => each.id === focus.id)) return {};
  return live === focus.id
    ? {}
    : { state: { _tag: 'Live' as const, id: focus.id } };
};

export const Stage = StageShape.build({
  init: ({ deck }) => ({
    model: {
      deck,
      slides: [],
      slide: 0,
      step: 0,
      watched: [],
      follow: true,
      stageSize: FIRST_STAGE_SIZE,
      ratio: 2,
      sizes: [],
    },
    state: idleState(deck),
  }),
  on: {
    Moved: ({ x, y }) => ({ command: moveStage({ x, y }) }),
    Keyed: ({ key }) =>
      FORWARD.has(key)
        ? { command: tell({ signal: { _tag: 'Stepped', by: 1 } }) }
        : BACK.has(key)
          ? { command: tell({ signal: { _tag: 'Stepped', by: -1 } }) }
          : {},
    Loaded: ({ slides }, { model }) => ({
      model: { slides, ...clamp(slides, model) },
    }),
    Sized: (measured, { model }) => {
      const known = model.sizes.find((each) => each.id === measured.id);
      if (
        known &&
        known.width === measured.width &&
        known.height === measured.height
      )
        return {};
      return {
        model: {
          sizes: [
            ...model.sizes.filter((each) => each.id !== measured.id),
            measured,
          ],
        },
      };
    },
  },
  workers: {
    link: { run: listen },
    focus: { run: followFocus },
    report: {
      each: ({ model, state }) => [
        JSON.stringify({
          slide: model.slide,
          step: model.step,
          slides: model.slides,
          showing:
            state._tag === 'Live'
              ? { _tag: 'Live', id: state.id }
              : { _tag: state._tag },
        }),
      ],
      run: report,
    },
    fit: {
      each: ({ model, state }) => {
        const at = state._tag === 'Live' ? placedOf(model, state.id) : null;
        if (state._tag === 'Live' && at === null) return [];
        const size = at?.stage ?? model.stageSize;
        return [`${size.width}x${size.height}`];
      },
      run: fit,
    },
  },
  states: {
    Slides: {
      on: {
        Heard: ({ signal }, { model }) => heard(signal, model, null),
        Focused: ({ focus }, { model }) => focused(focus, model, null),
      },
    },
    Live: {
      on: {
        Heard: ({ signal }, { model, state }) => heard(signal, model, state.id),
        Focused: ({ focus }, { model, state }) =>
          focused(focus, model, state.id),
        Lost: ({ id }, { model, state }) =>
          state.id === id ? { state: idleState(model.deck) } : {},
      },
    },
    Waiting: {
      on: {
        Heard: ({ signal }, { model }) => heard(signal, model, null),
        Focused: ({ focus }, { model }) => focused(focus, model, null),
      },
    },
  },
});

export const StageView = View.make(Stage, (self) => <Body {...self} />);
