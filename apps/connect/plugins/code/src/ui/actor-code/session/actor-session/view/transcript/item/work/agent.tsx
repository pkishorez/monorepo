import { BotIcon, ChevronRightIcon } from 'lucide-react';
import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@kestack/web-platform/ui/components/dialog';
import { type Call, nowOf, stateOf } from '../../../../logic/shared/index.ts';
import { useDrawn } from '../../drawn.ts';
import { StateMark } from './step/step.tsx';

const stepsIn = (call: Call) =>
  (call.agent ?? []).reduce(
    (sum, item) =>
      sum +
      (item.kind === 'work'
        ? item.steps.filter((step) => step.kind === 'call').length
        : 0),
    0,
  );

const lastSteps = (call: Call) => {
  const last = call.agent?.at(-1);
  return last?.kind === 'work' ? last.steps : [];
};

export function AgentStep({ call }: { readonly call: Call }) {
  const drawn = useDrawn();
  const state = stateOf(call, drawn.running);
  const { tool } = call;
  if (tool.kind !== 'agent') return null;
  const title = tool.description ?? tool.title;
  const steps = stepsIn(call);
  const said =
    state === 'running'
      ? `${steps === 0 ? 'Starting' : nowOf(lastSteps(call), drawn.folder)}…`
      : state === 'done'
        ? 'Done'
        : state === 'failed'
          ? 'Failed'
          : 'Stopped';
  const about = [tool.agentType, tool.model].filter(Boolean).join(' · ');
  return (
    <li className="flex min-w-0 flex-col">
      <Dialog phone="drawer">
        <DialogTrigger
          render={
            <button
              type="button"
              className="group -mx-2 flex min-h-12 min-w-0 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-start transition-colors duration-150 ease-out hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring motion-reduce:transition-none"
            />
          }
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <BotIcon aria-hidden className="size-3.5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-body">{title}</span>
            <span
              className={`flex min-w-0 items-center gap-1.5 text-caption ${state === 'failed' ? 'text-failed-foreground' : 'text-muted-foreground'}`}
            >
              <span className="truncate">{said}</span>
              {steps > 0 && (
                <span className="shrink-0 tabular-nums">
                  · {steps} {steps === 1 ? 'step' : 'steps'}
                </span>
              )}
            </span>
          </span>
          <StateMark state={state} />
          <ChevronRightIcon
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none"
          />
        </DialogTrigger>
        <DialogContent className="max-w-2xl">
          <div className="flex flex-col gap-1">
            <DialogTitle>{title}</DialogTitle>
            {about !== '' && <DialogDescription>{about}</DialogDescription>}
          </div>
          <Collapsible>
            <CollapsibleTrigger>What it was asked</CollapsibleTrigger>
            <CollapsiblePanel>
              <p className="pt-2 text-body text-pretty whitespace-pre-wrap">
                {tool.prompt}
              </p>
            </CollapsiblePanel>
          </Collapsible>
          <div className="flex min-w-0 flex-col gap-4">
            {(call.agent ?? []).map((item) => (
              <div key={item.key} className="min-w-0">
                {drawn.item(item)}
              </div>
            ))}
            {steps === 0 && state === 'running' && (
              <p className="text-caption text-muted-foreground">
                Its steps show here as it works.
              </p>
            )}
          </div>
          {call.result !== null && call.result.output.trim() !== '' && (
            <div className="flex min-w-0 flex-col gap-1 border-t border-border pt-4">
              <span className="text-caption text-muted-foreground">
                What it reported
              </span>
              <Markdown className="wrap-anywhere">
                {call.result.output}
              </Markdown>
            </div>
          )}
          <div className="flex justify-end">
            <DialogClose render={<Button variant="secondary" />}>
              Close
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </li>
  );
}
