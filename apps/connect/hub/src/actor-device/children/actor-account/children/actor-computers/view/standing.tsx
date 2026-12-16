import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import type { ComputerRow } from '../logic/shared/index.ts';

const appsOf = (count: number) =>
  count === 0 ? 'No apps yet' : count === 1 ? '1 app' : `${count} apps`;

export function Standing({
  computer,
  counted = true,
}: {
  readonly computer: ComputerRow;
  readonly counted?: boolean;
}) {
  if (computer.removing) return <>Removing…</>;
  const kind = computer.kind === null ? '' : ` · ${computer.kind}`;
  if (computer.outdated || computer.update?.required === true)
    return <>Needs an update{kind}</>;
  if (computer.online)
    return (
      <>
        Online{kind}
        {counted && ` · ${appsOf(computer.apps.length)}`}
      </>
    );
  return (
    <>
      Offline · seen <Freshness at={computer.lastSeen} />
      {kind}
    </>
  );
}

export function StandingLine(props: {
  readonly computer: ComputerRow;
  readonly counted?: boolean;
}) {
  return (
    <span className="flex max-w-full min-w-0 items-center gap-1.5 tabular-nums">
      <StatusDot tone={props.computer.tone} />
      <span className="truncate">
        <Standing {...props} />
      </span>
    </span>
  );
}
