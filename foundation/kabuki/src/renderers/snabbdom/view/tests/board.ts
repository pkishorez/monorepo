import type { VNode } from 'snabbdom';
import { Schema } from 'effect';
import { afterEach, beforeEach, vi } from 'vitest';
import { Actor, Runtime } from '../../../../core/index.ts';
import { registry } from '../../../../shared/app/registry.ts';
import { Kabuki, View, mount } from '../public.ts';
import type { Drawn, Mounted, MountOptions, ViewProps } from '../types.ts';

export const Cell = Actor.define('Cell', {
  input: { name: Schema.String },
  model: { name: Schema.String, look: Schema.String },
  message: { Looked: { look: Schema.String } },
}).build({
  init: ({ name }) => ({ model: { name, look: 'p' } }),
  on: { Looked: ({ look }, { model }) => ({ model: { ...model, look } }) },
});

export const Board = Actor.define('Board', {
  model: { ids: Schema.Array(Schema.String), look: Schema.String },
  message: {
    Arranged: { ids: Schema.Array(Schema.String) },
    Looked: { look: Schema.String },
  },
}).build({
  init: () => ({ model: { ids: ['a', 'b', 'c'], look: '' } }),
  children: {
    cells: Actor.child(Cell, {
      each: ({ model }) => model.ids,
      input: (_, name) => ({ name }),
    }),
  },
  on: {
    Arranged: ({ ids }, { model }) => ({ model: { ...model, ids } }),
    Looked: ({ look }, { model }) => ({ model: { ...model, look } }),
  },
});

export type BoardSelf = ViewProps<typeof Board>;
export type CellSelf = ViewProps<typeof Cell>;

export const flush = () => new Promise<void>((done) => setTimeout(done, 0));

export const boards = () => {
  let host = document.createElement('div');
  let mounted: Mounted | undefined;
  let runtime = Runtime.make(Board);

  beforeEach(() => {
    registry.clear();
    host = document.createElement('div');
    document.body.append(host);
    runtime = Runtime.make(Board);
  });
  afterEach(async () => {
    mounted?.unmount();
    mounted = undefined;
    await runtime.dispose();
    host.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  return {
    host: () => host,
    html: () => host.innerHTML,
    find: <E extends Element = HTMLElement>(selector: string) =>
      host.querySelector<E>(selector)!,
    all: (selector: string) => [...host.querySelectorAll(selector)],
    show: (node: VNode, options?: MountOptions) => {
      mounted = mount(host, node, options);
      return mounted;
    },
    board: (draw: (self: BoardSelf) => Drawn, options?: MountOptions) => {
      const view = View.make(Board, draw);
      mounted = mount(host, Kabuki({ of: runtime, view }), options);
      return mounted;
    },
    look: (look: string) => runtime.root.send({ _tag: 'Looked', look }),
    arrange: (...ids: ReadonlyArray<string>) =>
      runtime.root.send({ _tag: 'Arranged', ids }),
    cell: (name: string, look: string) =>
      runtime.root.children.cells
        .find((cell) => cell.key === name)!
        .send({ _tag: 'Looked', look }),
  };
};
