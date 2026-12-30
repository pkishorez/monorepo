import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { AgentSeen } from '../../../../../../../../../../replica/index.ts';

type Asked = NonNullable<AgentSeen['signIn']>;

export function SignIn({
  kind,
  computer,
  signIn,
  isAway,
  onSignIn,
  onCode,
  onStop,
}: Pick<AgentSeen, 'kind' | 'signIn'> & {
  readonly computer: string;
  readonly isAway: boolean;
  readonly onSignIn: () => void;
  readonly onCode: (code: string) => void;
  readonly onStop: () => void;
}) {
  switch (signIn?._tag) {
    case undefined:
      return (
        <>
          <p>
            You sign in on {kind}’s own page. The sign-in stays on {computer}.
          </p>
          <Button
            size="sm"
            className="self-start"
            disabled={isAway}
            onClick={onSignIn}
          >
            Sign in
          </Button>
        </>
      );
    case 'Starting':
      return <Busy line={`Asking ${kind} for its page…`} onStop={onStop} />;
    case 'Checking':
      return <Busy line="Checking the code…" onStop={onStop} />;
    case 'Waiting':
      return (
        <Waiting kind={kind} {...signIn} onCode={onCode} onStop={onStop} />
      );
    case 'Failed':
      return (
        <>
          <p role="alert" className="wrap-anywhere text-destructive">
            {signIn.why}
          </p>
          <Button
            size="sm"
            className="self-start"
            disabled={isAway}
            onClick={onSignIn}
          >
            Try again
          </Button>
        </>
      );
  }
}

function Busy({
  line,
  onStop,
}: {
  readonly line: string;
  readonly onStop: () => void;
}) {
  return (
    <div className="flex min-h-11 items-center gap-2">
      <Spinner />
      <p role="status" className="flex-1">
        {line}
      </p>
      <Button variant="quiet" size="sm" flush="end" onClick={onStop}>
        Cancel
      </Button>
    </div>
  );
}

function Waiting({
  kind,
  link,
  code,
  wantsCode,
  onCode,
  onStop,
}: Pick<AgentSeen, 'kind'> &
  Omit<Extract<Asked, { readonly _tag: 'Waiting' }>, '_tag'> & {
    readonly onCode: (code: string) => void;
    readonly onStop: () => void;
  }) {
  const [isTyping, setTyping] = useState(false);
  return (
    <>
      <p>
        {wantsCode
          ? 'Sign in on its page. It gives you a code to bring back here.'
          : 'Sign in on its page, and type this code there. This page goes on by itself.'}
      </p>
      {code !== null && (
        <div className="flex items-center gap-2 rounded-card bg-muted py-1.5 pr-1.5 pl-4 text-foreground">
          <code className="flex-1 font-mono text-lede tracking-wide">
            {code}
          </code>
          <CopyButton text={code} label="Copy the code" variant="surface">
            Copy
          </CopyButton>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          render={<a href={link} target="_blank" rel="noreferrer" />}
        >
          Open {kind}’s page
        </Button>
        {wantsCode && (
          <Button variant="secondary" size="sm" onClick={() => setTyping(true)}>
            Enter the code
          </Button>
        )}
        <Button variant="quiet" size="sm" onClick={onStop}>
          Cancel
        </Button>
      </div>
      <Dialog phone="top" open={isTyping} onOpenChange={setTyping}>
        <DialogContent>
          <CodeForm
            kind={kind}
            onDone={(typed) => {
              setTyping(false);
              onCode(typed);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function CodeForm({
  kind,
  onDone,
}: Pick<AgentSeen, 'kind'> & { readonly onDone: (code: string) => void }) {
  const [typed, setTyped] = useState('');
  const code = typed.trim();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (code !== '') onDone(code);
      }}
    >
      <DialogTitle>Enter the code</DialogTitle>
      <DialogDescription>
        {kind}’s page shows it once you signed in.
      </DialogDescription>
      <Field>
        <FieldLabel>Code</FieldLabel>
        <Input
          value={typed}
          autoComplete="one-time-code"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(event) => setTyped(event.currentTarget.value)}
        />
      </Field>
      <DialogActions>
        <Button type="submit" disabled={code === ''}>
          Sign in
        </Button>
      </DialogActions>
    </form>
  );
}
