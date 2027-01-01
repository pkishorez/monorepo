import type { ReactNode } from 'react';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailBack,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import type {
  AgentSeen,
  AgentsSeen,
} from '../../../../../../../../../../replica/index.ts';
import { models as modelsIn } from '../../../../../../../shared/index.ts';
import { ValueRow } from '../../../../../../../view/shared/index.ts';
import { providerName } from '../shared/index.ts';
import { Standing } from './standing.tsx';
import type { Asks } from './standing.tsx';
import { Usage } from './usage.tsx';

interface Shown extends Asks {
  readonly computer: string;
  readonly claudeCode: AgentsSeen['claudeCode'];
  readonly isGivingKey: boolean;
  readonly away: string | null;
  readonly models: ReactNode;
  readonly questions: ReactNode;
  readonly onRename: () => void;
  readonly onSignOut: () => void;
  readonly onModels: () => void;
  readonly onBack: () => void;
}

export function AccountPage({
  agent,
  models,
  questions,
  onBack,
  ...shown
}: Shown & { readonly agent: AgentSeen | null }) {
  const { computer, away } = shown;
  const name = agent?.name ?? 'Account';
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
              This account isn’t on {computer} any more.
            </p>
          ) : (
            <Account agent={agent} {...shown} />
          )}
          {questions}
        </Page>
      </TrailScreen>
      <TrailNext onOpenChange={onBack}>{models}</TrailNext>
    </Trail>
  );
}

function Account({
  agent,
  away,
  onRename,
  onSignOut,
  onModels,
  ...standing
}: Omit<Shown, 'models' | 'questions' | 'onBack'> & {
  readonly agent: AgentSeen;
}) {
  const { name, status, usage } = agent;
  const isAway = away !== null;
  const ready = status?._tag === 'Ready' ? status : null;
  const count = modelsIn(agent).length;
  return (
    <>
      <Standing agent={agent} isAway={isAway} {...standing} />
      <ListSection title="Account" {...(ready && { className: 'mt-4' })}>
        <List card aria-label="Account">
          {ready !== null && (
            <ListItem>
              <div className={rowClass({ lines: 2, press: false })}>
                <ListText>
                  <ListTitle>{ready.account ?? 'Signed in'}</ListTitle>
                  <ListCaption>
                    {[providerName(agent), ready.plan]
                      .filter((part) => part !== null)
                      .join(' · ')}
                  </ListCaption>
                </ListText>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isAway}
                  onClick={onSignOut}
                >
                  Sign out
                </Button>
              </div>
            </ListItem>
          )}
          <ValueRow
            name="Name"
            value={name}
            isOff={isAway}
            onPress={onRename}
          />
        </List>
      </ListSection>
      <Usage usage={usage} />
      {count > 0 && (
        <ListSection title="Models">
          <List card aria-label="Models">
            <ValueRow
              name="See its models"
              value={`${count}`}
              isOff={false}
              onPress={onModels}
            />
          </List>
        </ListSection>
      )}
      {ready === null && (
        <div className="pt-7">
          <Button variant="secondary" disabled={isAway} onClick={onSignOut}>
            Remove this account
          </Button>
        </div>
      )}
    </>
  );
}
