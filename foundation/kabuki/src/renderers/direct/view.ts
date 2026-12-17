import type { AnyActor, Runtime } from '../../core/index.ts';
import { createApp } from '../../shared/app/index.ts';
import type {
  AnySetup,
  AnyView,
  Handle,
  Held,
  ViewProps,
} from '../../shared/app/index.ts';
import { Drawn, hear } from './draw.ts';
import { ChildrenHole, EVENTS, html } from './template.ts';
import type { Hole, Template, Templated } from './template.ts';

export type Html<S> = (
  strings: TemplateStringsArray,
  ...holes: ReadonlyArray<Hole<S>>
) => Template;

type Write<S> = (html: Html<S>) => Template;

type In<A, T> = Extract<ViewProps<A>, { readonly _tag: T }>;

export type Templates<A> =
  | Write<ViewProps<A>>
  | { readonly [T in ViewProps<A>['_tag']]: Write<In<A, T>> };

export type ViewOf<A> = AnyView<A> & Templated;

export const make = <A extends AnyActor>(
  actor: A,
  templates: Templates<A>,
): ViewOf<A> => {
  const written = new Map<unknown, Template>();
  const templateFor = (state: string): Template => {
    const write = (
      typeof templates === 'function'
        ? templates
        : templates[state as keyof typeof templates]
    ) as Write<any>;
    let template = written.get(write);
    if (!template) written.set(write, (template = write(html)));
    return template;
  };
  return { actor, templateFor };
};

export const children = <S, A>(
  of: (self: S) => Handle<A> | ReadonlyArray<Handle<A>> | undefined,
  view: ViewOf<A>,
): ChildrenHole<S> => new ChildrenHole(of, view);

const firstDrawn = (root: Held, view: Templated, end: () => void): Drawn => {
  try {
    return new Drawn(root, view);
  } catch (error) {
    end();
    throw error;
  }
};

export interface Mounted<A> {
  readonly runtime: Runtime<A>;
  readonly unmount: () => void;
}

export const mount = <A extends AnyActor>(
  host: Element,
  view: ViewOf<A>,
  setup?: AnySetup,
): Mounted<A> => {
  const made = createApp(view, setup);
  const end = made.mount();
  const runtime = made.drawing().runtime as Runtime<A>;
  const drawn = firstDrawn(runtime.root as unknown as Held, view, end);
  for (const type of EVENTS) host.addEventListener(type, hear);
  host.append(drawn.element);
  return {
    runtime,
    unmount: () => {
      for (const type of EVENTS) host.removeEventListener(type, hear);
      drawn.leave();
      drawn.element.remove();
      end();
    },
  };
};
