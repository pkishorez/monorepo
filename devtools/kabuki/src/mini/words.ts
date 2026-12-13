import type { Step, StoryDetails } from '@kestack/kabuki/fake/types';

const TEXT_MAX = 40;

export const titleOf = (name: string) =>
  name.charAt(0).toUpperCase() + name.slice(1);

export const sentenceOf = (tag: string) => {
  const spaced = tag
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

const valueOf = (value: unknown): string => {
  if (typeof value === 'string')
    return value.length > TEXT_MAX
      ? `“${value.slice(0, TEXT_MAX - 1)}…”`
      : `“${value}”`;
  if (value === null || typeof value !== 'object') return String(value);
  if (Array.isArray(value))
    return value.length === 1 ? '1 item' : `${value.length} items`;
  return '{…}';
};

const fieldsOf = (value: unknown): string | null => {
  if (value === null || typeof value !== 'object') return null;
  const shown = Object.entries(value)
    .filter(([key]) => key !== '_tag')
    .map(([key, each]) => `${key} ${valueOf(each)}`);
  return shown.length === 0 ? null : shown.join(' · ');
};

export interface StepLine {
  readonly text: string;
  readonly detail: string | null;
}

export const stepLineOf = (step: Step): StepLine => {
  if (step._tag === 'Control')
    return {
      text: `${sentenceOf(step.fake)}: ${sentenceOf(step.control).toLowerCase()}`,
      detail: fieldsOf(step.payload),
    };
  const where =
    step.slot === undefined
      ? null
      : step.key === undefined
        ? `to ${step.slot}`
        : `to ${step.slot} ${step.key}`;
  const fields = fieldsOf(step.message);
  return {
    text: sentenceOf(step.message._tag),
    detail:
      where === null
        ? fields
        : fields === null
          ? where
          : `${where} · ${fields}`,
  };
};

export const pathOf = (
  all: ReadonlyArray<StoryDetails>,
  id: string,
): ReadonlyArray<StoryDetails> => {
  const byId = new Map(all.map((each) => [each.id, each]));
  const path: Array<StoryDetails> = [];
  for (let at = byId.get(id); at !== undefined;) {
    path.unshift(at);
    at = at.parent === null ? undefined : byId.get(at.parent);
  }
  return path;
};

export const belowOf = (
  all: ReadonlyArray<StoryDetails>,
  id: string | null,
): ReadonlyArray<StoryDetails> =>
  id === null
    ? all
    : all.filter((each) => each.id.startsWith(`${id}/`) || each.id === id);
