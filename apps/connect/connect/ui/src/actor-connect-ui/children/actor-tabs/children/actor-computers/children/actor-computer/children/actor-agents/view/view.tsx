import type { ReactNode } from 'react';
import { PlusIcon, StarIcon } from 'lucide-react';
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
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { AgentSeen } from '../../../../../../../../../../replica/index.ts';
import {
  awayLine,
  linkTo,
  reachOf,
} from '../../../../../../../../../shared/index.ts';
import {
  about,
  agentOf,
  agentsSeen,
} from '../../../../../../../shared/index.ts';
import type { Place } from '../../../../../../../shared/index.ts';
import {
  AccountMark,
  Rename,
  RowSaving,
  SavingRow,
} from '../../../../../../../view/shared/index.ts';
import type { AgentsShape } from '../shape.ts';
import {
  agentLine,
  asksForYou,
  claudeCodeWork,
  connectedLine,
  favouritesLine,
  mainToAdd,
  providerName,
  providersThere,
} from '../shared/index.ts';
import { AccountPage } from './account-page.tsx';
import { AddAccount, AddAnother } from './add-account.tsx';
import { AskDialog } from './ask-dialog.tsx';
import { SignOut } from './sign-out.tsx';
import { useNow } from './use-now.ts';

type Self = ViewPropsOf<typeof AgentsShape>;

export function Body({
  models,
  ...self
}: Self & { readonly models: ReactNode }) {
  const { root, model, props, send } = self;
  const { computer, connections, agent, isModelsShown } = props;
  const { computerId, name } = computer;
  const seen = agentsSeen(self);
  const shown = agent === null ? null : agentOf(self, agent);
  const isHere = reachOf(props) !== null;
  const go = (to: Place) => send({ _tag: 'Went', to });
  const stopAdding = () => send({ _tag: 'AddingTurned', to: null });
  const add = (provider: string) => send({ _tag: 'AddAsked', provider });
  return (
    <div {...root} className="contents">
      <Accounts {...self} />
      {seen !== null && seen.length > 0 && (
        <ListSection title="Models">
          <List card navigable aria-label={`Models on ${name}`}>
            <ListItem divider="glyph">
              <button
                type="button"
                {...ROW_DATA}
                className={rowClass({ lines: 2 })}
                onClick={() => go({ _tag: 'Models', computerId, agent: null })}
              >
                <ListGlyph>
                  <StarIcon aria-hidden />
                </ListGlyph>
                <ListText>
                  <ListTitle>Favourite models</ListTitle>
                  <ListCaption>{favouritesLine(self, computerId)}</ListCaption>
                </ListText>
                <ListChevron />
              </button>
            </ListItem>
          </List>
        </ListSection>
      )}
      <TrailNext onOpenChange={() => go({ _tag: 'Computer', computerId })}>
        {agent === null
          ? models
          : seen !== null && (
              <AccountPage
                agent={shown}
                about={about.account(computerId, agent)}
                computer={name}
                claudeCode={claudeCodeWork(self)}
                isGivingKey={model.givingKey === agent}
                away={awayLine(connections, computer)}
                models={isModelsShown ? models : null}
                questions={
                  shown !== null && <Questions {...self} agent={shown} />
                }
                onBack={() => go({ _tag: 'Agent', computerId, agent })}
                onModels={() => go({ _tag: 'Models', computerId, agent })}
                onRename={() => send({ _tag: 'AskingTurned', to: 'Name' })}
                onSignOut={() => send({ _tag: 'AskingTurned', to: 'SignOut' })}
                onEnterCode={() => send({ _tag: 'AskingTurned', to: 'Code' })}
                onEnterKey={() => send({ _tag: 'AskingTurned', to: 'Key' })}
                onCheck={() => send({ _tag: 'CheckAsked', agentId: agent })}
                onSignIn={() => send({ _tag: 'SignInAsked', agentId: agent })}
                onStop={() => send({ _tag: 'SignInStopped', agentId: agent })}
                onInstall={() => send({ _tag: 'InstallAsked' })}
                onUpdate={() => send({ _tag: 'UpdateAsked' })}
              />
            )}
      </TrailNext>
      <AddAccount
        isOpen={isHere && model.adding === 'Main'}
        computer={name}
        choices={mainToAdd(self)}
        onClose={stopAdding}
        onAdd={add}
        onAnother={() => send({ _tag: 'AddingTurned', to: 'Another' })}
      />
      <AddAnother
        isOpen={isHere && model.adding === 'Another'}
        searched={model.searched}
        providers={providersThere(self)}
        onSearch={(text) => send({ _tag: 'Searched', text })}
        onClose={stopAdding}
        onAdd={add}
      />
      <ToastNotice
        type="success"
        title={connectedLine(self)}
        onGone={() => send({ _tag: 'NoticeGone' })}
      />
      <ToastNotice
        type="error"
        title={
          model.refused === null ? null : `That didn’t work: ${model.refused}`
        }
        onGone={() => send({ _tag: 'NoticeGone' })}
      />
    </div>
  );
}

