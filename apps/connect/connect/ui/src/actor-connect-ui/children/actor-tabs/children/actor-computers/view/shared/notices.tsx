import type { PageNotice } from '@kestack/web-platform/ui/blocks/page';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Outcome } from '../../shared/index.ts';

const names = new Intl.ListFormat('en');

const problemNotice = (id: string, text: string): PageNotice => ({
  id,
  content: (
    <p role="alert" className="pt-3 text-label text-pretty text-destructive">
      {text}
    </p>
  ),
});

export const accountNotice = (problem: string | null) =>
  problem === null ? null : problemNotice('account', problem);

const laterLine = (later: ReadonlyArray<string>) =>
  `${names.format(later)} will get this when ${later.length === 1 ? 'it’s' : 'they’re'} back.`;

const removedNotice = (
  { name }: { readonly name: string },
  later: ReadonlyArray<string>,
  onUndo: () => void,
): PageNotice => ({
  id: 'removed',
  content: (
    <div className="mt-3 flex min-h-14 items-center gap-3 rounded-card bg-muted py-2 pr-2 pl-4 text-label">
      <p role="status" className="flex-1 text-pretty">
        {name} is removed. {later.length > 0 && laterLine(later)}
      </p>
      <Button variant="surface" size="sm" onClick={onUndo}>
        Undo
      </Button>
    </div>
  ),
});

export const outcomeNotice = (
  { refused, later, removed }: Outcome,
  onAdd: (added: { readonly computerId: string; readonly app: string }) => void,
): PageNotice | null => {
  if (refused !== null)
    return problemNotice('refused', `That didn’t work: ${refused}`);
  if (removed !== null)
    return removedNotice(removed, later, () =>
      onAdd({ computerId: removed.computerId, app: removed.id }),
    );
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
