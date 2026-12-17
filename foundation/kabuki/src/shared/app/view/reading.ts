import { drawnOf } from './instance.ts';
import type { Drawable, Held } from './instance.ts';

type Field = keyof Drawable;

export class Reading implements ProxyHandler<Drawable> {
  readonly #instance: Held;
  readonly #read = new Map<Field, unknown>();

  constructor(instance: Held) {
    this.#instance = instance;
  }

  get stale(): boolean {
    const now = drawnOf(this.#instance);
    for (const [field, was] of this.#read) if (now[field] !== was) return true;
    return false;
  }

  self<Own extends object>(own: Own): Drawable & Own {
    const drawn = { ...drawnOf(this.#instance), ...own };
    return new Proxy(drawn, this as ProxyHandler<Drawable & Own>);
  }

  get(drawn: Drawable, field: Field): unknown {
    if (this.#read.has(field)) return this.#read.get(field);
    const now = drawnOf(this.#instance);
    if (!(field in now)) return drawn[field];
    this.#read.set(field, now[field]);
    return now[field];
  }
}
