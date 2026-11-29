import { useEffect, useRef } from 'react';
import { ArrowLeftIcon, ChevronRightIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import { McpPicker } from '../../../view/shared/index.ts';
import {
  asksComputer,
  chosenOf,
  firstReachableOf,
} from '../logic/shared/index.ts';
import type { NewChatShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof NewChatShape>;

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  const chosen = chosenOf(self);
  const several = asksComputer(self);
  const dismiss = () => send({ _tag: 'Dismissed' });
  const firstReachable = useRef<HTMLButtonElement>(null);
  const mcpsHeading = useRef<HTMLHeadingElement>(null);
  const picking = chosen === null;
  useEffect(() => {
    if (picking) firstReachable.current?.focus();
  }, [picking]);
  useEffect(() => {
    if (model.picked !== null) mcpsHeading.current?.focus();
  }, [model.picked]);
  const firstReachableId = firstReachableOf(self);
  return (
    <section
      aria-labelledby="new-chat-title"
      className="flex min-h-0 flex-col gap-5 overflow-y-auto pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <header className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Back to chats"
          onClick={dismiss}
          className="-ml-2 touch-manipulation md:hidden pointer-coarse:size-11"
        >
          <ArrowLeftIcon aria-hidden />
        </Button>
        <div className="flex flex-col">
          <h2 id="new-chat-title" className="text-base font-semibold">
            New chat
          </h2>
          <p className="text-xs text-muted-foreground">
            {chosen === null
              ? 'Step 1 of 2: where Claude runs'
              : several
                ? 'Step 2 of 2: what Claude may use'
                : 'What Claude may use'}
          </p>
        </div>
      </header>

      {chosen === null && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">
            Which Computer should it run on?
          </legend>
          <ul className="flex flex-col gap-1">
            {props.computers.map((computer) => (
              <li key={computer.id}>
                <button
                  type="button"
                  ref={
                    computer.id === firstReachableId
                      ? firstReachable
                      : undefined
                  }
                  aria-disabled={computer.reachable ? undefined : true}
                  onClick={() => {
                    if (computer.reachable)
                      send({ _tag: 'ComputerPicked', computer: computer.id });
                  }}
                  className="flex min-h-12 w-full touch-manipulation items-center gap-3 rounded-lg border border-border px-3 py-2.5 text-left transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span
                      className={
                        computer.reachable
                          ? 'truncate text-sm font-medium'
                          : 'truncate text-sm font-medium text-muted-foreground'
                      }
                    >
                      {computer.name}
                    </span>
                    {!computer.reachable && (
                      <span className="text-xs text-muted-foreground">
                        Offline
                      </span>
                    )}
                  </span>
                  {computer.reachable && (
                    <ChevronRightIcon
                      aria-hidden
                      className="size-4 text-muted-foreground"
                    />
                  )}
                </button>
              </li>
            ))}
          </ul>
          <div>
            <Button
              variant="ghost"
              onClick={dismiss}
              className="touch-manipulation pointer-coarse:h-11"
            >
              Cancel
            </Button>
          </div>
        </fieldset>
      )}

      {chosen !== null && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 px-3 py-2">
            <p className="min-w-0 truncate text-sm">
              <span className="text-muted-foreground">Runs on </span>
              <span className="font-medium">{chosen.name}</span>
            </p>
            {several && (
              <Button
                variant="link"
                size="sm"
                disabled={model.creating}
                onClick={() => send({ _tag: 'ComputerUnpicked' })}
                className="touch-manipulation px-0 pointer-coarse:h-11"
              >
                Change
              </Button>
            )}
          </div>
          {chosen.reachable ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1 px-3">
                <h3
                  ref={mcpsHeading}
                  tabIndex={-1}
                  className="text-sm font-medium outline-none"
                >
                  Which MCPs may it use?
                </h3>
                <p className="text-xs text-pretty text-muted-foreground">
                  Claude can use their tools in this chat. You can change them
                  later.
                </p>
              </div>
              <McpPicker
                mcps={model.mcps}
                listed={model.listed}
                unlisted={model.unlisted}
                picked={[]}
                busy={model.creating}
                submit="Start chat"
                submitting="Starting…"
                onSubmit={(mcps) =>
                  send({ _tag: 'StartAsked', mcps: [...mcps] })
                }
                onCancel={dismiss}
              />
            </div>
          ) : (
            <p className="px-3 text-sm text-muted-foreground">
              {chosen.name} is offline. Chats start once it’s back
              {several ? ', or pick another Computer.' : '.'}
            </p>
          )}
          {model.problem !== null && (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {model.problem}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
