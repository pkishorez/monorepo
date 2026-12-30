import { ChevronRightIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { cn } from '@kestack/web-platform/ui/foundations';
import { Actions } from '../../../../../view/shared/index.ts';
import { cardGroups } from '../shared/index.ts';
import type { Card, FakesShape } from '../shape.ts';

const CAPTION = 'px-4 text-caption text-muted-foreground';

function State({ lines }: { readonly lines: Card['state'] }) {
  return (
    <section aria-label="State" className="flex flex-col gap-1 py-3">
      <h4 className={CAPTION}>State</h4>
      <pre className="px-4 font-sans text-caption whitespace-pre-wrap text-muted-foreground tabular-nums">
        {lines.map(({ indent, text }, at) => (
          <span
            key={at}
            className="block wrap-anywhere"
            style={{ paddingInlineStart: `${indent * 2}ch` }}
          >
            {text}
          </span>
        ))}
      </pre>
    </section>
  );
}

function One({
  fake,
  onTurn,
  onRun,
}: {
  readonly fake: Card;
  readonly onTurn: () => void;
  readonly onRun: (control: string, payload: unknown) => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-expanded={fake.open}
        aria-label={fake.label}
        onClick={onTurn}
        className="flex min-h-12 w-full touch-manipulation items-center gap-2 px-4 text-left text-control outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/6 pointer-fine:hover:bg-foreground/4"
      >
        <span className="min-w-0 flex-1 truncate">{fake.label}</span>
        {fake.controls.length > 0 && (
          <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
            {fake.controls.length === 1
              ? '1 control'
              : `${fake.controls.length} controls`}
          </span>
        )}
        <ChevronRightIcon
          aria-hidden
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out motion-reduce:transition-none',
            fake.open && 'rotate-90',
          )}
        />
      </button>
      {fake.open && (
        <div className="flex flex-col divide-y divide-border border-t border-border">
          {fake.controls.length > 0 && (
            <div className="pt-1">
              <Actions
                name={fake.label}
                title="Controls"
                problem={fake.problem}
                actions={fake.controls}
                whole
                framed={false}
                onRun={onRun}
              />
            </div>
          )}
          <State lines={fake.state} />
        </div>
      )}
    </li>
  );
}

export function Body(self: ViewPropsOf<typeof FakesShape>) {
  const { send } = self;
  const groups = cardGroups(self);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-3 pt-1 pb-20">
      {groups.map(({ title, cards }) => (
        <section
          key={title}
          aria-label={title}
          className="flex shrink-0 flex-col gap-2"
        >
          {groups.length > 1 && <h3 className="px-1 text-label">{title}</h3>}
          <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-card ring-1 ring-border">
            {cards.map((card) => (
              <One
                key={card.name}
                fake={card}
                onTurn={() => send({ _tag: 'Unfolded', fake: card.name })}
                onRun={(control, payload) =>
                  send({ _tag: 'Ran', fake: card.name, control, payload })
                }
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
