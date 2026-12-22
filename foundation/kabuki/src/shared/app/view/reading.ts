import { drawnOf } from './instance.ts';
import type { Drawable, Held } from './instance.ts';

type Field = keyof Drawable;

export class Reading implements ProxyHandler<Drawable> {
  readonly #instance: Held;
  #first: Field | undefined;
  #more: Field[] | undefined;
  #at: Drawable;

  constructor(instance: Held) {
    this.#instance = instance;
    this.#at = drawnOf(instance);
  }

  get stale(): boolean {
    return this.#changed(drawnOf(this.#instance));
  }
  #changed(now: Drawable): boolean {
    if (now === this.#at || this.#first === undefined) return false;
    return (
      now[this.#first] !== this.#at[this.#first] ||
      !!this.#more?.some((field) => now[field] !== this.#at[field])
    );
  }

  self<Own extends object>(own: Own): Drawable & Own {
    const drawn = { ...this.#at, ...own };
    return new Proxy(drawn, this as ProxyHandler<Drawable & Own>);
  }

  get(drawn: Drawable, field: Field): unknown {
    if (field === 'send' || field === 'path') return this.#at[field];
    if (!(field in this.#at)) return drawn[field];
    if (field !== this.#first && !this.#more?.includes(field)) {
      const now = drawnOf(this.#instance);
      if (!this.#changed(now)) this.#at = now;
      if (this.#first === undefined) this.#first = field;
      else (this.#more ??= []).push(field);
    }
    return this.#at[field];
  }
}
