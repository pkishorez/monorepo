import { drawnOf } from './instance.ts';
import type { Drawable, Held } from './instance.ts';

type Field = keyof Drawable;

export class Reading implements ProxyHandler<Drawable> {
  readonly #instance: Held;
  readonly #read: { [F in Field]?: unknown } = {};

  constructor(instance: Held) {
    this.#instance = instance;
  }

  get stale(): boolean {
    const now = drawnOf(this.#instance);
    const was = this.#read;
    for (const field in was)
      if (now[field as Field] !== was[field as Field]) return true;
    return false;
  }

  self<Own extends object>(own: Own): Drawable & Own {
    const drawn = { ...drawnOf(this.#instance), ...own };
    return new Proxy(drawn, this as ProxyHandler<Drawable & Own>);
  }

  get(drawn: Drawable, field: Field): unknown {
    if (Object.hasOwn(this.#read, field)) return this.#read[field];
    const now = drawnOf(this.#instance);
    if (!(field in now)) return drawn[field];
    return (this.#read[field] = now[field]);
  }
}
