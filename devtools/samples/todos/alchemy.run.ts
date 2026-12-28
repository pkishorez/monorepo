import { Stack } from 'alchemy';
import { Effect } from 'effect';
import { localStack, onlyHere } from '../shared/local-stack.ts';
import TodosWorker from './server/worker.ts';

export default Stack(
  'SamplesTodos',
  localStack,
  Effect.andThen(onlyHere, TodosWorker),
);
