import { useMemo } from 'react';
import { AgentState } from '@kestack/web-platform/ui/blocks/chat';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailBack,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { placeWith, timeKnown } from '../shared/index.ts';
import type { OpenAgent } from '../shared/index.ts';
import { Conversation, LoadingLines } from './conversation.tsx';
import type { Talk } from './conversation.tsx';

type AgentsProps = Talk & {
  readonly open: ReadonlyArray<OpenAgent>;
  readonly level: number;
};

export function Agents({ open, level, ...talk }: AgentsProps) {
  const agent = open[level];
  const { props, send } = talk.self;
  return (
    <TrailNext
      onOpenChange={() =>
        send({
          _tag: 'Went',
          to: placeWith(talk.self, props.agents.slice(0, level)),
        })
      }
    >
      {agent !== undefined && (
        <AgentScreen
          key={agent.id}
          {...talk}
          agent={agent}
          open={open}
          level={level}
        />
      )}
    </TrailNext>
  );
}

function AgentScreen({
  agent: { about, lines },
  open,
  level,
  ...talk
}: AgentsProps & { readonly agent: OpenAgent }) {
  const { props, data } = talk.self;
  const { agents } = props;
  const within = useMemo(() => agents.slice(0, level + 1), [agents, level]);
  const name = about?.name ?? 'Another agent';
  return (
    <Trail>
      <TrailScreen name={name}>
        <Page
          scroll={false}
          header={
            <Header>
              <TrailBack
                label={
                  level === 0 ? 'Back to the chat' : 'Back to the agent before'
                }
              />
              <HeaderTitle
                subtitle={
                  about === null ? null : (
                    <AgentState
                      status={about.status}
                      {...timeKnown(about, talk.isHere)}
                    />
                  )
                }
              >
                {name}
              </HeaderTitle>
            </Header>
          }
        >
          {data.messages.value._tag === 'Pending' ? (
            <LoadingLines />
          ) : about === null ? (
            <p className="mx-auto w-full max-w-3xl px-4 pt-4 text-body text-pretty text-muted-foreground md:px-8">
              This agent isn’t in this chat.
            </p>
          ) : (
            <Conversation
              {...talk}
              within={within}
              lines={lines}
              pinned={null}
              label={name}
            />
          )}
        </Page>
      </TrailScreen>
      <Agents {...talk} open={open} level={level + 1} />
    </Trail>
  );
}
