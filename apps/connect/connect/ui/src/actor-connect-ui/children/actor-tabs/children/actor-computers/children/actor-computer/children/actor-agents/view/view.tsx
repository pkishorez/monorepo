import { useState } from 'react';
import type { ReactNode } from 'react';
import { BotIcon, PlusIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCaption,
  ListChevron,
  ListGlyph,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { TrailNext } from '@kestack/web-platform/ui/blocks/trail';
import {
  Dialog,
  DialogContent,
} from '@kestack/web-platform/ui/components/dialog';
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { AgentSeen } from '../../../../../../../../../../replica/index.ts';
import {
  awayLine,
  linkTo,
  reachOf,
} from '../../../../../../../../../shared/index.ts';
import type { AgentsShape } from '../shape.ts';
import {
  agentAt,
  agentLine,
  agentsSeen,
  asksForYou,
  kindsToAdd,
} from '../shared/index.ts';
import { AddAgent } from './add-agent.tsx';
import { AgentPage } from './agent-page.tsx';
import { useNow } from './use-now.ts';

export function Body({
  chooseHome,
  ...self
}: ViewPropsOf<typeof AgentsShape> & {
  readonly chooseHome: ReactNode;
}) {
  const { root, state, model, props, send } = self;
  const { computer, connections, agent } = props;
  const { computerId, name } = computer;
  const [isAdding, setAdding] = useState(false);
  const now = useNow();
  const seen = agentsSeen(self);
  const away = awayLine(connections, computer);
  const isHere = reachOf(props) !== null;
  const link = linkTo(connections, computer);
  const isComing = isHere || link === 'Connecting' || link === 'Starting';
  const homeDialog = (
    <Dialog
      phone="top"
      open={state._tag === 'ChoosingHome'}
      onOpenChange={(isOpen) => {
        if (!isOpen) send({ _tag: 'HomeDismissed' });
      }}
    >
      <DialogContent>{chooseHome}</DialogContent>
    </Dialog>
  );
  return (
    <div {...root} className="contents">
      <ListSection title="Agents">
        <List
          key={seen === null && isComing ? 'loading' : 'loaded'}
          card
          settles
          navigable
          aria-label={`Agents on ${name}`}
        >
          {seen === null && !isComing && (
            <ListItem key="away">
              <p className="p-(--gutter) text-label text-pretty text-muted-foreground">
                Its agents show here once {name} is back.
              </p>
            </ListItem>
          )}
          {seen === null &&
            isComing &&
            [0, 1].map((key) => <LoadingAgent key={key} />)}
          {seen?.agents.map((one) => (
            <AgentRow
              key={one.agentId}
              agent={one}
              line={agentLine(one, isHere, now)}
              isAsking={isHere && asksForYou(one, now)}
              isMarked={one.isFirst && seen.agents.length > 1}
              onOpen={() =>
                send({
                  _tag: 'Went',
                  to: { _tag: 'Agent', computerId, agent: one.agentId },
                })
              }
            />
          ))}
          <ListItem key="add" divider="glyph">
            <button
              type="button"
              {...ROW_DATA}
              className={cn(rowClass(), 'disabled:opacity-50')}
              disabled={!isHere}
              onClick={() => setAdding(true)}
            >
              <ListGlyph>
                <PlusIcon aria-hidden />
              </ListGlyph>
              <ListText>
                <ListTitle>Add an agent</ListTitle>
              </ListText>
            </button>
          </ListItem>
        </List>
      </ListSection>
      <TrailNext
        onOpenChange={() =>
          send({ _tag: 'Went', to: { _tag: 'Computer', computerId } })
        }
      >
        {agent !== null && seen !== null && (
          <AgentPage
            agent={agentAt(self, agent)}
            computer={name}
            seen={seen}
            hasOthers={seen.agents.length > 1}
            away={away}
            homeDialog={homeDialog}
            onChange={(change) =>
              send({ _tag: 'AgentChanged', agentId: agent, change })
            }
            onHome={() => send({ _tag: 'HomeAsked', agentId: agent })}
            onCheck={() => send({ _tag: 'CheckAsked', agentId: agent })}
            onSignIn={() => send({ _tag: 'SignInAsked', agentId: agent })}
            onCode={(code) => send({ _tag: 'CodeGiven', agentId: agent, code })}
            onStop={() => send({ _tag: 'SignInStopped', agentId: agent })}
            onRemove={() => send({ _tag: 'RemoveAsked', agentId: agent })}
          />
        )}
      </TrailNext>
      <AddAgent
        isOpen={isAdding}
        computer={name}
        kinds={kindsToAdd(self)}
        onOpenChange={setAdding}
        onAdd={(kind) => send({ _tag: 'AddAsked', kind })}
        onFolder={() => send({ _tag: 'HomeAsked', agentId: null })}
      />
      {agent === null && homeDialog}
      <ToastNotice
        type="error"
        title={
          model.refused === null ? null : `That didn’t work: ${model.refused}`
        }
        onGone={() => send({ _tag: 'NoticeGone', notice: 'refused' })}
      />
      <ToastNotice
        about={model.removed}
        title={
          model.removed === null ? null : `${model.removed.name} is removed.`
        }
        action={
          isHere
            ? { label: 'Undo', onAction: () => send({ _tag: 'UndoAsked' }) }
            : null
        }
        onGone={() => send({ _tag: 'NoticeGone', notice: 'removed' })}
      />
    </div>
  );
}

function AgentRow({
  agent,
  line,
  isAsking,
  isMarked,
  onOpen,
}: {
  readonly agent: AgentSeen;
  readonly line: string;
  readonly isAsking: boolean;
  readonly isMarked: boolean;
  readonly onOpen: () => void;
}) {
  return (
    <ListItem divider="glyph">
      <button
        type="button"
        {...ROW_DATA}
        className={rowClass({ lines: 2 })}
        onClick={onOpen}
      >
        <ListGlyph>
          <BotIcon aria-hidden />
        </ListGlyph>
        <ListText>
          <ListTitle>{agent.name}</ListTitle>
          <ListCaption>{line}</ListCaption>
        </ListText>
        {isMarked && (
          <span className="shrink-0 text-caption text-muted-foreground">
            Used first
          </span>
        )}
        {isAsking && <StatusDot tone="waiting" />}
        <ListChevron />
      </button>
    </ListItem>
  );
}

function LoadingAgent() {
  return (
    <ListItem divider="glyph">
      <div aria-hidden className={rowClass({ lines: 2, press: false })}>
        <Skeleton className="size-9 rounded-control" />
        <span className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-40" />
        </span>
      </div>
    </ListItem>
  );
}
