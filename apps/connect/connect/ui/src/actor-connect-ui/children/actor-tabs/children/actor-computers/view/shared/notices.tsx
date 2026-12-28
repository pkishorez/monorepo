import type { PageNotice } from '@kestack/web-platform/ui/blocks/page';
import { problemNotice, removedNotice } from '../../../../view/shared/index.ts';
import type { Outcome } from '../../shared/index.ts';

const names = new Intl.ListFormat('en');

export const accountNotice = (problem: string | null) =>
  problem === null ? null : problemNotice('account', problem);

const laterLine = (later: ReadonlyArray<string>) =>
  `${names.format(later)} will get this when ${later.length === 1 ? 'it’s' : 'they’re'} back.`;

const removedLine = (
  { name, local }: NonNullable<Outcome['removed']>,
  later: ReadonlyArray<string>,
) =>
  [
    `${name} is removed.`,
    ...(local === null ? [] : ['Its data stays.']),
    ...(later.length === 0 ? [] : [laterLine(later)]),
  ].join(' ');

export const outcomeNotice = (
  { refused, later, removed }: Outcome,
  onUndo: (removed: NonNullable<Outcome['removed']>) => void,
): PageNotice | null => {
  if (refused !== null)
    return problemNotice('refused', `That didn’t work: ${refused}`);
  if (removed !== null)
    return removedNotice(removedLine(removed, later), () => onUndo(removed));
  if (later.length === 0) return null;
  return {
    id: 'later',
    content: (
      <p
        role="status"
        className="pt-3 text-label text-pretty text-muted-foreground"
      >
        Saved. {laterLine(later)}
      </p>
    ),
  };
};
