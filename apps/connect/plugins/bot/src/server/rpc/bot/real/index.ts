import { Effect } from 'effect';
import { Mcps } from '../../../services/mcps/contract/index.js';
import { Sessions } from '../../../services/sessions/contract/index.js';
import { BotApi } from '../contract/index.js';

export const botHandlers = BotApi.toLayer(
  Effect.gen(function* () {
    const sessions = yield* Sessions;
    const mcps = yield* Mcps;
    return {
      Mcps: () => mcps.list,
      Sessions: ({ '>': after }) => sessions.sessions(after),
      Messages: ({ session, '>': after }) => sessions.messages(session, after),
      Create: ({ id, mcps: picks }) => sessions.create(id, picks),
      Send: ({ session, id, text }) => sessions.send(session, id, text),
      SetMcps: ({ session, mcps: picks }) => sessions.setMcps(session, picks),
      Cancel: ({ session }) => sessions.cancel(session),
    };
  }),
);
