import type { VNode } from 'snabbdom';

const NAMES: Readonly<Record<string, string>> = {
  acceptCharset: 'accept-charset',
  className: 'class',
  defaultChecked: 'checked',
  defaultValue: 'value',
  htmlFor: 'for',
  httpEquiv: 'http-equiv',
};

const NOT_WRITTEN = new Set([
  'currentTime',
  'indeterminate',
  'innerHTML',
  'innerText',
  'playbackRate',
  'scrollLeft',
  'scrollTop',
  'selectedIndex',
  'textContent',
  'volume',
]);

const PHASES = new Set(['delayed', 'remove', 'destroy']);

const kebab = (name: string) =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

const cssName = (name: string) =>
  name.startsWith('--')
    ? name
    : name === 'cssFloat'
      ? 'float'
      : kebab(name).replace(/^(webkit|moz|ms)-/, '-$1-');

export interface Selector {
  readonly tag: string;
  readonly id: string;
  readonly classes: ReadonlyArray<string>;
}

export const selectorOf = (sel: string): Selector => {
  const hash = sel.indexOf('#');
  const dot = sel.indexOf('.', hash);
  const idAt = hash > 0 ? hash : sel.length;
  const classAt = dot > 0 ? dot : sel.length;
  return {
    tag:
      hash !== -1 || dot !== -1 ? sel.slice(0, Math.min(idAt, classAt)) : sel,
    id: idAt < classAt ? sel.slice(idAt + 1, classAt) : '',
    classes: dot > 0 ? sel.slice(classAt + 1).split('.') : [],
  };
};

export const contentOf = ({ sel, data }: VNode): string | undefined => {
  const { innerHTML, textContent, innerText, value } = data?.props ?? {};
  if (innerHTML !== undefined) return 'innerHTML';
  if (textContent !== undefined) return 'textContent';
  if (innerText !== undefined) return 'innerText';
  return value !== undefined && selectorOf(sel ?? '').tag === 'textarea'
    ? 'value'
    : undefined;
};

export const attributesOf = (node: VNode): ReadonlyMap<string, string> => {
  const { tag, id, classes } = selectorOf(node.sel!);
  const { attrs, props, class: toggled, dataset, style, is, ns } = node.data!;
  const found = new Map<string, string>();
  const set = (name: string, value: unknown) => {
    const key = ns === undefined ? name.toLowerCase() : name;
    if (value === false) found.delete(key);
    else found.set(key, value === true ? '' : String(value));
  };
  if (is !== undefined) set('is', is);
  if (id) set('id', id);
  if (classes.length > 0) set('class', classes.join(' '));
  for (const [name, value] of Object.entries(attrs ?? {})) set(name, value);
  for (const [name, value] of Object.entries(props ?? {})) {
    if (NOT_WRITTEN.has(name)) continue;
    if (name === 'value' && (tag === 'select' || tag === 'textarea')) continue;
    if (tag.includes('-') && name !== 'className' && name !== 'id') continue;
    if (['string', 'number', 'boolean'].includes(typeof value))
      set(NAMES[name] ?? name, value);
  }
  if (toggled) {
    const names = new Set(found.get('class')?.split(/\s+/).filter(Boolean));
    for (const [name, on] of Object.entries(toggled))
      if (on) names.add(name);
      else names.delete(name);
    if (names.size > 0) set('class', [...names].join(' '));
    else found.delete('class');
  }
  for (const [name, value] of Object.entries(dataset ?? {}))
    set(`data-${kebab(name)}`, String(value));
  const styles = Object.entries(style ?? {}).flatMap(([name, value]) =>
    PHASES.has(name) || value === undefined || value === ''
      ? []
      : [`${cssName(name)}: ${String(value)}`],
  );
  if (styles.length > 0)
    set('style', [found.get('style'), ...styles].filter(Boolean).join('; '));
  return found;
};
