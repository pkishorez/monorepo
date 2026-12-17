import { directive } from 'lit-html/directive.js';
import { Placed } from './place.ts';
import type { Follow } from './place.ts';

class WatchDirective extends Placed {
  protected readonly at = undefined;

  render<T>(
    follow: Follow,
    now: () => T,
    first: () => T,
    draw: (value: T) => unknown,
  ): unknown {
    return draw(this.read([follow], now, first));
  }
}

export const watch = directive(WatchDirective);
