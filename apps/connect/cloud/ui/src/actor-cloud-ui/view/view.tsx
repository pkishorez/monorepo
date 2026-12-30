import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Loader } from '@kestack/web-platform/ui/components/loader';
import type { CloudUiShape } from '../shape.ts';
import { problem } from '../shared/index.ts';
import { GoogleSignIn, Landing } from './landing/index.ts';
import { CoverFoot } from './shared/index.ts';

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
        around={<CoverFoot />}
      >
        <div className="flex size-full flex-col">
          {connectUi}
          {(state._tag === 'Unchecked' ||
            state._tag === 'SignedOut' ||
            state._tag === 'SigningIn') && (
            <Landing
              problem={state._tag === 'SigningIn' ? null : problem(state)}
              action={
                state._tag === 'Unchecked' ? (
                  <Button onClick={() => send({ _tag: 'CheckAsked' })}>
                    Try again
                  </Button>
                ) : (
                  <GoogleSignIn
                    isLeaving={state._tag === 'SigningIn'}
                    onSignIn={() => send({ _tag: 'SignInAsked' })}
                  />
                )
              }
            />
          )}
        </div>
      </Loader>
    </div>
  );
}
