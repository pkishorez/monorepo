import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { StageShape } from './shared/index.ts';
import { clamp, idleState } from './shared/index.ts';
import { FIRST_STAGE_SIZE } from '../../../logic/shared/index.ts';
import { moveStage, tell } from './commands.ts';

const FORWARD = new Set(['ArrowRight', 'ArrowDown', ' ', 'PageDown']);
const BACK = new Set(['ArrowLeft', 'ArrowUp', 'PageUp']);

export const init: InitOf<typeof StageShape> = ({ deck }) => ({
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
});

export const updates: UpdatesOf<typeof StageShape> = {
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
  Heard: ({ signal }, { model, state }) => {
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
          state._tag !== 'Live' ||
          signal.watched.some((each) => each.id === state.id);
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
  },
  Focused: ({ focus }, { model, state }) => {
    if (!model.follow || focus._tag !== 'Window') return {};
    if (!model.watched.some((each) => each.id === focus.id)) return {};
    return state._tag === 'Live' && state.id === focus.id
      ? {}
      : { state: { _tag: 'Live' as const, id: focus.id } };
  },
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
};

export const liveUpdates: UpdatesOf<typeof StageShape, 'Live'> = {
  Lost: ({ id }, { model, state }) =>
    state.id === id ? { state: idleState(model.deck) } : {},
};
