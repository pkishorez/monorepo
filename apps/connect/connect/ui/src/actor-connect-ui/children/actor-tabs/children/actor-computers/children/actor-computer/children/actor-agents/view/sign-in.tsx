import { ArrowUpRightIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import type { AgentSeen } from '../../../../../../../../../../replica/index.ts';
import { Act, Busy, Todo, Trouble } from './todo.tsx';

type Waiting = Extract<
  NonNullable<AgentSeen['signIn']>,
  { readonly _tag: 'Waiting' }
>;

export function SignIn(props: Parameters<typeof Step>[0]) {
  return (
    <Todo title={`Sign in to ${props.provider}`}>
      <Step {...props} />
    </Todo>
  );
}

function Step({
  provider,
  computer,
  signIn,
  isOff,
  onSignIn,
  onEnterCode,
  onStop,
}: Pick<AgentSeen, 'signIn'> & {
  readonly provider: string;
  readonly computer: string;
  readonly isOff: boolean;
  readonly onSignIn: () => void;
  readonly onEnterCode: () => void;
  readonly onStop: () => void;
}) {
  switch (signIn?._tag) {
    case undefined:
      return (
        <>
          <p>
            You sign in on {provider}’s own page. The sign-in stays on{' '}
            {computer}.
          </p>
          <Act name="Sign in" isOff={isOff} onPress={onSignIn} />
        </>
      );
    case 'Starting':
      return <Busy line={`Asking ${provider} for its page…`} onStop={onStop} />;
    case 'Checking':
      return <Busy line="Checking the code…" onStop={onStop} />;
    case 'Waiting':
      return signIn.wantsCode || signIn.code === null ? (
        <BringsCode
          provider={provider}
          {...signIn}
          onEnterCode={onEnterCode}
          onStop={onStop}
        />
      ) : (
        <TakesCode
          provider={provider}
          link={signIn.link}
          code={signIn.code}
          onStop={onStop}
        />
      );
    case 'Failed':
      return (
        <>
          <Trouble>{signIn.why}</Trouble>
          <Act name="Try again" isOff={isOff} onPress={onSignIn} />
        </>
      );
  }
}

function TakesCode({
  provider,
  link,
  code,
  onStop,
}: Pick<Waiting, 'link'> & {
  readonly provider: string;
  readonly code: string;
  readonly onStop: () => void;
}) {
  return (
    <>
      <p>Paste this code on {provider}’s page.</p>
      <div className="flex items-center gap-2 rounded-card bg-muted py-1.5 pr-1.5 pl-4 text-foreground">
        <code className="flex-1 font-mono text-lede tracking-wide">{code}</code>
        <CopyButton text={code} label="Copy the code" variant="surface">
          Copy
        </CopyButton>
      </div>
      <Button
        render={<a href={link} target="_blank" rel="noreferrer" />}
        onClick={() => {
          void navigator.clipboard?.writeText(code).catch(() => undefined);
        }}
      >
        Copy code and open {provider}
        <ArrowUpRightIcon aria-hidden />
      </Button>
      <Busy line="Waiting for you to approve…" onStop={onStop} />
    </>
  );
}

function BringsCode({
  provider,
  link,
  wantsCode,
  onEnterCode,
  onStop,
}: Waiting & {
  readonly provider: string;
  readonly onEnterCode: () => void;
  readonly onStop: () => void;
}) {
  return (
    <>
      <p>
        {wantsCode
          ? `Sign in on ${provider}’s page. It gives you a code to bring back here.`
          : `Sign in on ${provider}’s page. This one goes on by itself.`}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          render={<a href={link} target="_blank" rel="noreferrer" />}
        >
          Open {provider}’s page
        </Button>
        {wantsCode && (
          <Button variant="secondary" size="sm" onClick={onEnterCode}>
            Enter the code
          </Button>
        )}
        <Button variant="quiet" size="sm" onClick={onStop}>
          Cancel
        </Button>
      </div>
    </>
  );
}
