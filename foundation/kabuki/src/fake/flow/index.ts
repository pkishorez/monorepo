import { Written } from './flow.ts';
import type { Flow as Named } from './flow.ts';
import { following, list, pathThrough, under } from './listed.ts';
import { play } from './play.ts';
import { stage } from './stage.ts';

/**
 * Flows: what a person does with the app, from opening it.
 *
 * `place`, `opens`, `make` and `group` write them, as docs/flows.md says. `states`
 * and `state` write what one component can look like, in the same parts.
 * `list` gives all of a world as plain data, `under` the ids in a group,
 * `following` what may come next, and `pathThrough` the path some ids make.
 * `stage` makes the Stage of an app in a browser, and `play` plays a path on it.
 */
export const Flow = {
  ...Written,
  list,
  under,
  following,
  pathThrough,
  stage,
  play,
};

/** One named path. */
export type Flow = Named;

export type {
  Facts,
  Flows,
  Follows,
  ComponentState,
  Group,
  Path as FlowPath,
  Place as FlowPlace,
  States as FlowStates,
  Step as FlowStep,
} from './flow.ts';
export type {
  Listed,
  ListedFlow,
  ListedOpening,
  ListedState,
  ListedStep,
} from './listed.ts';
export type { FlowReport, PlayedStep, Progress, Speed, Touch } from './play.ts';
export type { FlowStage, Reopens } from './stage.ts';
