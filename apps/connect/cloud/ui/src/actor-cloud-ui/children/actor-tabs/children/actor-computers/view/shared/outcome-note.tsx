import type { Outcome } from '../../shared/index.ts';

const names = new Intl.ListFormat('en');

export function OutcomeNote({
  outcome: { refused, later },
}: {
  readonly outcome: Outcome;
}) {
  if (refused !== null)
    return (
      <p role="alert" className="pt-3 text-label text-pretty text-destructive">
        That didn’t work: {refused}
      </p>
    );
  if (later.length === 0) return null;
  return (
    <p
      role="status"
      className="pt-3 text-label text-pretty text-muted-foreground"
    >
      Saved. {names.format(later)} will get this when{' '}
      {later.length === 1 ? 'it’s' : 'they’re'} back.
    </p>
  );
}
