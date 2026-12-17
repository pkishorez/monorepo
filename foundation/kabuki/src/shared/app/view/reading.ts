import { drawnOf } from './instance.ts';
import type { Drawable, Held } from './instance.ts';

type Field = keyof Drawable;

export class Reading implements ProxyHandler<Drawable> {
  readonly #instance: Held;
  readonly #read: Array<Field> = [];
  #at: Drawable;

  constructor(instance: Held) {
    this.#instance = instance;
    this.#at = drawnOf(instance);
  }

  get stale(): boolean {
    const now = drawnOf(this.#instance);
    if (now === this.#at) return false;
    return this.#read.some((field) => now[field] !== this.#at[field]);
  }

  self<Own extends object>(own: Own): Drawable & Own {
    const drawn = { ...this.#at, ...own };
    return new Proxy(drawn, this as ProxyHandler<Drawable & Own>);
  }

  get(drawn: Drawable, field: Field): unknown {
    if (!(field in this.#at)) return drawn[field];
    if (!this.#read.includes(field)) {
      if (!this.stale) this.#at = drawnOf(this.#instance);
      this.#read.push(field);
    }
    return this.#at[field];
  }
}
