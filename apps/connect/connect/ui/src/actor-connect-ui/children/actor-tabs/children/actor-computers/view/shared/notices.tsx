import type { PageNotice } from '@kestack/web-platform/ui/blocks/page';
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

export const laterLine = (later: ReadonlyArray<string>) =>
  `${names.format(later)} will get this when ${later.length === 1 ? 'it’s' : 'they’re'} back.`;

export const outcomeNotice = ({
  refused,
  later,
}: Outcome): PageNotice | null => {
  if (refused !== null)
    return problemNotice('refused', `That didn’t work: ${refused}`);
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
