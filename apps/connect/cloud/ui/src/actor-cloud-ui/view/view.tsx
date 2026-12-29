import type { ReactNode } from 'react';
import { MonitorSmartphoneIcon } from 'lucide-react';
import { GoogleButton } from '@kestack/auth-toolkit/google-button';
import { Mark } from '@kestack/brand/react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Loader } from '@kestack/web-platform/ui/components/loader';
import type { CloudUiShape } from '../shape.ts';
import { problem } from '../shared/index.ts';
import { CoverEdges } from './shared/index.ts';

export function Body({
  root,
  model,
  state,
  send,
  loading,
  connectUi,
}: ViewPropsOf<typeof CloudUiShape> & {
  readonly loading: string | null;
  readonly connectUi: ReactNode;
}) {
  return (
    <div {...root} className="h-full bg-background text-foreground">
      <Loader
        isWholePage
        isLoading={loading !== null}
        label={loading ?? 'Opening Connect'}
        startsShown={model.startsCovered}
        around={<CoverEdges />}
      >
        <div className="flex size-full flex-col">
          {connectUi}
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
      </Loader>
    </div>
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
        <Mark id="connect" className="size-14" />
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
