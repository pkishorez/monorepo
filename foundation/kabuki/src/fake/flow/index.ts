import { Written } from './flow.ts';
import type { Flow as Named } from './flow.ts';
import { following, list, pathThrough, under } from './listed.ts';
import { play } from './play.ts';

/**
 * Flows: what a person does with the app, from opening it, played in full on
 * its Fakes.
 *
 * `place` names where the app is, and its `step` one interaction from there;
 * `opens` names one way the app is opened; `make` tells an opening and the Steps
 * after it as one story, and `group` holds several. `list` gives all of a world as plain data, `under` the ids in
 * a group, `following` what may come next after some ids, and `pathThrough` the
 * path they make. `play` plays a path on a Stage.
 */
export const Flow = {
  ...Written,
  list,
  under,
  following,
  pathThrough,
  play,
};

/** One named path. */
export type Flow = Named;

export type {
  Facts,
  Flows,
  Follows,
  Group,
  Path as FlowPath,
  Place as FlowPlace,
  Step as FlowStep,
} from './flow.ts';
export type {
  Listed,
  ListedFlow,
  ListedOpening,
  ListedStep,
} from './listed.ts';
export type {
  FlowReport,
  FlowStage,
  PlayedStep,
  Progress,
  Speed,
} from './play.ts';
