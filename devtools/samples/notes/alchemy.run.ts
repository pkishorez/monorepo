import { Stack } from 'alchemy';
import { Effect } from 'effect';
import { localStack, onlyHere } from '../shared/local-stack.ts';
import NotesWorker from './server/worker.ts';

export default Stack(
  'SamplesNotes',
  localStack,
  Effect.andThen(onlyHere, NotesWorker),
);
