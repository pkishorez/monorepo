import { operations, recover, talk } from './effects.ts';
import { ChatShape } from './shape.ts';
import { begun } from './shared/index.ts';

export const Chat = ChatShape.build({
  init: (input) => ({
    model: {
      ...input,
      begun: [],
      handed: [],
      stops: 0,
      isClosing: false,
      stopped: 0,
      replies: [],
    },
    state: { _tag: 'Recovering' },
  }),
  operations,
  on: {
    SessionHeard: ({ session, at }) => ({
      emit: { _tag: 'SessionChanged', session, at },
    }),
    StopAsked: (_, { model }) => ({ model: { stops: model.stops + 1 } }),
    CloseAsked: (_, { model }) => ({
      model: { stops: model.stops + 1, isClosing: true },
    }),
    AnswerAsked: ({ request, reply }, { model }) => ({
      model: {
        replies: [
          ...model.replies.filter((one) => one.request !== request),
          { request, reply },
        ],
      },
    }),
  },
  states: {
    Recovering: {
      on: { Recovered: () => ({ state: { _tag: 'Ready' } }) },
      workers: { recover: { run: recover } },
    },
    Ready: {
      on: {
        Handed: ({ promptId }, { model }) =>
          [...model.handed, ...model.begun].includes(promptId)
            ? {}
            : { model: { handed: [...model.handed, promptId] } },
        Taken: (_, { model }) => {
          const [promptId] = model.handed;
          return promptId === undefined ? {} : begun(model, promptId);
        },
        Begun: ({ promptId }, { model }) => begun(model, promptId),
        Stopped: ({ stops }) => ({
          model: { stopped: stops, isClosing: false },
        }),
        Answered: ({ request }, { model }) => ({
          model: {
            replies: model.replies.filter((one) => one.request !== request),
          },
        }),
        TalkBroke: ({ why }, { model }) => ({
          model: {
            stopped: model.stops,
            isClosing: false,
            replies: [],
            handed: [],
          },
          state: { _tag: 'Recovering' },
          emit: { _tag: 'Broke', why },
        }),
      },
      workers: { talk: { run: talk } },
    },
  },
});
