import type { AttributePart } from 'lit-html';
import { PartType, directive } from 'lit-html/directive.js';
import type { DirectiveResult, PartInfo } from 'lit-html/directive.js';
import type { Held } from '../../../shared/app/index.ts';
import { linkOf, linkPreload } from '../../../shared/routing/mount/index.ts';
import type {
  DrawnLink,
  Frame,
  LinkOptions,
} from '../../../shared/routing/mount/index.ts';
import type { RouterModel } from '../../../shared/routing/router/index.ts';
import { Placed } from '../view/index.ts';
import type { Follow, Self } from '../view/index.ts';
import { routerOf } from './frame.ts';

class LinkDirective extends Placed {
  protected at: Held | undefined;
  #element: HTMLAnchorElement | undefined;
  #now!: { readonly frame: Frame; readonly link: LinkOptions };
  #drawn!: DrawnLink;
  #watched: string | undefined;
  #watching: Follow = () => () => {};
  readonly #loading = linkPreload(() => this.#now);

  constructor(info: PartInfo) {
    super(info);
    if (info.type !== PartType.ATTRIBUTE || info.name !== 'href')
      throw new Error(
        '[@kestack/kabuki/routing] Router.link is the href of an <a>: <a href=${Router.link(self, { to })}>',
      );
  }

  readonly #listening: Follow = () => {
    const element = this.#element!;
    const left = new AbortController();
    const { signal } = left;
    const { mouseenter, mouseleave, focus, touchstart, stop } = this.#loading;
    element.addEventListener(
      'click',
      (event) => this.#drawn.click(event, element.target),
      { signal },
    );
    for (const [type, heard] of Object.entries({
      mouseenter,
      mouseleave,
      focus,
      touchstart,
    }))
      element.addEventListener(type, heard, { signal, passive: true });
    return () => {
      left.abort();
      stop();
    };
  };

  override update(part: AttributePart, given: [Self, LinkOptions]): unknown {
    this.#element = part.element as HTMLAnchorElement;
    return super.update(part, given);
  }

  render(self: Self, link: LinkOptions): string {
    const frame = routerOf(self, 'Router.link');
    const router = frame.instance;
    this.at = self.place.instance;
    this.#now = { frame, link };
    const drawn = () => linkOf(frame, router.model as RouterModel, link);
    const active = this.read([router.subscribe], () => drawn().active);
    this.#drawn = drawn();
    const { href } = this.#drawn;
    const element = this.#element;
    if (element) {
      element.toggleAttribute('data-active', active);
      this.follow(this.#listening);
      const watched = `${link.preload} ${href}`;
      if (watched !== this.#watched) {
        this.#watched = watched;
        this.#watching = () => this.#loading.watch(element);
      }
      this.follow(this.#watching);
    }
    return href;
  }
}

/**
 * A link to a Route: the `href` of a plain `<a>`.
 *
 * A plain click moves the app, unless an `@click` written before the `href`
 * prevents it. In the browser the `<a>` has `data-active` when the current
 * Route is it or under it.
 *
 * @example
 * html`<a class="tab" href=${Router.link(self, { to: routes.Home() })}>Home</a>`
 */
export const link: (self: Self, options: LinkOptions) => DirectiveResult =
  directive(LinkDirective);
