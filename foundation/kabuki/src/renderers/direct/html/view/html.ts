import type { Role, Aria, Attribute } from './attributes.ts';
import type { Handle } from '../../../../shared/app/index.ts';
import type { Drawn } from './draw.ts';
import type { ViewOf } from './view.ts';

type Scalar = string | number | boolean | null | undefined;
type Value<S, T> = T | ((self: S) => T);
type Message<S> = S extends { send: (message: infer M) => void } ? M : never;
type Events = HTMLElementEventMap & SVGElementEventMap;
type Payload<E, K extends keyof Events> = {
  readonly event: Events[K];
  readonly element: E;
} & Pick<E, Extract<keyof E, 'value' | 'checked' | 'files' | 'selectedIndex'>> &
  Pick<
    Events[K],
    Extract<
      keyof Events[K],
      | 'key'
      | 'code'
      | 'button'
      | 'clientX'
      | 'clientY'
      | 'shiftKey'
      | 'metaKey'
      | 'altKey'
      | 'ctrlKey'
    >
  >;

export interface Part {
  update?(): void;
  leave?(): void;
}
export type Attach = (owner: Drawn, node: Element) => Part;
export type Setting =
  | {
      kind: 'attr' | 'prop' | 'style';
      name: string;
      value: Value<any, unknown>;
    }
  | { kind: 'event'; name: string; handler: unknown }
  | { kind: 'attach'; attach: Attach };
export interface Tag {
  readonly tag: string;
  readonly settings: readonly Setting[];
  readonly contents: readonly Content[];
}
export class Region {
  readonly kind = 'region';
  constructor(readonly attach: (owner: Drawn, end: Comment) => Part) {}
}
export class Children {
  constructor(
    readonly read: (self: any) => unknown,
    readonly view: ViewOf<any>,
    readonly kind: 'single' | 'list' = 'list',
  ) {}
}
export type Content<S = any> =
  | Tag
  | Region
  | Children
  | Value<S, Scalar>
  | readonly Content<S>[];

/** An immutable element description with functions in dynamic positions. */
export class Builder<S, T extends keyof Elements> implements Tag {
  constructor(
    readonly tag: T,
    readonly settings: readonly Setting[] = [],
    readonly contents: readonly Content[] = [],
  ) {}
  private add(setting: Setting): Builder<S, T> {
    return new Builder(this.tag, [...this.settings, setting], this.contents);
  }
  children(
    this: T extends
      | 'area'
      | 'base'
      | 'br'
      | 'col'
      | 'embed'
      | 'hr'
      | 'img'
      | 'input'
      | 'link'
      | 'meta'
      | 'source'
      | 'track'
      | 'wbr'
      ? never
      : this,
    ...contents: Content<S>[]
  ): Builder<S, T> {
    return new Builder(this.tag, this.settings, contents);
  }
  role(value: Value<S, Role | undefined>) {
    return this.add({ kind: 'attr', name: 'role', value });
  }
  aria<K extends keyof Aria>(
    name: K,
    value: Value<S, Aria[NoInfer<K>] | undefined>,
  ) {
    return this.add({ kind: 'attr', name: 'aria-' + name, value });
  }
  attr<const K extends string>(
    name: K extends `aria-${string}` ? K & `aria-${keyof Aria}` : K,
    value: Value<S, Attribute<NoInfer<K>> | null | undefined>,
  ) {
    return this.add({ kind: 'attr', name, value });
  }
  prop<
    K extends Exclude<
      keyof Elements[T] & string,
      | 'innerHTML'
      | 'outerHTML'
      | 'innerText'
      | 'outerText'
      | 'textContent'
      | `on${string}`
    >,
  >(name: K, value: Value<S, Elements[T][K]>) {
    return this.add({ kind: 'prop', name, value });
  }
  class(value: Value<S, string | undefined>) {
    return this.attr('class', value);
  }
  id(value: Value<S, string>) {
    return this.attr('id', value);
  }
  style(name: string, value: Value<S, string | undefined>) {
    return this.add({ kind: 'style', name, value });
  }
  type(
    this: Elements[T] extends { type: string } ? this : never,
    value: Value<S, string>,
  ) {
    return this.attr('type', value);
  }
  placeholder(
    this: Elements[T] extends { placeholder: string } ? this : never,
    value: Value<S, string>,
  ) {
    return this.attr('placeholder', value);
  }
  href(
    this: Elements[T] extends { href: string } ? this : never,
    value: Value<S, string>,
  ) {
    return this.attr('href', value);
  }
  src(
    this: Elements[T] extends { src: string } ? this : never,
    value: Value<S, string>,
  ) {
    return this.attr('src', value);
  }
  disabled(
    this: Elements[T] extends { disabled: boolean } ? this : never,
    value: Value<S, boolean>,
  ) {
    return this.attr('disabled', value);
  }
  value(
    this: T extends
      | 'input'
      | 'textarea'
      | 'select'
      | 'option'
      | 'button'
      | 'progress'
      | 'meter'
      | 'output'
      | 'data'
      | 'li'
      ? this
      : never,
    value: Value<S, string | number>,
  ) {
    return this.add({ kind: 'prop', name: 'value', value });
  }
  selected(this: Builder<S, 'option'>, value: Value<S, boolean>) {
    return this.add({ kind: 'prop', name: 'selected', value });
  }
  checked(this: Builder<S, 'input'>, value: Value<S, boolean>) {
    return this.add({ kind: 'prop', name: 'checked', value });
  }
  on<K extends keyof Events>(
    name: K,
    handler:
      | Message<S>
      | ((payload: Payload<Elements[T], K>, self: S) => Message<S> | undefined),
  ) {
    return this.add({ kind: 'event', name, handler });
  }
  ref(attach: (element: Elements[T]) => void | (() => void)) {
    return this.bind((owner, element) => {
      if (!owner.live) return {};
      let leave: void | (() => void);
      owner.after(() => {
        leave = attach(element as Elements[T]);
      });
      return { leave: () => leave?.() };
    });
  }
  bind(attach: Attach) {
    return this.add({ kind: 'attach', attach });
  }
}

