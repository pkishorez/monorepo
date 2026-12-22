import { viewSend } from '../../../shared/app/index.ts';
import type { Drawable, Held } from '../../../shared/app/index.ts';
import type { Reaction } from './reaction.ts';

const FIELDS = {
  __proto__: null,
  _tag: 1,
  model: 2,
  state: 4,
  props: 8,
  data: 16,
  children: 32,
} as const;

export class Reading<P extends Reaction> {
  readonly place: P;
  readonly path: Drawable['path'];
  _tag!: string;
  model: unknown;
  state: unknown;
  props: unknown;
  data: unknown;
  children: unknown;
  readonly send = undefined;
  #read = 0;

  constructor(place: P) {
    this.place = place;
    this.path = place.instance.path;
    this.#take(place.instance);
  }

  static isStale(reading: Reading<Reaction>): boolean {
    return reading.#isStale(reading.place.instance);
  }

  static read(reading: Reading<Reaction>, field: number): void {
    if (reading.#read & field) return;
    const { instance } = reading.place;
    if (!instance.stopped && !reading.#isStale(instance))
      reading.#take(instance);
    reading.#read |= field;
  }

  #isStale(now: Held): boolean {
    const read = this.#read;
    if (read === 0 || now.stopped) return false;
    return (
      ((read & FIELDS.model) !== 0 && now.model !== this.model) ||
      ((read & FIELDS.state) !== 0 && now.state !== this.state) ||
      ((read & FIELDS._tag) !== 0 && now.state._tag !== this._tag) ||
      ((read & FIELDS.props) !== 0 && now.props !== this.props) ||
      ((read & FIELDS.data) !== 0 && now.data !== this.data) ||
      ((read & FIELDS.children) !== 0 && now.children !== this.children)
    );
  }

  #take(now: Held): void {
    this._tag = now.state._tag;
    this.model = now.model;
    this.state = now.state;
    this.props = now.props;
    this.data = now.data;
    this.children = now.children;
  }
}

export const seen: ProxyHandler<Reading<any>> = {
  get(reading, field: string) {
    const read = FIELDS[field as keyof typeof FIELDS];
    if (read) Reading.read(reading, read);
    else if (field === 'send') return viewSend(reading.place.instance);
    return reading[field as keyof typeof reading];
  },
};
