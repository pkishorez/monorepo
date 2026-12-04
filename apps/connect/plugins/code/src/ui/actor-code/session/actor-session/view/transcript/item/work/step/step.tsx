import type { ReactNode } from 'react';
import {
  BotIcon,
  CheckIcon,
  FilePenIcon,
  FileTextIcon,
  GlobeIcon,
  ListTodoIcon,
  type LucideIcon,
  MessageCircleQuestionMarkIcon,
  PlugIcon,
  SearchIcon,
  SquareIcon,
  SquareTerminalIcon,
  WrenchIcon,
  XIcon,
} from 'lucide-react';
import type { ToolKind } from '@kestack/ai-toolkit/projection';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  type Call,
  type CallState,
  lineOf,
  stateOf,
} from '../../../../../logic/shared/index.ts';
import { useDrawn } from '../../../drawn.ts';
import { Detail, useLines } from './kinds.tsx';

export const ICONS: Readonly<Record<ToolKind, LucideIcon>> = {
  read: FileTextIcon,
  edit: FilePenIcon,
  command: SquareTerminalIcon,
  search: SearchIcon,
  web: GlobeIcon,
  agent: BotIcon,
  todo: ListTodoIcon,
  question: MessageCircleQuestionMarkIcon,
  mcp: PlugIcon,
  other: WrenchIcon,
};

export function StateMark({ state }: { readonly state: CallState }) {
  switch (state) {
    case 'running':
      return <Spinner label="Running" />;
    case 'done':
      return (
        <CheckIcon aria-label="Done" className="text-muted-foreground/60" />
      );
    case 'failed':
      return <XIcon aria-label="Failed" className="text-failed-foreground" />;
    case 'stopped':
      return (
        <span className="flex shrink-0 items-center gap-1 text-caption text-muted-foreground">
          <SquareIcon aria-hidden className="size-2.5! fill-current" />
          Stopped
        </span>
      );
  }
}

export function Lines({
  added,
  removed,
}: {
  readonly added: number;
  readonly removed: number;
}) {
  if (added === 0 && removed === 0) return null;
  return (
    <span className="shrink-0 font-mono text-caption tabular-nums">
      {added > 0 && <span className="text-status-ready">+{added}</span>}
      {added > 0 && removed > 0 && ' '}
      {removed > 0 && <span className="text-status-failed">−{removed}</span>}
    </span>
  );
}

export function StepLine({
  icon,
  title,
  hint,
  end,
  onOpen,
  children,
}: {
  readonly icon: ReactNode;
  readonly title: ReactNode;
  readonly hint: string;
  readonly end?: ReactNode;
  readonly onOpen?: () => void;
  readonly children: ReactNode;
}) {
  return (
    <li className="flex min-w-0 flex-col">
      <Collapsible
        onOpenChange={(open: boolean) => {
          if (open) onOpen?.();
        }}
      >
        <CollapsibleTrigger
          aria-label={hint}
          className="min-h-8 w-full gap-2 py-1 text-body"
        >
          <span className="flex size-4 shrink-0 items-center justify-center text-muted-foreground">
            {icon}
          </span>
          <span
            title={hint}
            className="min-w-0 flex-1 truncate text-foreground"
          >
            {title}
          </span>
          {end}
        </CollapsibleTrigger>
        <CollapsiblePanel className="flex min-w-0 flex-col gap-2 ps-6 pt-1 pb-3">
          {children}
        </CollapsiblePanel>
      </Collapsible>
    </li>
  );
}

export function CallStep({ call }: { readonly call: Call }) {
  const { running, folder, send } = useDrawn();
  const state = stateOf(call, running);
  const { verb, target, mono } = lineOf(call, state, folder);
  const Icon = ICONS[call.tool.kind];
  const lines = useLines(call);
  const reason =
    state === 'failed' ? (call.result?.output.split('\n')[0] ?? '') : '';
  return (
    <StepLine
      icon={<Icon aria-hidden />}
      hint={`${verb} ${target}`}
      onOpen={() => {
        if (call.result?.truncated === true && call.from !== null)
          send({ _tag: 'WholeAsked', id: call.from });
        if (call.tool.truncated === true)
          send({ _tag: 'WholeAsked', id: call.at });
      }}
      title={
        <>
          <span className="text-muted-foreground">{verb} </span>
          <span className={mono ? 'font-mono text-[13px]' : undefined}>
            {target}
          </span>
          {reason !== '' && (
            <span className="text-caption text-failed-foreground">
              {' '}
              · {reason}
            </span>
          )}
        </>
      }
      end={
        <>
          {lines !== null && <Lines {...lines} />}
          <StateMark state={state} />
        </>
      }
    >
      <Detail call={call} />
    </StepLine>
  );
}
