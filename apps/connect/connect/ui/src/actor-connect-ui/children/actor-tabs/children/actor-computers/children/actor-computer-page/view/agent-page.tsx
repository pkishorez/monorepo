import { useState } from 'react';
import type { ReactNode } from 'react';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import {
  List,
  ListCaption,
  ListChevron,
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
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import type {
  AgentChange,
  AgentSeen,
  AgentsSeen,
} from '../../../../../../../../replica/index.ts';
import { Choice, Rename } from '../../../../../view/shared/index.ts';
import { Command } from '../../../view/shared/index.ts';
import {
  NOT_SAID,
  effortsOf,
  installCommand,
  modelsToChoose,
  shortPath,
  signInCommand,
  toModel,
} from '../shared/index.ts';

const EFFORTS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  xhigh: 'Very high',
  max: 'Highest',
} as const satisfies Record<NonNullable<AgentSeen['effort']>, string>;

const AUTOMATIC = 'Automatic';

type Asked = 'Name' | 'Model' | 'Thinking' | null;

interface Shown {
  readonly computer: string;
  readonly seen: AgentsSeen;
  readonly hasOthers: boolean;
  readonly away: string | null;
  readonly onChange: (change: AgentChange) => void;
  readonly onHome: () => void;
  readonly onCheck: () => void;
  readonly onRemove: () => void;
}

export function AgentPage({
  agent,
  ...shown
}: Shown & {
  readonly agent: AgentSeen | null;
}) {
  const { computer, away } = shown;
  const name = agent?.name ?? 'Agent';
  return (
    <Trail>
      <TrailScreen name={name}>
        <Page
          header={
            <Header>
              <TrailBack label={`Back to ${computer}`} />
              <HeaderTitle subtitle={away}>{name}</HeaderTitle>
            </Header>
          }
        >
          {agent === null ? (
            <p className="pt-3 text-body text-pretty text-muted-foreground">
              This agent isn’t on {computer} any more.
            </p>
          ) : (
            <Agent agent={agent} {...shown} />
          )}
        </Page>
      </TrailScreen>
    </Trail>
  );
}

function Agent({
  agent,
  computer,
  seen,
  hasOthers,
  away,
  onChange,
  onHome,
  onCheck,
  onRemove,
}: Shown & { readonly agent: AgentSeen }) {
  const [asked, setAsked] = useState<Asked>(null);
  const { name, home, model, effort, isFirst } = agent;
  const isAway = away !== null;
  const models = modelsToChoose(agent);
  const efforts = effortsOf(agent);
  const close = () => setAsked(null);
  return (
    <>
      <Account
        agent={agent}
        computer={computer}
        seen={seen}
        isAway={isAway}
        onCheck={onCheck}
      />
      <ListSection title="How it works">
        <List card aria-label="How it works">
          <ValueRow
            name="Name"
            value={name}
            isOff={isAway}
            onPress={() => setAsked('Name')}
          />
          <ValueRow
            name="Home folder"
            value={shortPath(home, seen.userHome)}
            isOff={isAway}
            onPress={onHome}
          />
          {models.length > 0 && (
            <ValueRow
              name="Model"
              value={
                model === null
                  ? AUTOMATIC
                  : (models.find(({ id }) => id === model)?.name ?? model)
              }
              isOff={isAway}
              onPress={() => setAsked('Model')}
            />
          )}
          {efforts.length > 0 && (
            <ValueRow
              name="Thinking"
              value={effort === null ? AUTOMATIC : EFFORTS[effort]}
              isOff={isAway}
              onPress={() => setAsked('Thinking')}
            />
          )}
          {hasOthers && (
            <ListItem>
              <SwitchRow
                className="px-(--gutter)"
                title="Use this one first"
                caption={
                  isFirst
                    ? 'Choose another agent to change this'
                    : 'For new chats'
                }
                checked={isFirst}
                disabled={isFirst || isAway}
                onCheckedChange={() => onChange({ isFirst: true })}
              />
            </ListItem>
          )}
        </List>
      </ListSection>
      <div className="pt-7">
        <Button variant="secondary" disabled={isAway} onClick={onRemove}>
          Remove from Connect
        </Button>
        <p className="pt-2 text-caption text-pretty text-muted-foreground">
          Its folder and its sign-in stay on {computer}.
        </p>
      </div>
      <Rename
        isOpen={asked === 'Name'}
        title="Rename this agent"
        name={name}
        onClose={close}
        onRename={(typed) => onChange({ name: typed })}
      />
      <Choice
        isOpen={asked === 'Model'}
        title="Model"
        line="Automatic follows what the agent itself recommends."
        chosen={model}
        options={[
          { value: null, name: AUTOMATIC },
          ...models.map(({ id, name }) => ({ value: id, name })),
        ]}
        onClose={close}
        onChoose={(value) => onChange(toModel(agent, value))}
      />
      <Choice
        isOpen={asked === 'Thinking'}
        title="Thinking"
        line="More thinking is slower and uses more of your plan."
        chosen={effort}
        options={[
          { value: null, name: AUTOMATIC },
          ...efforts.map((value) => ({ value, name: EFFORTS[value] })),
        ]}
        onClose={close}
        onChoose={(value) => onChange({ effort: value })}
      />
    </>
  );
}

