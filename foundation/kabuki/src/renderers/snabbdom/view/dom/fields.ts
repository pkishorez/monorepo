import type { Module, VNode, VNodeData } from 'snabbdom';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);

const isField = (element: unknown): element is Field =>
  TAGS.has((element as Partial<Element> | undefined)?.tagName ?? '');

const settle = (field: Field, { value, checked }: VNodeData): void => {
  if (
    value !== undefined &&
    (typeof value === 'number'
      ? field.value === '' || Number(field.value) !== value
      : field.value !== String(value ?? ''))
  )
    field.value = String(value ?? '');
  if (checked !== undefined && 'checked' in field && field.checked !== checked)
    field.checked = checked;
};

export interface Fields {
  readonly module: Module;
  typed(event: Event): boolean;
  settle(): void;
}

export const fieldsOf = (): Fields => {
  const shown = new Map<Field, VNodeData>();
  const picked = new Set<Field>();
  const wanted = new Set<Field>();
  const keep = (was: VNode, { elm, data }: VNode) => {
    if (!data?.props && !was.data?.props) return;
    if (!isField(elm)) return;
    if (data?.props && ('value' in data.props || 'checked' in data.props))
      shown.set(elm, data);
    else shown.delete(elm);
    if (elm.tagName === 'SELECT') picked.add(elm);
  };
  const settleAll = (fields: Set<Field>) => {
    for (const field of fields) {
      const data = shown.get(field);
      if (data) settle(field, data.props!);
    }
    fields.clear();
  };
  return {
    module: {
      create: keep,
      update: keep,
      destroy: ({ elm, data }) => {
        if (data?.props) shown.delete(elm as Field);
      },
      post: () => settleAll(picked),
    },
    typed: ({ type, target }) => {
      if (!isField(target) || !shown.get(target)?.on?.[type]) return false;
      wanted.add(target);
      if (target.type === 'radio')
        for (const each of shown.keys())
          if (each.type === 'radio' && each.name === target.name)
            wanted.add(each);
      return true;
    },
    settle: () => settleAll(wanted),
  };
};
