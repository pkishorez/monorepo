import {
  drawnOf,
  cachedSend,
  viewSend,
  matchesView,
} from '../../../shared/app/index.ts';
import type { Drawable, Held } from '../../../shared/app/index.ts';
import type { Reaction, ReadingSelf } from './reaction.ts';

type Field = Exclude<keyof Drawable, 'path' | 'send'>;
type Props<P extends Reaction> = Drawable & ReadingSelf<P>;

const lazySender = {
  enumerable: true,
  configurable: true,
  get(this: ReadingSelf) {
    return viewSend(this.place.instance);
  },
};

const snapshot = <P extends Reaction>(place: P) => {
  const { state, path, model, props, data, children } = place.instance;
  const send = cachedSend(place.instance);
  const fields = {
    _tag: state._tag,
    path,
    model,
    state,
    props,
    data,
    children,
    place,
  };
  if (send) return { ...fields, send } as Props<P>;
  return Object.defineProperty(fields, 'send', lazySender) as Props<P>;
};

export class ViewReading<P extends Reaction> implements ProxyHandler<Props<P>> {
  readonly self: Props<P>;
  readonly #instance: Held;
  #at: Drawable;
  #first: Field | undefined;
  #more: Field[] | undefined;

  constructor(place: P) {
    this.#instance = place.instance;
    const target = snapshot(place);
    this.#at = target;
    this.self = new Proxy(target, this);
  }

  get stale(): boolean {
    if (this.#first === undefined || this.#instance.stopped) return false;
    return (
      this.#changed(this.#first) ||
      !!this.#more?.some((field) => this.#changed(field))
    );
  }

  #changed(field: Field) {
    const now =
      field === '_tag' ? this.#instance.state._tag : this.#instance[field];
    return this.#at[field] !== now;
  }

  get(target: Props<P>, field: keyof Props<P>) {
    if (field === this.#first) return this.#at[field];
    if (
      field === 'place' ||
      field === 'path' ||
      field === 'send' ||
      !Object.hasOwn(target, field)
    )
      return target[field];
    if (!this.#more?.includes(field)) {
      const now = this.#instance;
      const was = this.#at;
      if (!now.stopped && !matchesView(was, now) && !this.stale)
        this.#at = drawnOf(this.#instance);
      if (this.#first === undefined) this.#first = field;
      else (this.#more ??= []).push(field);
    }
    return this.#at[field];
  }
}
