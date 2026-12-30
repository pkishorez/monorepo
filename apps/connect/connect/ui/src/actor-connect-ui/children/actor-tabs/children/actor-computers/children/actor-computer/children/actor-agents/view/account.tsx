import type { ReactNode } from 'react';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { AgentSeen } from '../../../../../../../../../../replica/index.ts';
import { Command } from '../../../../../view/shared/index.ts';
import { NOT_SAID, installCommand } from '../shared/index.ts';
import { SignIn } from './sign-in.tsx';

export interface SignInAsks {
  readonly onCheck: () => void;
  readonly onSignIn: () => void;
  readonly onCode: (code: string) => void;
  readonly onStop: () => void;
}

export function Account({
  agent,
  computer,
  isAway,
  onCheck,
  onSignIn,
  onCode,
  onStop,
}: SignInAsks & {
  readonly agent: AgentSeen;
  readonly computer: string;
  readonly isAway: boolean;
}) {
  const { kind, status, isChecking, signIn } = agent;
  const check = (
    <Button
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
              </div>
            </ListItem>
          </List>
        </ListSection>
      );
    case 'NotInstalled':
      return (
        <Todo title={`Install ${kind} on ${computer}`}>
          <p>Run this in a terminal there, then sign in from here:</p>
          <Command>{installCommand(kind)}</Command>
          {check}
        </Todo>
      );
    case 'SignedOut':
      return (
        <Todo title={`Sign in to ${kind}`}>
          <SignIn
            kind={kind}
            computer={computer}
            signIn={signIn}
            isAway={isAway}
            onSignIn={onSignIn}
            onCode={onCode}
            onStop={onStop}
          />
        </Todo>
      );
    case 'Failed':
      return (
        <Todo title={`${kind} doesn’t answer`}>
          <p className="wrap-anywhere">{status.why}</p>
          {check}
        </Todo>
      );
  }
}

function Todo({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="mt-3 flex flex-col gap-3 rounded-card bg-card p-4 text-label text-pretty text-muted-foreground ring-(length:--hairline) ring-border"
    >
      <h2 className="text-control font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}
