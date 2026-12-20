import { Played } from './play.ts';
import { Written } from './scene.ts';

export { Fake } from './fake.ts';
export { FakeMachines, FakeWorld } from './world.ts';
export { Locator } from './locator.ts';
export { Story } from './story/index.ts';

/**
 * Scenes: `for` writes them, typed by an Actor; `control` is a step;
 * `list` gives every Scene a world holds with its id and kind; `play` plays
 * the path to one on a Stage; `stage` makes the Stage of an app in a
 * browser, and `headless` one for tests, with no browser.
 */
export const Scene = { ...Written, ...Played };
