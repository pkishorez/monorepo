import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import type { ComputerRow } from '../logic/shared/index.ts';

function Standing({ computer }: { readonly computer: ComputerRow }) {
  if (computer.removing) return <>Removing…</>;
  if (computer.outdated || computer.update?.required === true)
    return <>Needs an update</>;
  if (computer.online) return <>Online</>;
  return (
    <>
      Last seen <Freshness at={computer.lastSeen} />
    </>
  );
}

export function StandingLine({ computer }: { readonly computer: ComputerRow }) {
  return (
    <span className="flex max-w-full min-w-0 items-center gap-2 tabular-nums">
      <StatusDot tone={computer.tone} />
      <span className="truncate">
        <Standing computer={computer} />
      </span>
    </span>
  );
}
