import type { ReactNode } from 'react';
import { MonitorSmartphoneIcon } from 'lucide-react';
import { GoogleButton } from '@kestack/auth-toolkit/google-button';
import { GestureProvider } from '@kestack/use-gesture';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { CloudUiShape } from '../shape.ts';
import { problem } from '../shared/index.ts';

export function Body({
  root,
  state,
  send,
  tabs,
}: ViewPropsOf<typeof CloudUiShape> & { readonly tabs: ReactNode }) {
  return (
    <GestureProvider>
      <div
        {...root}
        className="flex h-full flex-col bg-background text-foreground"
      >
        {state._tag === 'SignedIn' && state.notSignedOut !== null && (
          <p
            role="alert"
            className="shrink-0 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 text-label text-pretty text-destructive"
          >
            You are still signed in: {state.notSignedOut}
          </p>
        )}
        {tabs !== null && <div className="min-h-0 flex-1">{tabs}</div>}
        {state._tag === 'SigningOut' && (
          <p role="status" className="m-auto text-label text-muted-foreground">
            Signing out…
          </p>
        )}
        {state._tag === 'Clearing' && (
          <p role="status" className="m-auto text-label text-muted-foreground">
            Deleting your data from this device…
          </p>
        )}
        {state._tag === 'Unchecked' && (
          <main className="m-auto">
            <PageMessage
              icon={<MonitorSmartphoneIcon aria-hidden />}
              title="Couldn’t check your sign-in"
              action={
                <Button onClick={() => send({ _tag: 'CheckAsked' })}>
                  Try again
                </Button>
              }
            >
              {state.why}
            </PageMessage>
          </main>
        )}
        {(state._tag === 'SignedOut' || state._tag === 'SigningIn') && (
          <SignIn
            problem={state._tag === 'SignedOut' ? problem(state) : null}
            isLeaving={state._tag === 'SigningIn'}
            onSignIn={() => send({ _tag: 'SignInAsked' })}
          />
        )}
      </div>
    </GestureProvider>
  );
}

function SignIn({
  problem,
  isLeaving,
  onSignIn,
}: {
  readonly problem: string | null;
  readonly isLeaving: boolean;
  readonly onSignIn: () => void;
}) {
  return (
    <main className="grid h-full place-items-center px-6 pb-16">
      <div className="flex w-full max-w-sm flex-col items-center gap-8 text-center">
        <span className="grid size-14 place-items-center rounded-card bg-foreground text-background [&_svg]:size-7">
          <MonitorSmartphoneIcon aria-hidden />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="text-screen text-balance">
            Your Computers, from anywhere
          </h1>
          <p className="text-body text-pretty text-muted-foreground">
            Run your Apps on your own Computers, and open them on any device.
          </p>
        </div>
        <GoogleButton
          theme="auto"
          label="Continue with Google"
          disabled={isLeaving}
          onClick={onSignIn}
        />
        {problem !== null && (
          <p role="alert" className="text-label text-pretty text-destructive">
            {problem}
          </p>
        )}
      </div>
    </main>
  );
}
