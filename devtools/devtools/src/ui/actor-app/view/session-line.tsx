import { SESSION_KINDS } from '@kestack/devtools-kabuki/devtools';
import type { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
import { StatusDot } from './shared/index.js';

export function SessionLine({
  session,
}: {
  readonly session: KabukiSessionSummary;
}) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <StatusDot status={session.status} className="size-1.5" />
      <span
        className={
          session.kind === 'Program'
            ? 'min-w-0 truncate font-mono'
            : 'shrink-0 font-mono'
        }
      >
        {session.name}
      </span>
      <span aria-hidden>·</span>
      {session.kind === 'Program' ? (
        <span>{SESSION_KINDS.Program}</span>
      ) : (
        <a
          href={session.url}
          target="_blank"
          rel="noreferrer"
          className="min-w-0 truncate underline-offset-2 transition-colors duration-150 ease-out pointer-fine:hover:text-foreground pointer-fine:hover:underline"
        >
          {session.url}
        </a>
      )}
    </span>
  );
}
