import { html, noChange } from 'lit-html';
import type { ChildPart, TemplateResult } from 'lit-html';
import { directive } from 'lit-html/directive.js';
import type { AnyActor } from '../../../../core/index.ts';
import { Reading } from '../../../../shared/app/index.ts';
import type {
  AnyView,
  Handle,
  Held,
  ViewProps as SharedViewProps,
} from '../../../../shared/app/index.ts';
import { Placed, empty } from './place.ts';
import type { Place, Self } from './place.ts';

/**
 * What a View draws one Instance from, narrowed by its current State: `_tag`
 * repeats the State's tag at the top so a `switch` on it narrows `state` and
 * `children` together.
 *
 * Its data is each entry as its status and value. `place` is where it is
 * drawn: `readChild`, `Router.outlet` and the rest are given the whole `self`
 * for it.
 */
export type ViewProps<A> = SharedViewProps<A, Self>;

/**
 * A View: called with an Instance of its Actor inside a template, it draws
 * that Instance there: `${RowView(row)}`.
 *
 * A parent View hands it only the Instance. Data from the parent is its Props,
 * which the parent Actor hands it, so Update and Workers see it too.
 */
export type ViewOf<A> = ((instance: Handle<A>) => TemplateResult) & AnyView<A>;

type Draw = (self: never) => unknown;

class ViewDirective extends Placed {
  protected at: Held | undefined;
  #draws: Draw | undefined;
  #place: Place | undefined;

  render(draw: Draw, instance: Held): unknown {
    if (instance !== this.at)
      this.#place = { instance, read: this.read.bind(this) };
    this.at = instance;
    this.#draws = draw;
    const reading = new Reading(instance);
    this.read([instance.subscribe], () => reading.stale);
    return draw(reading.self({ place: this.#place }) as never);
  }

  override update(part: ChildPart, given: [Draw, Held]): unknown {
    const [draw, instance] = given;
    if (draw !== this.#draws || instance !== this.at) empty(part);
    else if (!this.stale) return noChange;
    return super.update(part, given);
  }
}

const drawView = directive(ViewDirective);

export const ownTemplate = (drawn: unknown): TemplateResult => html`${drawn}`;

/**
 * How one Actor is drawn: one function of its Instance, giving a template.
 *
 * It draws again only when what it read of its own Instance changes: its Model,
 * State, Props, data or set of Children, or something it read through `self`. Once the Instance
 * stops it keeps drawing its last data; another Instance is drawn afresh.
 *
 * @example
 * html`<ul>${repeat(children.rows, (row) => row.path, RowView)}</ul>`
 */
export const make = <A extends AnyActor>(
  actor: A,
  draw: (self: ViewProps<A>) => unknown,
): ViewOf<A> => {
  const View = (instance: Handle<A>) =>
    ownTemplate(drawView(draw, instance as unknown as Held));
  return Object.defineProperties(View, {
    actor: { value: actor, enumerable: true },
    name: { value: `${actor.name}View`, configurable: true },
  }) as unknown as ViewOf<A>;
};
