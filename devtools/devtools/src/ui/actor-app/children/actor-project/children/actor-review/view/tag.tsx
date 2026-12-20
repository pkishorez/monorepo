import type { FileReview } from '../../../../../../../server/rpc/contract/index.js';

export function Tag({ state }: { readonly state: FileReview | null }) {
  if (state === 'changed')
    return (
      <span className="text-caption text-destructive">
        changed since you reviewed
      </span>
    );
  if (state === 'new')
    return (
      <span className="text-caption text-muted-foreground">
        new since your review
      </span>
    );
  return null;
}
