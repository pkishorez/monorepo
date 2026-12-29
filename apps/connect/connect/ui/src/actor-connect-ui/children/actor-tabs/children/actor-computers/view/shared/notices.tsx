import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import type { PageNotice } from '@kestack/web-platform/ui/blocks/page';
import type { Outcome } from '../../shared/index.ts';

const names = new Intl.ListFormat('en');

export const accountNotice = (problem: string | null): PageNotice | null =>
  problem === null
    ? null
    : {
        id: 'account',
        content: (
          <p
            role="alert"
            className="pt-3 text-label text-pretty text-destructive"
          >
            {problem}
          </p>
        ),
      };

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

const keptLine = ({ removed, later }: Outcome) => {
  if (removed !== null) return removedLine(removed, later);
  return later.length === 0 ? null : `Saved. ${laterLine(later)}`;
};

export function OutcomeToasts({
  outcome,
  onUndo,
  onGone,
}: {
  readonly outcome: Outcome;
  readonly onUndo: (removed: NonNullable<Outcome['removed']>) => void;
  readonly onGone: (notice: 'refused' | 'removed') => void;
}) {
  const { refused, removed } = outcome;
  return (
    <>
      <ToastNotice
        type="error"
        title={refused === null ? null : `That didn’t work: ${refused}`}
        onGone={() => onGone('refused')}
      />
      <ToastNotice
        about={removed}
        title={refused === null ? keptLine(outcome) : null}
        action={
          removed === null
            ? null
            : { label: 'Undo', onAction: () => onUndo(removed) }
        }
        onGone={() => onGone('removed')}
      />
    </>
  );
}
