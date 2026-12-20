import type { FileReview } from '../../../../../../../../server/rpc/contract/index.js';

export function Since({
  state,
  long = false,
}: {
  readonly state: FileReview | null;
  readonly long?: boolean;
}) {
  if (state !== 'changed' && state !== 'new') return null;
  return (
    <span
      title={
        state === 'changed'
          ? 'Changed since you reviewed it'
          : 'New since your review'
      }
      className="shrink-0 rounded-sm bg-(--change-modified)/15 px-1 text-caption text-(--change-modified)"
    >
      {long
        ? state === 'changed'
          ? 'changed since you reviewed'
          : 'new since your review'
        : state === 'changed'
          ? 'since'
          : 'new'}
    </span>
  );
}
