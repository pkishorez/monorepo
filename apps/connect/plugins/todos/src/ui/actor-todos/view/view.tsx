import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { unreachable } from '../logic/shared/index.ts';
import type { TodosShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof TodosShape> & {
  readonly lists: ReadonlyArray<{
    readonly key: string;
    readonly view: ReactNode;
  }>;
};

const why = (
  status: { readonly state: string; readonly detail: string | null } | null,
) =>
  status === null
    ? 'not reporting this Plugin yet'
    : status.detail === null
      ? status.state.toLowerCase()
      : `${status.state.toLowerCase()}: ${status.detail}`;

export function Body(self: BodyProps) {
  const waiting = unreachable(self);
  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">To-dos</h1>
        <p className="text-sm text-muted-foreground">
          Each Computer keeps its own list.
        </p>
      </header>
      {self.model.heard && self.lists.length === 0 && waiting.length === 0 && (
        <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          No Computer runs todos yet. Turn it on for one under Computers.
        </p>
      )}
      {self.lists.map(({ key, view }) => (
        <div key={key}>{view}</div>
      ))}
      {waiting.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
          {waiting.map((each) => (
            <li key={each.id}>
              {each.name}: {why(each.status)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