function ValueRow({
  name,
  value,
  isOff,
  onPress,
}: {
  readonly name: string;
  readonly value: string;
  readonly isOff: boolean;
  readonly onPress: () => void;
}) {
  return (
    <ListItem>
      <button
        type="button"
        {...ROW_DATA}
        aria-label={`${name}, ${value}`}
        disabled={isOff}
        className={rowClass()}
        onClick={onPress}
      >
        <span className="shrink-0 text-control font-medium">{name}</span>
        <span className="min-w-0 flex-1 truncate text-right text-label text-muted-foreground">
          {value}
        </span>
        {!isOff && <ListChevron />}
      </button>
    </ListItem>
  );
}

function Account({
  agent,
  computer,
  seen,
  isAway,
  onCheck,
}: {
  readonly agent: AgentSeen;
  readonly computer: string;
  readonly seen: AgentsSeen;
  readonly isAway: boolean;
  readonly onCheck: () => void;
}) {
  const { kind, status, isChecking } = agent;
  const check = (
    <Button
      variant={status?._tag === 'Ready' ? 'quiet' : 'primary'}
      size="sm"
      className="self-start"
      disabled={isChecking || isAway}
      onClick={onCheck}
    >
      {isChecking && !isAway ? 'Checking…' : 'Check again'}
    </Button>
  );
  switch (status?._tag) {
    case undefined:
      return (
        <p role="status" className="pt-3 text-body text-muted-foreground">
          {isAway ? NOT_SAID : 'Checking…'}
        </p>
      );
    case 'Ready':
      return (
        <ListSection title="Account" className="mt-4">
          <List card aria-label="Account">
            <ListItem>
              <div className={rowClass({ lines: 2, press: false })}>
                <ListText>
                  <ListTitle>{status.account ?? 'Signed in'}</ListTitle>
                  <ListCaption>
                    {status.plan === null ? kind : `${kind} · ${status.plan}`}
                  </ListCaption>
                </ListText>
                {check}
              </div>
            </ListItem>
          </List>
        </ListSection>
      );
    case 'NotInstalled':
      return (
        <Todo title={`Install ${kind} on ${computer}`} end={check}>
          <p>Run this in a terminal there, then sign in:</p>
          <Command>{installCommand(kind)}</Command>
          <Command>{signInCommand(agent, seen)}</Command>
        </Todo>
      );
    case 'SignedOut':
      return (
        <Todo title={`Sign in on ${computer}`} end={check}>
          <p>Run this in a terminal there, and follow it:</p>
          <Command>{signInCommand(agent, seen)}</Command>
        </Todo>
      );
    case 'Failed':
      return (
        <Todo title={`${kind} doesn’t answer`} end={check}>
          <p className="wrap-anywhere">{status.why}</p>
        </Todo>
      );
  }
}

function Todo({
  title,
  end,
  children,
}: {
  readonly title: string;
  readonly end: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="mt-3 flex flex-col gap-3 rounded-card bg-card p-4 text-label text-pretty text-muted-foreground ring-(length:--hairline) ring-border"
    >
      <h2 className="text-control font-semibold text-foreground">{title}</h2>
      {children}
      {end}
    </section>
  );
}
