import { Effect, Layer } from 'effect';
import { Store } from '../../store/contract/index.ts';
import { Projects } from '../contract/index.ts';
import { openProjects } from './projects.ts';

export const ProjectsReal = Layer.effect(
  Projects,
  Effect.gen(function* () {
    return Projects.of(yield* openProjects(yield* Store));
  }),
);
