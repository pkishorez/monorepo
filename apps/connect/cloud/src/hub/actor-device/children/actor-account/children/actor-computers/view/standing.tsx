import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import type { ComputerRow } from '../logic/shared/index.ts';

const appsOf = (count: number) =>
  count === 0 ? 'No apps yet' : count === 1 ? '1 app' : `${count} apps`;

export function Standing({ computer }: { readonly computer: ComputerRow }) {
  if (computer.removing) return <>Removing…</>;
  const kind = computer.kind === null ? '' : ` · ${computer.kind}`;
  if (computer.outdated) return <>Needs an update{kind}</>;
  if (computer.online)
    return (
      <>
        Online{kind} · {appsOf(computer.apps.length)}
      </>
    );
  return (
    <>
      Offline · seen <Freshness at={computer.lastSeen} />
      {kind}
    </>
  );
}
