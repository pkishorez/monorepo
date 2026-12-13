import { Actor } from '@kestack/kabuki';
import { Job } from './children/actor-job/index.ts';
import {
  StudioShape,
  init,
  prepare,
  wait,
  prepared,
  picked,
  finished,
  operations,
} from './logic/index.ts';
export const Director = StudioShape.build({
  init,
  operations,
  states: {
    Preparing: { workers: prepare, on: prepared },
    Waiting: { workers: wait, on: picked },
    Producing: {
      on: finished,
      children: {
        job: Actor.child(Job, {
          input: ({ state }) => ({ id: state.id }),
          emits: { Finished: () => ({ _tag: 'Finished' }) },
        }),
      },
    },
  },
});