type Elements = HTMLElementTagNameMap &
  Omit<SVGElementTagNameMap, keyof HTMLElementTagNameMap>;
export type Html<S = never> = {
  readonly [K in keyof Elements]: Builder<S, K>;
} & {
  child<A>(
    read: (self: S) => Handle<NoInfer<A>> | undefined,
    view: ViewOf<A>,
  ): Children;
  children<A>(
    read: (self: S) => readonly Handle<NoInfer<A>>[],
    view: ViewOf<A>,
  ): Children;
  when(test: (self: S) => boolean, yes: Content<S>, no?: Content<S>): Region;
  boundary(
    content: Content<S>,
    fallback: (error: unknown, retry: () => void) => Content<S>,
  ): Region;
  portal(target: () => Element, content: Content<S>): Region;
  fragment(...content: Content<S>[]): readonly Content<S>[];
};

const tags = {
  child: (read: (self: any) => unknown, view: ViewOf<any>) =>
    new Children(read, view, 'single'),
  children: (read: (self: any) => unknown, view: ViewOf<any>) =>
    new Children(read, view),
  fragment: (...content: Content[]) => content,
  when: (test: (self: any) => boolean, yes: Content, no?: Content) =>
    new Region((owner, end) => {
      const slot = owner.slot(end);
      return {
        update: () => slot.show(test(owner.self) ? yes : no, 'conditional'),
        leave: () => slot.leave(),
      };
    }),
  boundary: (
    content: Content,
    fallback: (error: unknown, retry: () => void) => Content,
  ) =>
    new Region((owner, end) => {
      const errorView = owner.slot(end);
      let closed = false;
      const failed = (error: unknown) => {
        body.leave();
        errorView.show(fallback(error, retry));
      };
      const body = owner.slot(end, undefined, failed);
      const retry = () => {
        if (closed) return;
        errorView.leave();
        try {
          body.show(content);
        } catch (error) {
          failed(error);
        }
      };
      retry();
      return {
        leave() {
          closed = true;
          body.leave();
          errorView.leave();
        },
      };
    }),
  portal: (target: () => Element, content: Content) =>
    new Region((owner) => {
      if (!owner.live) return {};
      const host = target();
      const end = host.appendChild(document.createComment(''));
      const slot = owner.slot(end, host);
      return {
        update: () => slot.show(content),
        leave: () => {
          slot.leave();
          end.remove();
        },
      };
    }),
};
export const html = new Proxy(tags, {
  get(target, key) {
    if (typeof key !== 'string' || key in target)
      return Reflect.get(target, key);
    const tag = new Builder(key as keyof Elements);
    Reflect.set(target, key, tag);
    return tag;
  },
}) as unknown as Html<unknown>;