function Accounts(self: Self) {
  const { props, send } = self;
  const { computer, connections } = props;
  const { computerId, name } = computer;
  const now = useNow();
  const seen = agentsSeen(self);
  const isHere = reachOf(props) !== null;
  const link = linkTo(connections, computer);
  const isComing = isHere || link === 'Connecting' || link === 'Starting';
  return (
    <ListSection title="Accounts">
      <List card settles navigable aria-label={`Accounts on ${name}`}>
        {seen === null && !isComing && (
          <ListItem key="away">
            <p className="p-(--gutter) text-label text-pretty text-muted-foreground">
              Its accounts show here once {name} is back.
            </p>
          </ListItem>
        )}
        {seen === null &&
          isComing &&
          [0, 1].map((key) => <LoadingAccount key={key} />)}
        {seen?.map((one) => (
          <AccountRow
            key={one.agentId}
            agent={one}
            about={about.account(computerId, one.agentId)}
            line={agentLine(one, isHere, now)}
            isAsking={isHere && asksForYou(one, now)}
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
            onClick={() => send({ _tag: 'AddingTurned', to: 'Main' })}
          >
            <ListGlyph>
              <PlusIcon aria-hidden />
            </ListGlyph>
            <ListText>
              <ListTitle>Add an account</ListTitle>
            </ListText>
          </button>
        </ListItem>
      </List>
    </ListSection>
  );
}

function Questions({
  agent,
  model: { asking },
  props: { computer },
  send,
}: Self & { readonly agent: AgentSeen }) {
  const { agentId, name } = agent;
  const provider = providerName(agent);
  const close = () => send({ _tag: 'AskingTurned', to: null });
  return (
    <>
      <Rename
        isOpen={asking === 'Name'}
        title="Rename this account"
        name={name}
        onClose={close}
        onRename={(typed) => send({ _tag: 'Renamed', agentId, name: typed })}
      />
      <AskDialog
        isOpen={asking === 'Key'}
        title="Enter the key"
        line={`An API key from ${provider}. It stays on ${computer.name}.`}
        field="API key"
        isSecret
        onClose={close}
        onDone={(key) => send({ _tag: 'KeyGiven', agentId, key })}
      />
      <AskDialog
        isOpen={asking === 'Code'}
        title="Enter the code"
        line={`${provider}’s page shows it once you signed in.`}
        field="Code"
        onClose={close}
        onDone={(code) => send({ _tag: 'CodeGiven', agentId, code })}
      />
      <SignOut
        isOpen={asking === 'SignOut'}
        agent={agent}
        computer={computer.name}
        onClose={close}
        onSignOut={() => send({ _tag: 'RemoveAsked', agentId })}
      />
    </>
  );
}

function AccountRow({
  agent,
  about,
  line,
  isAsking,
  onOpen,
}: {
  readonly agent: AgentSeen;
  readonly about: string;
  readonly line: string;
  readonly isAsking: boolean;
  readonly onOpen: () => void;
}) {
  const { provider, name } = agent;
  return (
    <ListItem divider="glyph">
      <SavingRow about={about} name={name}>
        <button
          type="button"
          {...ROW_DATA}
          className={rowClass({ lines: 2 })}
          onClick={onOpen}
        >
          <AccountMark provider={provider} name={name} size="small" />
          <ListText>
            <ListTitle>{name}</ListTitle>
            <ListCaption>{line}</ListCaption>
          </ListText>
          {isAsking && <StatusDot tone="waiting" />}
          <RowSaving about={about} />
          <ListChevron />
        </button>
      </SavingRow>
    </ListItem>
  );
}

function LoadingAccount() {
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
