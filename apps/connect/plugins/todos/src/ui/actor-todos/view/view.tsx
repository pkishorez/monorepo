import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import {
  NativeSelect,
  NativeSelectOption,
} from '@kestack/web-platform/ui-deprecated/components/native-select';
import { shownComputer } from '../logic/shared/index.ts';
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
    ? 'hasn’t reported todos yet'
    : status.detail === null
      ? `is ${status.state.toLowerCase()}`
      : `is ${status.state.toLowerCase()}: ${status.detail}`;

export function Body(self: BodyProps) {
  const { model, send } = self;
  const shown = shownComputer(self);
  const several = model.computers.length > 1;
  return (
    <section className="flex max-w-3xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">To-dos</h1>
          {several && (
            <p className="text-sm text-muted-foreground">
              Each Computer keeps its own list.
            </p>
          )}
        </div>
        {several && shown !== null && (
          <NativeSelect
            size="sm"
            aria-label="Computer"
            value={shown.id}
            onChange={(event) =>
              send({ _tag: 'Picked', computer: event.target.value })
            }
          >
            {model.computers.map((each) => (
              <NativeSelectOption key={each.id} value={each.id}>
                {each.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </header>
      {model.heard && model.computers.length === 0 && (
        <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          No Computer runs todos yet.
        </p>
      )}
      {several && shown === null && (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-6">
          <p className="text-sm">Which Computer’s to-dos do you want?</p>
          <div className="flex flex-wrap gap-2">
            {model.computers.map((each) => (
              <Button
                key={each.id}
                variant="outline"
                onClick={() => send({ _tag: 'Picked', computer: each.id })}
              >
                {each.name}
              </Button>
            ))}
          </div>
        </div>
      )}
      {shown !== null && !shown.reachable && (
        <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          {shown.name} {why(shown.status)}.
        </p>
      )}
      {self.lists.map(({ key, view }) => (
        <div key={key}>{view}</div>
      ))}
    </section>
  );
}
