import { Actor } from '@kestack/kabuki';
import { Session } from './children/actor-session/index.ts';
import { HarnessShape, init, updates, workers } from './logic/index.ts';

export const Harness = HarnessShape.build({
  init,
  on: updates,
  workers,
  states: {
    Ready: {
      children: {
        sessions: Actor.child(Session, {
          each: ({ props }) => Object.keys(props.turns),
          input: ({ model }, session) => ({ session, harness: model.harness }),
          props: ({ props }, session) => props.turns[session]!,
        }),
      },
    },
  },
});
