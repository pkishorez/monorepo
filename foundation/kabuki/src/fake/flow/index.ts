import { Written } from './flow.ts';
import type { Flow as Named, Path, States } from './flow.ts';
import { following, list, pathThrough, under } from './listed.ts';
import { play } from './play.ts';
import { show } from './show.ts';
import { stage } from './stage.ts';
import type { FlowStage } from './stage.ts';

/**
 * Flows: what a person does with the app, from opening it.
 *
 * `place`, `opens`, `make`, `happy` and `group` write them, as docs/flows.md says.
 * `states` writes the forms one component can take.
 * `list` gives all of a world as plain data, `under` the ids in a group,
 * `following` what may come next, and `pathThrough` what some ids stand for.
 * `stage` makes the Stage of an app in a browser, and `play` plays a path on it,
 * or shows a component in each of its states.
 */
export const Flow = {
  ...Written,
  list,
  under,
  following,
  pathThrough,
  stage,
  play: (
    stage: FlowStage,
    of: Path | States,
    options?: Parameters<typeof play>[2],
  ) => ('_tag' in of ? show(stage, of, options) : play(stage, of, options)),
};

/** One named path. */
export type Flow = Named;

export type {
  Facts,
  Flows,
  Follows,
  ComponentState,
  Group,
  Look,
  Path as FlowPath,
  Place as FlowPlace,
  States as FlowStates,
  Step as FlowStep,
} from './flow.ts';
export type {
  Listed,
  ListedFlow,
  ListedOpening,
  ListedStep,
} from './listed.ts';
export type { FlowReport, PlayedStep, Progress, Speed, Touch } from './play.ts';
export type { FlowStage, Reopens } from './stage.ts';
