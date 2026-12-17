import { noChange } from 'lit-html';
import type { ChildPart } from 'lit-html';
import { setChildPartValue } from 'lit-html/directive-helpers.js';
import { directive } from 'lit-html/directive.js';
import type { Held } from '../../../../shared/app/index.ts';
import { boundaries } from './around.ts';
import type { Catcher } from './around.ts';
import { Placed, empty } from './place.ts';
import { attempt, schedule } from './schedule.ts';

export interface Bounds {
  readonly instance: Held;
  readonly view: (instance: Held) => unknown;
  readonly pending: unknown;
  readonly error: (failed: {
    readonly error: unknown;
    readonly retry: () => void;
  }) => unknown;
}

class BoundaryDirective extends Placed implements Catcher {
  protected at: Held | undefined;
  #part: ChildPart | undefined;
  #bounds: Bounds | undefined;
  #failure: { readonly error: unknown } | undefined;

  get pending() {
    return this.#bounds?.pending;
  }
  get failed() {
    return this.#failure !== undefined;
  }
  get above() {
    return this.at;
  }

  render(bounds: Bounds): unknown {
    const { instance, view } = bounds;
    if (instance !== this.#bounds?.instance) this.#failure = undefined;
    this.#bounds = bounds;
    this.at = instance.parent as Held | undefined;
    boundaries.set(instance, this);
    return view(instance);
  }

  override update(part: ChildPart, given: [Bounds]): unknown {
    this.#part = part;
    const drawn = super.update(part, given);
    if (this.where === 'takenOver') return drawn;
    this.#commit();
    return noChange;
  }

  override redraw(): void {
    this.#commit();
  }

  override fail(error: unknown): void {
    console.error('[@kestack/kabuki] a View could not be drawn:', error);
    this.#failure = { error };
    this.#commit();
  }

  #commit(): void {
    const bounds = this.#bounds!;
    const part = this.#part!;
    if (this.#failure) {
      const { error } = this.#failure;
      const retry = () => {
        this.#failure = undefined;
        schedule(this);
      };
      empty(part);
      setChildPartValue(part, bounds.error({ error, retry }), this);
      return;
    }
    try {
      attempt(() => setChildPartValue(part, this.render(bounds), this));
    } catch (error) {
      this.fail(error);
    }
  }
}

export const boundary = directive(BoundaryDirective);
