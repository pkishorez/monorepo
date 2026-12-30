import { useState } from 'react';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import {
  List,
  ListChevron,
  ListItem,
  ListSection,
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
} from '../../../../../../../../../../replica/index.ts';
import { Choice, Rename } from '../../../../../../../view/shared/index.ts';
import {
  effortsOf,
  hasOwnFolder,
  modelsByAge,
  modelsToChoose,
  shortPath,
  toModel,
} from '../shared/index.ts';
import { Account } from './account.tsx';
import type { SignInAsks } from './account.tsx';
import { ModelChoice } from './model-choice.tsx';
import { Usage } from './usage.tsx';

const EFFORTS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  xhigh: 'Very high',
  max: 'Highest',
} as const satisfies Record<NonNullable<AgentSeen['effort']>, string>;

const AUTOMATIC = 'Automatic';

type Asked = 'Name' | 'Model' | 'Thinking' | null;

interface Shown extends SignInAsks {
  readonly computer: string;
  readonly seen: AgentsSeen;
  readonly hasOthers: boolean;
  readonly away: string | null;
  readonly onChange: (change: AgentChange) => void;
  readonly onHome: () => void;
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
  onRemove,
  ...asks
}: Shown & { readonly agent: AgentSeen }) {
  const [asked, setAsked] = useState<Asked>(null);
  const { name, home, model, effort, isFirst } = agent;
  const isAway = away !== null;
  const models = modelsToChoose(agent);
  const efforts = effortsOf(agent);
  const close = () => setAsked(null);
  return (
    <>
      <Account agent={agent} computer={computer} isAway={isAway} {...asks} />
      <Usage usage={agent.usage} />
      {(models.length > 0 || efforts.length > 0) && (
        <ListSection title="New chats">
          <List card aria-label="New chats">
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
          </List>
        </ListSection>
      )}
      <ListSection title="This agent">
        <List card aria-label="This agent">
          <ValueRow
            name="Name"
            value={name}
            isOff={isAway}
            onPress={() => setAsked('Name')}
          />
          {hasOwnFolder(agent) && (
            <ValueRow
              name="Home folder"
              value={shortPath(home, seen.userHome)}
              isOff={isAway}
              onPress={onHome}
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
      <ModelChoice
        isOpen={asked === 'Model'}
        chosen={model}
        {...modelsByAge(agent)}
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
