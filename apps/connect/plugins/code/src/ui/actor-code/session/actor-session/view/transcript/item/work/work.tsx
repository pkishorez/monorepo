import { useMemo } from 'react';
import { BrainIcon } from 'lucide-react';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  failedOf,
  imagesOf,
  kindsOf,
  nowOf,
  type Step,
  tallyOf,
} from '../../../../logic/shared/index.ts';
import { useDrawn } from '../../drawn.ts';
import { Images } from '../images.tsx';
import { AgentStep } from './agent.tsx';
import { CallStep, ICONS, StepLine } from './step/step.tsx';

function Thought({
  step,
}: {
  readonly step: Extract<Step, { readonly kind: 'thought' }>;
}) {
  const said = step.streaming ? 'Thinking' : 'Thought';
  return (
    <StepLine
      icon={<BrainIcon aria-hidden />}
      hint={said}
      title={<span className="text-muted-foreground">{said}</span>}
      end={step.streaming ? <Spinner label="Thinking" /> : undefined}
    >
      <p className="max-w-[68ch] text-body text-pretty whitespace-pre-wrap text-muted-foreground">
        {step.text}
      </p>
    </StepLine>
  );
}

function Asked({
  step,
}: {
  readonly step: Extract<Step, { readonly kind: 'asked' }>;
}) {
  const { question } = step;
  const Icon = ICONS.question;
  return (
    <li className="flex min-h-8 min-w-0 items-center gap-2 py-1 text-body">
      <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 truncate">
        <span className="text-muted-foreground">
          {question.kind === 'approval' ? 'Asked you to allow ' : 'Asked you '}
        </span>
        {question.title}
      </span>
    </li>
  );
}

function Steps({ steps }: { readonly steps: ReadonlyArray<Step> }) {
  return (
    <ol className="flex min-w-0 flex-col">
      {steps.map((step) => {
        switch (step.kind) {
          case 'thought':
            return <Thought key={step.key} step={step} />;
          case 'asked':
            return <Asked key={step.key} step={step} />;
          case 'call':
            return step.call.tool.kind === 'agent' ? (
              <AgentStep key={step.key} call={step.call} />
            ) : (
              <CallStep key={step.key} call={step.call} />
            );
        }
      })}
    </ol>
  );
}

function Kinds({ steps }: { readonly steps: ReadonlyArray<Step> }) {
  const kinds = kindsOf(steps).slice(0, 3);
  if (kinds.length === 0) return <BrainIcon aria-hidden />;
  return (
    <span aria-hidden className="flex shrink-0 -space-x-1">
      {kinds.map((kind) => {
        const Icon = ICONS[kind];
        return (
          <span
            key={kind}
            className="grid size-5 place-items-center rounded-full bg-background ring-1 ring-border"
          >
            <Icon className="size-3!" />
          </span>
        );
      })}
    </span>
  );
}

export function Work({
  steps,
  live,
}: {
  readonly steps: ReadonlyArray<Step>;
  readonly live: boolean;
}) {
  const { folder } = useDrawn();
  const images = useMemo(() => imagesOf(steps), [steps]);
  const failed = failedOf(steps);
  const said = live ? `${nowOf(steps, folder)}…` : tallyOf(steps);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Collapsible>
        <CollapsibleTrigger className="min-h-8 text-body">
          {live ? <Spinner label="Working" /> : <Kinds steps={steps} />}
          <span role={live ? 'status' : undefined} className="min-w-0 truncate">
            {said}
          </span>
          {failed > 0 && (
            <span className="shrink-0 text-failed-foreground">
              · {failed} failed
            </span>
          )}
        </CollapsibleTrigger>
        <CollapsiblePanel className="mt-1 ms-2 border-s border-border ps-4">
          <Steps steps={steps} />
        </CollapsiblePanel>
      </Collapsible>
      {images.length > 0 && <Images images={images} />}
    </div>
  );
}
