import type {
  AgentSeen,
  AgentsSeen,
} from '../../../../../../../../../../replica/index.ts';
import { NOT_SAID, providerName } from '../shared/index.ts';
import { InstallClaude, UpdateClaude } from './claude-code.tsx';
import { SignIn } from './sign-in.tsx';
import { Act, Busy, Todo } from './todo.tsx';

export interface Asks {
  readonly onCheck: () => void;
  readonly onSignIn: () => void;
  readonly onEnterCode: () => void;
  readonly onEnterKey: () => void;
  readonly onStop: () => void;
  readonly onInstall: () => void;
  readonly onUpdate: () => void;
}

export function Standing({
  agent,
  computer,
  claudeCode,
  isAway,
  isGivingKey,
  ...asks
}: Asks & {
  readonly agent: AgentSeen;
  readonly computer: string;
  readonly claudeCode: AgentsSeen['claudeCode'];
  readonly isAway: boolean;
  readonly isGivingKey: boolean;
}) {
  const { status, isChecking, signIn, takesKey } = agent;
  const provider = providerName(agent);
  const checkAgain = (
    <Act
      name={isChecking && !isAway ? 'Checking…' : 'Check again'}
      isOff={isChecking || isAway}
      onPress={asks.onCheck}
    />
  );
  switch (status?._tag) {
    case undefined:
      return (
        <p role="status" className="pt-3 text-body text-muted-foreground">
          {isAway ? NOT_SAID : 'Checking…'}
        </p>
      );
    case 'Ready':
      return null;
    case 'Missing':
      return (
        <InstallClaude
          computer={computer}
          work={claudeCode}
          isOff={isAway}
          onInstall={asks.onInstall}
        />
      );
    case 'Outdated':
      return status.canUpdate ? (
        <UpdateClaude
          computer={computer}
          work={claudeCode}
          version={status.version}
          isOff={isAway}
          onUpdate={asks.onUpdate}
        />
      ) : (
        <Todo title="Claude needs an update">
          <p>
            {computer} has Claude Code {status.version}, which is too old for
            Connect. Please update it on {computer}.
          </p>
          {checkAgain}
        </Todo>
      );
    case 'SignedOut':
      return takesKey ? (
        <Todo title={`Sign in to ${provider}`}>
          {isGivingKey ? (
            <Busy line="Checking the key…" />
          ) : (
            <>
              <p>
                {provider} gives you an API key on its own site. The key stays
                on {computer}.
              </p>
              <Act
                name="Enter the key"
                isOff={isAway}
                onPress={asks.onEnterKey}
              />
            </>
          )}
        </Todo>
      ) : (
        <SignIn
          provider={provider}
          computer={computer}
          signIn={signIn}
          isOff={isAway}
          onSignIn={asks.onSignIn}
          onEnterCode={asks.onEnterCode}
          onStop={asks.onStop}
        />
      );
    case 'Failed':
      return (
        <Todo title={`${provider} doesn’t answer`}>
          <p className="wrap-anywhere">{status.why}</p>
          {checkAgain}
        </Todo>
      );
  }
}
