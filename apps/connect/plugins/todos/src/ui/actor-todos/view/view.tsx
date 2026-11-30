import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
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
  const items = model.computers.map((each) => ({
    value: each.id,
    label: each.name,
  }));
  return (
    <section className="flex w-full max-w-2xl flex-col gap-4 self-center pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="flex min-h-11 items-center justify-between gap-3">
        <h1 className="text-title">To-dos</h1>
        {several && shown !== null && (
          <Select
            items={items}
            value={shown.id}
            onValueChange={(value) => {
              if (typeof value === 'string')
                send({ _tag: 'Picked', computer: value });
            }}
          >
            <SelectTrigger aria-label="Computer" className="w-auto max-w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </header>
      {model.heard && model.computers.length === 0 && (
        <p className="text-body text-muted-foreground">
          No Computer runs todos yet.
        </p>
      )}
      {shown !== null && !shown.reachable && (
        <p className="text-body text-muted-foreground">
          {shown.name} {why(shown.status)}.
        </p>
      )}
      {self.lists.map(({ key, view }) => (
        <div key={key}>{view}</div>
      ))}
    </section>
  );
}
