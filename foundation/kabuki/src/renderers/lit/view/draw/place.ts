import { nothing } from 'lit-html';
import type { ChildPart, Part } from 'lit-html';
import { AsyncDirective } from 'lit-html/async-directive.js';
import {
  clearPart,
  getCommittedValue,
  setCommittedValue,
} from 'lit-html/directive-helpers.js';
import { PartType } from 'lit-html/directive.js';
import type { PartInfo } from 'lit-html/directive.js';
import type { Held } from '../../../../shared/app/index.ts';
import { raise } from './around.ts';
import { after, beBorn, schedule } from './schedule.ts';
import type { Redrawn } from './schedule.ts';

/** How to follow something a View reads: it calls `changed` on each change, and returns how to stop. */
export type Follow = (changed: () => void) => () => void;

/**
 * Where a View is drawn, as `self.place`: what `readChild`, `Router.outlet`
 * and all else given `self` find the app by.
 */
export interface Place {
  /** The Instance the View draws. */
  readonly instance: Held;
  /**
   * Reads something outside the View, which is then drawn again when `now()`
   * gives another value.
   *
   * Each of `follow` is followed while the View is on the page: keep it the
   * same function from one draw to the next, or it is left and followed again.
   * `first` is the value on a server, and while its page is taken over.
   */
  read<T>(follow: ReadonlyArray<Follow>, now: () => T, first?: () => T): T;
}

/** What every `self` a View is handed has: what a function that draws a part of a View asks for. */
export interface Self {
  readonly place: Place;
}

interface Read {
  readonly now: () => unknown;
  readonly was: unknown;
}

interface Followed {
  readonly leave: () => void;
  asked: number;
}

const takingOver = (part: Part): boolean =>
  part.type === PartType.CHILD &&
  part.endNode === null &&
  (part.startNode as Comment | null)?.data?.startsWith('lit-part') === true;

export const empty = (part: ChildPart): void => {
  if (getCommittedValue(part) === nothing) return;
  clearPart(part);
  setCommittedValue(part, nothing);
};

export const onceDrawn =
  (start: () => () => void): Follow =>
  () => {
    let wanted = true;
    let stop: (() => void) | undefined;
    after(() => {
      if (wanted) stop = start();
    });
    return () => {
      wanted = false;
      stop?.();
    };
  };

export abstract class Placed extends AsyncDirective implements Redrawn {
  readonly born: number;
  protected abstract readonly at: Held | undefined;

  protected where: 'server' | 'takenOver' | 'page' = 'server';
  #given: ReadonlyArray<unknown> = [];
  #reads: Array<Read> = [];
  readonly #followed = new Map<Follow, Followed>();
  #draws = 0;
  #forced = false;

  constructor(info: PartInfo) {
    super(info);
    this.born = beBorn(this);
  }

  override update(part: Part, given: Array<unknown>): unknown {
    this.where = takingOver(part) ? 'takenOver' : 'page';
    if (this.where === 'takenOver') schedule(this);
    this.#given = given;
    return this.#draw();
  }

  redraw(): void {
    this.where = 'page';
    if (this.stale) this.setValue(this.#draw());
  }

  read<T>(follow: ReadonlyArray<Follow>, now: () => T, first = now): T {
    if (this.where === 'server') return first();
    const was = this.where === 'takenOver' ? first() : now();
    this.#reads.push({ now, was });
    for (const each of follow) this.follow(each);
    return was;
  }

  fail(error: unknown): void {
    raise(this.at, error);
  }

  drop(): void {
    if (!this.isConnected) return;
    this.isConnected = false;
    this.disconnected();
  }

  override disconnected(): void {
    for (const { leave } of this.#followed.values()) leave();
    this.#followed.clear();
  }

  override reconnected(): void {
    this.#forced = true;
    schedule(this);
  }

  protected get stale(): boolean {
    return (
      this.#forced || this.#reads.some(({ now, was }) => !Object.is(now(), was))
    );
  }

  protected follow(follow: Follow): void {
    if (this.where === 'server' || !this.isConnected) return;
    const asked = this.#draws;
    const found = this.#followed.get(follow);
    if (found) found.asked = asked;
    else {
      const leave = follow(() => schedule(this));
      this.#followed.set(follow, { leave, asked });
    }
  }

  protected after(work: () => void): void {
    if (this.where === 'server') return;
    after(() => {
      if (this.isConnected) work();
    });
  }

  #draw(): unknown {
    this.#draws += 1;
    this.#reads = [];
    this.#forced = false;
    try {
      return this.render(...this.#given);
    } catch (error) {
      this.#forced = true;
      throw error;
    } finally {
      for (const [follow, { leave, asked }] of this.#followed)
        if (asked !== this.#draws) {
          this.#followed.delete(follow);
          leave();
        }
    }
  }
}
