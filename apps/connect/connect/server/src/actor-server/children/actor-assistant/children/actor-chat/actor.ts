import { operations, recover, talk } from './effects.ts';
import { ChatShape } from './shape.ts';

export const Chat = ChatShape.build({
  init: ({ chatId }) => ({
    model: {
      chatId,
      begun: [],
      prompted: null,
      stops: 0,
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
        Prompted: ({ run }) => ({ model: { prompted: run } }),
        Begun: ({ promptId }, { model }) => ({
          model: { begun: [...model.begun, promptId] },
          emit: { _tag: 'PromptBegun', promptId },
        }),
        Stopped: ({ stops }) => ({ model: { stopped: stops } }),
        Answered: ({ request }, { model }) => ({
          model: {
            replies: model.replies.filter((one) => one.request !== request),
          },
        }),
        TalkBroke: ({ why }, { model }) => ({
          model: { stopped: model.stops, replies: [] },
          state: { _tag: 'Recovering' },
          emit: { _tag: 'Broke', why },
        }),
      },
      workers: { talk: { run: talk } },
    },
  },
});
