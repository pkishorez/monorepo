import type { ReactNode } from 'react';
import { BotIcon, PlusIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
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
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailBack,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import {
  Dialog,
  DialogContent,
} from '@kestack/web-platform/ui/components/dialog';
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import type { AgentSeen } from '../../../../../../../../replica/index.ts';
import { awayLine, reachOf } from '../../../../../../../shared/index.ts';
import type { ComputerPageShape } from '../shape.ts';
import { agentAt, agentLine, agentsSeen } from '../shared/index.ts';
import { AgentPage } from './agent-page.tsx';

export function Body({
  chooseHome,
  ...self
}: ViewPropsOf<typeof ComputerPageShape> & {
  readonly chooseHome: ReactNode;
}) {
  const { root, state, model, props, send } = self;
  const { computer, connections, agent } = props;
  const { computerId, name } = computer;
  const seen = agentsSeen(self);
  const away = awayLine(connections, computer);
  const isHere = reachOf(props) !== null;
  const goTo = (agentId: string | null) => () =>
    send({
      _tag: 'Went',
      to: { _tag: 'Computer', computerId, agent: agentId },
    });
  return (
    <div {...root} className="contents">
      <Trail>
        <TrailScreen name={name}>
          <Page
            header={
              <Header>
                <TrailBack label="Back to Computers" />
                <HeaderTitle subtitle={away}>{name}</HeaderTitle>
              </Header>
            }
          >
            <ListSection title="Agents" className="mt-4">
              <List card aria-label={`Agents on ${name}`} navigable>
                {seen === null && !isHere && (
                  <li className="p-(--gutter) text-label text-pretty text-muted-foreground">
                    Its agents show here once {name} is back.
                  </li>
                )}
                {seen === null && isHere && <LoadingAgents />}
                {seen?.agents.map((one) => (
                  <AgentRow
                    key={one.agentId}
                    agent={one}
                    isHere={isHere}
                    isMarked={one.isFirst && seen.agents.length > 1}
                    onOpen={goTo(one.agentId)}
                  />
                ))}
                {isHere && (
                  <ListItem divider="glyph">
                    <button
                      type="button"
                      {...ROW_DATA}
                      className={rowClass({ lines: 2 })}
                      onClick={() => send({ _tag: 'HomeAsked', agentId: null })}
                    >
                      <ListGlyph>
                        <PlusIcon aria-hidden />
                      </ListGlyph>
                      <ListText>
                        <ListTitle>Add an agent</ListTitle>
                      </ListText>
                    </button>
                  </ListItem>
                )}
              </List>
              <p className="pt-3 text-caption text-pretty text-muted-foreground">
                {isHere || seen === null
                  ? `The Assistant on ${name} works with these. Their sign-ins stay there.`
                  : 'This is what it said last. Change it when it is back.'}
              </p>
            </ListSection>
          </Page>
        </TrailScreen>
        <TrailNext onOpenChange={goTo(null)}>
          {agent !== null && seen !== null && (
            <AgentPage
              agent={agentAt(self, agent)}
              computer={name}
              seen={seen}
              hasOthers={seen.agents.length > 1}
              away={away}
              onChange={(change) =>
                send({ _tag: 'AgentChanged', agentId: agent, change })
              }
              onHome={() => send({ _tag: 'HomeAsked', agentId: agent })}
              onCheck={() => send({ _tag: 'CheckAsked', agentId: agent })}
              onRemove={() => send({ _tag: 'RemoveAsked', agentId: agent })}
            />
          )}
        </TrailNext>
      </Trail>
      <Dialog
        phone="top"
        open={state._tag === 'ChoosingHome'}
        onOpenChange={(isOpen) => {
          if (!isOpen) send({ _tag: 'HomeDismissed' });
        }}
      >
        <DialogContent>{chooseHome}</DialogContent>
      </Dialog>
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
  isHere,
  isMarked,
  onOpen,
}: {
  readonly agent: AgentSeen;
  readonly isHere: boolean;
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
          <ListCaption>{agentLine(agent, isHere)}</ListCaption>
        </ListText>
        {isMarked && (
          <span className="shrink-0 text-caption text-muted-foreground">
            Used first
          </span>
        )}
        <ListChevron />
      </button>
    </ListItem>
  );
}

function LoadingAgents() {
  return [0, 1].map((key) => (
    <ListItem key={key} divider="glyph">
      <div aria-hidden className={rowClass({ lines: 2, press: false })}>
        <Skeleton className="size-9 rounded-control" />
        <span className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-40" />
        </span>
      </div>
    </ListItem>
  ));
}
