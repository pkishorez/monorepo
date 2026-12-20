import { ChevronRightIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { TrayScroll } from '@kestack/web-platform/ui/components/tray';
import { cn } from '@kestack/web-platform/ui/foundations';
import { Actions } from '../../../view/shared/index.ts';
import { fakesOf } from '../shared/index.ts';
import type { Fake, WorldShape } from '../shape.ts';

type BodyProps = ViewPropsOf<typeof WorldShape>;

const CAPTION = 'px-4 text-caption text-muted-foreground';

function State({ lines }: { readonly lines: Fake['state'] }) {
  return (
    <section aria-label="State" className="flex flex-col gap-1">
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

function Card({
  fake,
  onTurn,
  onRun,
}: {
  readonly fake: Fake;
  readonly onTurn: () => void;
  readonly onRun: (control: string, payload: unknown) => void;
}) {
  return (
    <li className="overflow-hidden rounded-card ring-1 ring-border">
      <button
        type="button"
        aria-expanded={fake.open}
        onClick={onTurn}
        className="flex min-h-12 w-full touch-manipulation items-center gap-2 px-4 text-left text-control outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/6 pointer-fine:hover:bg-foreground/4"
      >
        <span className="min-w-0 flex-1 truncate">{fake.label}</span>
        <ChevronRightIcon
          aria-hidden
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out motion-reduce:transition-none',
            fake.open && 'rotate-90',
          )}
        />
      </button>
      {fake.open && (
        <div className="flex flex-col gap-4 border-t border-border pt-3">
          <State lines={fake.state} />
          {fake.controls.length > 0 && (
            <div className="flex flex-col gap-1 border-t border-border pt-3">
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
        </div>
      )}
    </li>
  );
}

export function Body(self: BodyProps) {
  const { send } = self;
  const fakes = fakesOf(self);
  return (
    <TrayScroll className="px-3 pt-1 pb-[calc(var(--tray-under)+0.75rem)]">
      {fakes.length === 0 ? (
        <p className="px-1 py-10 text-center text-caption text-balance text-muted-foreground">
          No fake services. A Fake given to the app’s FakeWorld shows here, with
          its controls.
        </p>
      ) : (
        <ul aria-label="Fake services" className="flex flex-col gap-3">
          {fakes.map((fake) => (
            <Card
              key={fake.name}
              fake={fake}
              onTurn={() => send({ _tag: 'Unfolded', fake: fake.name })}
              onRun={(control, payload) =>
                send({ _tag: 'Ran', fake: fake.name, control, payload })
              }
            />
          ))}
        </ul>
      )}
    </TrayScroll>
  );
}
