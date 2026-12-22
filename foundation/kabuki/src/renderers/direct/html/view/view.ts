import type { AnyActor } from '../../../../core/index.ts';
import type {
  AnyView,
  ViewProps as SharedProps,
} from '../../../../shared/app/index.ts';
import { html } from './html.ts';
import type { Content, Html } from './html.ts';
import type { Self } from './draw.ts';
import { prepare } from './template.ts';
import type { Template } from './template.ts';

export type ViewProps<A> = SharedProps<A, Self>;
export interface ViewOf<A> extends AnyView<A> {
  readonly templateFor: (state: string, svg?: boolean) => Template;
}
type Write<S> = (h: Html<S>) => Content<S>;
export type Templates<A> =
  | Write<ViewProps<A>>
  | {
      readonly [K in ViewProps<A>['_tag']]: Write<
        Extract<ViewProps<A>, { _tag: K }>
      >;
    };
export const make = <A extends AnyActor>(
  actor: A,
  templates: Templates<A>,
): ViewOf<A> => {
  const elements = new Map<unknown, Template>();
  const vectors = new Map<unknown, Template>();
  return {
    actor,
    templateFor(state, svg = false) {
      const written = svg ? vectors : elements;
      const build = (
        typeof templates === 'function'
          ? templates
          : templates[state as keyof typeof templates]
      ) as Write<any>;
      let template = written.get(build);
      if (!template) written.set(build, (template = prepare(build(html), svg)));
      return template;
    },
  };
};
