import { Played } from './play.ts';
import { Written } from './story.ts';

export { Fake } from './fake.ts';
export { FakeWorld } from './world.ts';

/**
 * Stories: `for` writes them, typed by an Actor; `control` is a step;
 * `list` gives every Story from the openings with its id; `play` plays the
 * path to one on a Stage; `stage` makes the Stage of an app in a browser,
 * and `headless` one for tests, with no browser.
 */
export const Story = { ...Written, ...Played };
