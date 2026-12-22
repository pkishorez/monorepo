import type { Shape } from '../../../../services/kabuki-session/contract/index.ts';

type Choice = string | number | boolean;

export interface FormField {
  readonly name: string;
  readonly description?: string;
  readonly optional: boolean;
  readonly nullable: boolean;
  readonly input: Input;
}

export type Input =
  | { readonly kind: 'text' }
  | { readonly kind: 'number' }
  | { readonly kind: 'switch' }
  | { readonly kind: 'choice'; readonly options: ReadonlyArray<Choice> }
  | { readonly kind: 'group'; readonly fields: ReadonlyArray<FormField> }
  | { readonly kind: 'json'; readonly hint: string };

export type Draft = string | boolean | { readonly [name: string]: Draft };

export interface Problem {
  readonly path: string;
  readonly problem: string;
}

export type Built =
  | { readonly _tag: 'Built'; readonly value: unknown }
  | { readonly _tag: 'Unbuilt'; readonly problems: ReadonlyArray<Problem> };

const textOf = (shape: Shape): string => {
  switch (shape.kind) {
    case 'text':
      return 'string';
    case 'number':
    case 'boolean':
      return shape.kind;
    case 'choice':
      return shape.options.map((one) => JSON.stringify(one)).join(' | ');
    case 'array':
      return `${textOf(shape.of)}[]`;
    case 'struct':
      return shape.fields.length === 0
        ? '{}'
        : `{ ${shape.fields.map(({ name }) => name).join(', ')} }`;
    case 'json':
      return shape.text;
  }
};

export const inputOf = (shape: Shape): Input => {
  switch (shape.kind) {
    case 'text':
      return { kind: 'text' };
    case 'number':
      return { kind: 'number' };
    case 'boolean':
      return { kind: 'switch' };
    case 'choice':
      return { kind: 'choice', options: shape.options };
    case 'struct':
      return {
        kind: 'group',
        fields: shape.fields.map((field) => ({
          name: field.name,
          ...(field.description === undefined
            ? {}
            : { description: field.description }),
          optional: field.optional,
          nullable: field.nullable,
          input: inputOf(field.shape),
        })),
      };
    case 'array':
    case 'json':
      return { kind: 'json', hint: textOf(shape) };
  }
};

export const draftOf = (input: Input): Draft => {
  switch (input.kind) {
    case 'switch':
      return false;
    case 'group':
      return Object.fromEntries(
        input.fields.map((field) => [field.name, draftOf(field.input)]),
      );
    default:
      return '';
  }
};

export const fieldDraft = (draft: Draft, field: FormField): Draft =>
  typeof draft === 'object'
    ? (draft[field.name] ?? draftOf(field.input))
    : draftOf(field.input);

const built = (value: unknown): Built => ({ _tag: 'Built', value });

const unbuilt = (path: string, problem: string): Built => ({
  _tag: 'Unbuilt',
  problems: [{ path, problem }],
});

const isBlank = (input: Input, draft: Draft) =>
  input.kind !== 'switch' && input.kind !== 'group' && draft === '';

const textIn = (draft: Draft) => (typeof draft === 'string' ? draft : '');

const valueAt = (input: Input, draft: Draft, path: string): Built => {
  switch (input.kind) {
    case 'text':
      return built(textIn(draft));
    case 'number': {
      const text = textIn(draft).trim();
      const value = Number(text);
      return text !== '' && Number.isFinite(value)
        ? built(value)
        : unbuilt(path, text === '' ? 'Write a number' : 'Not a number');
    }
    case 'switch':
      return built(draft === true);
    case 'choice': {
      const index = textIn(draft) === '' ? -1 : Number(draft);
      return index >= 0 && index < input.options.length
        ? built(input.options[index])
        : unbuilt(path, 'Pick one');
    }
    case 'json': {
      const text = textIn(draft);
      if (text.trim() === '') return unbuilt(path, 'Write JSON');
      try {
        return built(JSON.parse(text));
      } catch {
        return unbuilt(path, 'Not JSON');
      }
    }
    case 'group': {
      const value: Record<string, unknown> = {};
      const problems: Array<Problem> = [];
      for (const field of input.fields) {
        const at = path === '' ? field.name : `${path}.${field.name}`;
        const own = fieldDraft(draft, field);
        if (isBlank(field.input, own) && field.optional) continue;
        if (isBlank(field.input, own) && field.nullable) {
          value[field.name] = null;
          continue;
        }
        const one = valueAt(field.input, own, at);
        if (one._tag === 'Unbuilt') problems.push(...one.problems);
        else value[field.name] = one.value;
      }
      return problems.length > 0 ? { _tag: 'Unbuilt', problems } : built(value);
    }
  }
};

export const valueOf = (input: Input, draft: Draft): Built =>
  valueAt(input, draft, '');

export const isBare = (input: Input): boolean =>
  input.kind === 'group' && input.fields.length === 0;

export interface Pick {
  readonly label: string;
  readonly value: unknown;
}

export type Quick =
  | { readonly kind: 'now' }
  | { readonly kind: 'pick'; readonly picks: ReadonlyArray<Pick> }
  | { readonly kind: 'ask' };

const labelOf = (choice: Choice) =>
  typeof choice === 'string' ? choice : JSON.stringify(choice);

const picksOf = (input: Input): ReadonlyArray<Pick> | null => {
  switch (input.kind) {
    case 'switch':
      return [true, false].map((value) => ({ label: String(value), value }));
    case 'choice':
      return input.options.map((value) => ({ label: labelOf(value), value }));
    default:
      return null;
  }
};

export const quickOf = (input: Input): Quick => {
  if (isBare(input)) return { kind: 'now' };
  const only =
    input.kind === 'group' && input.fields.length === 1
      ? input.fields[0]!
      : null;
  const picks = picksOf(only === null ? input : only.input);
  if (picks === null) return { kind: 'ask' };
  return {
    kind: 'pick',
    picks:
      only === null
        ? picks
        : picks.map(({ label, value }) => ({
            label,
            value: { [only.name]: value },
          })),
  };
};
