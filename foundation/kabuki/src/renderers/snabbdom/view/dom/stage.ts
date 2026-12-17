import type { Module, VNode } from 'snabbdom';
import { init } from 'snabbdom/build/init.js';
import { vnode } from 'snabbdom/build/vnode.js';
import { enter, rootPart } from '../shared/index.ts';
import type { Part, PartNode, Stage } from '../shared/index.ts';
import { adopt } from './adopt.ts';
import { fieldsOf } from './fields.ts';
import { modulesWith } from './modules.ts';

/** What `mount` and `hydrate` take besides. */
export interface MountOptions {
  /** Snabbdom modules of the app's own, run after the ones every View has. */
  readonly modules?: ReadonlyArray<Module>;
}

/** A tree drawn on the page. */
export interface Mounted {
  /** Draws another tree in its place, keeping what is the same. */
  readonly redraw: (node: VNode) => void;
  readonly unmount: () => void;
}

const guarded = (run: () => void) => {
  try {
    run();
  } catch (error) {
    reportError(error);
  }
};

const keepingFocus = (run: () => void) => {
  const held = document.activeElement;
  run();
  if (
    held instanceof HTMLElement &&
    held !== document.body &&
    held.isConnected &&
    document.activeElement === document.body
  )
    held.focus({ preventScroll: true });
};

const hostOf = (host: Element, children: Array<VNode>): VNode =>
  vnode('host', {}, children, undefined, host);

const stageOn = (host: Element, own: ReadonlyArray<Module>) => {
  const fields = fieldsOf();
  const modules = modulesWith(fields, own);
  const patched = init(modules);
  const changed = new Set<Part>();
  const unsettled = new Set<Part>();
  const created: Array<Part> = [];
  const after: Array<readonly [Part, () => void]> = [];
  let settled = true;
  let drawing = false;
  let waiting = false;

  const place = () => {
    for (const part of created.splice(0)) part.placed();
  };

  const patch = (was: VNode, now: VNode) =>
    keepingFocus(() => {
      try {
        patched(was, now);
      } finally {
        if (settled) place();
      }
    });

  const drawChanged = () => {
    const parts = [...changed].sort((a, b) => a.depth - b.depth);
    for (const part of parts)
      if (changed.delete(part) && part.stale) guarded(() => part.redraw());
  };

  const flush = () => {
    waiting = false;
    if (drawing) return;
    drawing = true;
    while (changed.size > 0 || after.length > 0) {
      drawChanged();
      if (changed.size > 0) continue;
      for (const [part, run] of after.splice(0)) if (!part.ended) guarded(run);
    }
    drawing = false;
    fields.settle();
  };

  const soon = () => {
    if (drawing || waiting) return;
    waiting = true;
    queueMicrotask(flush);
  };

  const now = (run: () => void) => {
    const inside = drawing;
    drawing = true;
    try {
      run();
    } finally {
      drawing = inside;
    }
    flush();
  };

  const stage: Stage = {
    onPage: true,
    get settled() {
      return settled;
    },
    mark: (part) => {
      changed.add(part);
      soon();
    },
    awaitSettled: (part) => void unsettled.add(part),
    later: (part, run) => {
      after.push([part, run]);
      soon();
    },
    entered: (part) => void created.push(part),
    patch,
    failed: (part, error) => {
      for (let at = part.parent; at; at = at.parent)
        if (at.catches) {
          console.error(
            '[@kestack/kabuki] a View threw while it was drawn:',
            error,
          );
          return at.catches(error);
        }
      reportError(error);
    },
  };

  const typed = (event: Event) => {
    if (fields.typed(event)) soon();
  };
  host.addEventListener('input', typed);
  host.addEventListener('change', typed);

  return {
    stage,
    patch,
    now,
    hydrate: (root: PartNode, tree: VNode) => {
      settled = false;
      try {
        enter(root, stage);
        adopt(tree, host, { modules, patch });
      } finally {
        settled = true;
        place();
      }
      for (const part of unsettled) part.drawAgain();
      unsettled.clear();
    },
    close: () => {
      host.removeEventListener('input', typed);
      host.removeEventListener('change', typed);
    },
  };
};

const drawOn = (
  host: Element,
  node: VNode,
  { modules = [] }: MountOptions,
  draw: (on: ReturnType<typeof stageOn>, root: PartNode, tree: VNode) => void,
): Mounted => {
  const on = stageOn(host, modules);
  const root = rootPart(node);
  let tree = hostOf(host, [root]);
  on.now(() => draw(on, root, tree));
  const put = (children: Array<VNode>) =>
    on.now(() => {
      const was = tree;
      tree = hostOf(host, children);
      on.patch(was, tree);
    });
  return {
    redraw: (next) => put([rootPart(next)]),
    unmount: () => {
      put([]);
      on.close();
    },
  };
};

/**
 * Draws a tree in an element, in place of whatever is there, before it
 * returns: `mount(document.getElementById('root')!, App())`.
 */
export const mount = (
  host: Element,
  node: VNode,
  options: MountOptions = {},
): Mounted => {
  host.replaceChildren();
  return drawOn(host, node, options, ({ stage, patch }, root, tree) => {
    enter(root, stage);
    patch(hostOf(host, []), tree);
  });
};

/**
 * Takes over the HTML `html` drew of the same tree, keeping its nodes.
 *
 * Where the HTML is not what is drawn now, that element's children are drawn
 * again.
 */
export const hydrate = (
  host: Element,
  node: VNode,
  options: MountOptions = {},
): Mounted =>
  drawOn(host, node, options, ({ hydrate }, root, tree) => hydrate(root, tree));
