import { Actor } from '@kestack/kabuki';
import { Session } from './children/actor-session/index.ts';
import { open, waitGone } from './effects.ts';
import { SessionsShape } from './shape.ts';

export const Sessions = SessionsShape.build({
  init: () => ({ model: { sessions: [] } }),
  operations: { open, waitGone },
  on: {
    Opened: ({ line }, { model }) =>
      model.sessions.some(({ name }) => name === line.name)
        ? {}
        : {
            model: {
              sessions: [...model.sessions, { name: line.name, first: line }],
            },
          },
    Went: ({ name }, { model }) => ({
      model: { sessions: model.sessions.filter((one) => one.name !== name) },
    }),
  },
  children: {
    sessions: Actor.child(Session, {
      each: ({ model }) => model.sessions,
      key: ({ name }) => name,
      input: ({ row }) => row.first,
      emits: { Went: (_, name) => ({ _tag: 'Went', name }) },
    }),
  },
});
