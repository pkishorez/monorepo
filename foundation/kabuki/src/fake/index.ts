import { Played } from './play.ts';
import { Written } from './scene.ts';

export { Fake } from './fake.ts';
export { FakeMachines, FakeWorld } from './world.ts';
export { Act } from './act.ts';
export { Flow } from './flow/index.ts';
export { Locator } from './locator.ts';
export { Move } from './move.ts';
export { Step } from './step.ts';
export { Story } from './story/index.ts';

/**
 * Scenes: `for` writes them, typed by an Actor;
 * `list` gives every Scene a world holds with its id and kind; `play` plays
 * the path to one on a Stage; `stage` makes the Stage of an app in a
 * browser, and `headless` one for tests, with no browser.
 */
export const Scene = { ...Written, ...Played };

export type { Control } from './fake.ts';
