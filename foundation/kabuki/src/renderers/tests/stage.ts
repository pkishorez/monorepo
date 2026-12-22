import { afterEach, beforeEach, expect, vi } from 'vitest';
import type { AppRuntime, Attachment } from '../../shared/app/index.ts';
import { registry } from '../../shared/app/registry.ts';
import { sendTo, startAfresh } from './fixture/seen.ts';
import type { Drawn, BrowserRenderer, RendererUnderTest } from './renderer.ts';

export const stageOf = <Node>({
  mount,
  hydrate,
  flush,
}: BrowserRenderer<Node> &
  Partial<Pick<RendererUnderTest<Node>, 'hydrate'>>) => {
  let host = document.createElement('div');
  let drawn: Drawn<Node> | undefined;

  const close = async () => {
    const open = drawn;
    drawn = undefined;
    if (open) await flush(() => open.unmount());
  };

  beforeEach(() => {
    registry.clear();
    localStorage.clear();
    startAfresh();
    host = document.createElement('div');
    document.body.append(host);
  });

  afterEach(async () => {
    await close();
    host.remove();
    vi.restoreAllMocks();
  });

  const text = () => host.textContent ?? '';
  const find = <E extends Element = HTMLElement>(selector: string): E => {
    const found = host.querySelector<E>(selector);
    if (!found) throw new Error(`no ${selector} in ${host.innerHTML}`);
    return found;
  };
  const until = async (test: () => boolean) => {
    const end = performance.now() + 4000;
    while (performance.now() < end && !test())
      await flush(() => new Promise((done) => setTimeout(done, 5)));
    expect(test(), `still drawn: ${text()}`).toBe(true);
  };

  return {
    open: (node: Node) => {
      drawn = mount(host, node);
    },
    show: async (node: Node) => {
      drawn = mount(host, node);
      await flush();
    },
    takeOver: async (html: string, node: Node) => {
      host.innerHTML = html;
      if (!hydrate) throw new Error('Renderer does not support hydration');
      drawn = hydrate(host, node);
      await flush();
    },
    redraw: (node: Node) => flush(() => drawn!.redraw(node)),
    close,
    text,
    find,
    all: (selector: string) => [...host.querySelectorAll(selector)],
    until,
    send: (path: string, message: unknown) =>
      flush(() => sendTo(path, message)),
  };
};

export const running = () => {
  let held: AppRuntime<any> | undefined;
  const attach: Attachment<any> = (app) => {
    held = app;
    return () => {};
  };
  return {
    attach: [attach],
    app: () => {
      if (!held) throw new Error('the app never ran');
      return held;
    },
  };
};

export const textOf = (html: string): string =>
  new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';

export const ours = (spied: {
  readonly mock: {
    readonly calls: ReadonlyArray<ReadonlyArray<unknown>>;
  };
}) =>
  spied.mock.calls
    .map((call) => String(call[0]))
    .filter((message) => message.includes('[@kestack/kabuki]'));
