import { Reading, childReader } from '../../../shared/app/index.ts';
import type {
  Held,
  Drawable,
  ChildData,
  Handle,
} from '../../../shared/app/index.ts';
let changed: Reaction[] = [];
const flush = () => {
  const now = changed;
  changed = [];
  for (const drawn of now)
    try {
      drawn.draw();
    } catch (error) {
      queueMicrotask(() => {
        throw error;
      });
    }
};

export interface ReadingSelf<P extends Reaction = Reaction> {
  readonly place: P;
}
export const isLive = (self: ReadingSelf) => self.place.live;
type Follow = (changed: () => void) => () => void;
interface Watch {
  value: unknown;
  leave: () => void;
}

export abstract class Reaction {
  #reading: Reading | undefined;
  #self: (Drawable & ReadingSelf<this>) | undefined;
  protected stop!: () => void;
  protected left = false;
  #waits = false;
  #force = false;
  #watches: Watch[] | undefined;
  constructor(
    readonly instance: Held,
    readonly live: boolean,
  ) {}
  protected subscribe() {
    this.stop = this.instance.subscribe(() => this.#mark());
  }
  get self(): Drawable & ReadingSelf<this> {
    if (!this.#self) {
      this.#reading = new Reading(this.instance);
      this.#self = this.#reading.self({ place: this });
    }
    return this.#self;
  }
  watch(follow: Follow, read: () => unknown) {
    const watch: Watch = {
      value: read(),
      leave: follow(() => {
        if (!Object.is(watch.value, read())) this.refresh();
      }),
    };
    (this.#watches ??= []).push(watch);
    return watch.value;
  }
  protected unwatch() {
    if (this.#watches) for (const watch of this.#watches) watch.leave();
    this.#watches = undefined;
  }
  #mark() {
    if (this.#waits || this.left || this.instance.stopped) return;
    this.#waits = true;
    if (changed.push(this) === 1) queueMicrotask(flush);
  }
  refresh() {
    this.#force = true;
    this.#mark();
  }

  protected begin() {
    this.#waits = false;
    return !this.left && !this.instance.stopped;
  }
  protected update(changed: boolean) {
    if (!changed && !this.#force && !this.#reading?.stale) return false;
    this.#force = false;
    this.unwatch();
    this.#reading = undefined;
    this.#self = undefined;
    return true;
  }
  protected invalidate() {
    this.#force = true;
  }
  abstract draw(): void;
  leave() {
    if (this.left) return;
    this.left = true;
    this.stop();
    this.unwatch();
  }
}
export function readChild<A, T = ChildData<A>>(
  self: ReadingSelf,
  handle: Handle<A> | undefined,
  select?: (child: ChildData<A>) => T,
): T | undefined {
  const reader = childReader();
  return self.place.watch(
    reader.follow(handle ? [handle as Handle<unknown>] : []),
    () => reader.one(handle as Handle<unknown> | undefined, select),
  ) as T | undefined;
}
export function readChildren<A, T = ChildData<A>>(
  self: ReadingSelf,
  handles: readonly Handle<A>[],
  select?: (child: ChildData<A>) => T,
): readonly T[] {
  const reader = childReader();
  return self.place.watch(
    reader.follow(handles as readonly Handle<unknown>[]),
    () => reader.all(handles as readonly Handle<unknown>[], select),
  ) as readonly T[];
}
