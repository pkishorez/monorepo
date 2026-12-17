import { directive } from 'lit-html/directive.js';
import type { DirectiveResult } from 'lit-html/directive.js';
import type { Held } from '../../../shared/app/index.ts';
import {
  askBeforeClose,
  register,
} from '../../../shared/routing/router/index.ts';
import type { Blocker, Move } from '../../../shared/routing/router/index.ts';
import { Placed, apps, nearest } from '../view/index.ts';
import type { Follow, Self } from '../view/index.ts';

type When =
  | boolean
  | ((to: { readonly url: string; readonly kind: Move['kind'] }) => boolean);

const IDLE: Blocker = { state: 'idle' };
const none: ReadonlyArray<Follow> = [];
const asking: Follow = () => askBeforeClose();

class BlockerDirective extends Placed {
  protected at: Held | undefined;
  #when: When = false;
  #blocker = IDLE;

  readonly #blocking: Follow = (changed) =>
    register({
      when: () => this.#when,
      show: (blocker) => {
        this.#blocker = blocker;
        changed();
      },
    });

  render(self: Self, when: When, draw: (blocker: Blocker) => unknown): unknown {
    this.at = self.place.instance;
    this.#when = when;
    const live = nearest(apps, this.at)?.live ?? true;
    if (live && when === true) this.follow(asking);
    return draw(
      this.read(
        live ? [this.#blocking] : none,
        () => this.#blocker,
        () => IDLE,
      ),
    );
  }
}

/**
 * Stops a move while `when` says so, Back and Forward included, until the
 * user says.
 *
 * `draw` draws how to ask: `proceed` moves, `reset` stays.
 *
 * @example
 * Router.blocker(self, self.model.dirty, (leaving) =>
 *   leaving.state === 'blocked' ? html`<button @click=${leaving.proceed}>Leave</button>` : nothing)
 */
export const blocker: (
  self: Self,
  when: When,
  draw: (blocker: Blocker) => unknown,
) => DirectiveResult = directive(BlockerDirective);
