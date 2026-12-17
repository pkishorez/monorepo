import type { Module, VNode, VNodeStyle } from 'snabbdom';

type Styles = Readonly<Record<string, string | undefined>>;

const NONE: VNodeStyle = {};

const stylesOf = (node: VNode): VNodeStyle => node.data?.style ?? NONE;

const write = (element: HTMLElement, name: string, value: string) => {
  if (name.startsWith('--')) element.style.setProperty(name, value);
  else element.style[name as 'color'] = value;
};

const writeAll = (element: HTMLElement, styles: Styles) => {
  for (const [name, value] of Object.entries(styles))
    write(element, name, value ?? '');
};

const PHASES = new Set(['delayed', 'remove', 'destroy']);

const update = (was: VNode, now: VNode): void => {
  const before = stylesOf(was);
  const after = stylesOf(now);
  if (before === after) return;
  const element = now.elm as HTMLElement;
  for (const name of Object.keys(before))
    if (!PHASES.has(name) && !(name in after)) write(element, name, '');
  for (const [name, value] of Object.entries(after))
    if (!PHASES.has(name) && value !== before[name])
      write(element, name, (value as string | undefined) ?? '');
  const late = Object.entries(after.delayed ?? {}).filter(
    ([name, value]) => value !== before.delayed?.[name],
  );
  if (late.length > 0)
    requestAnimationFrame(() =>
      requestAnimationFrame(() => writeAll(element, Object.fromEntries(late))),
    );
};

const destroy = (node: VNode): void => {
  const leaving = stylesOf(node).destroy;
  if (leaving) writeAll(node.elm as HTMLElement, leaving as Styles);
};

const remove = (node: VNode, removed: () => void): void => {
  const leaving = stylesOf(node).remove;
  if (!leaving) return removed();
  const element = node.elm as HTMLElement;
  void element.offsetLeft;
  writeAll(element, leaving);
  const moving = (element.getAnimations?.() ?? []).filter(
    (each) => each instanceof CSSTransition,
  );
  if (moving.length === 0) return removed();
  void Promise.allSettled(moving.map((each) => each.finished)).then(removed);
};

export const styleModule: Module = {
  create: update,
  update,
  destroy,
  remove,
};
