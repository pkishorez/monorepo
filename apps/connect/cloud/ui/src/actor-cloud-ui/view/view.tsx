import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Loader } from '@kestack/web-platform/ui/components/loader';
import { cn, feedback } from '@kestack/web-platform/ui/foundations';
import type { CloudUiShape } from '../shape.ts';
import { problem } from '../shared/index.ts';
import { isLanded } from './landed.ts';
import { GoogleSignIn, Landing, Opening, openFrom } from './landing/index.ts';
import type { Step } from './landing/index.ts';
import { CoverFoot } from './shared/index.ts';

const TRY = 'Try again';

const TRYING = 'Trying…';

const shareOf = (step: Step, part: number | null) => {
  switch (step) {
    case 'finding':
    case 'away':
      return null;
    case 'getting':
      return part;
    case 'opening':
    case 'ready':
      return 1;
  }
};

export function Body({
  root,
  model,
  state,
  send,
  loading,
  step,
  part,
  isLong,
  connectScreen,
}: ViewPropsOf<typeof CloudUiShape> & {
  readonly loading: string | null;
  readonly step: Step;
  readonly part: number | null;
  readonly isLong: boolean;
  readonly connectScreen: ReactNode;
}) {
  const connect = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLDivElement>(null);
  const share = shareOf(step, part);
  const isAsking = isLanded(state);
  const [landing, setLanding] = useState<'up' | 'opening' | 'gone'>('gone');
  if (isAsking && landing !== 'up') setLanding('up');
  if (!isAsking && state._tag !== 'SignedIn' && landing !== 'gone')
    setLanding('gone');

  const open = async () => {
    setLanding('opening');
    feedback('open');
    await openFrom(connect.current!, phone.current!);
    setLanding((now) => (now === 'opening' ? 'gone' : now));
  };

  return (
    <div {...root} className="h-full bg-background text-foreground">
      <Loader
        isWholePage
        isLoading={loading !== null && landing === 'gone'}
        label={loading ?? 'Opening Connect'}
        startsShown={model.startsCovered}
        around={<CoverFoot />}
      >
        <div
          ref={connect}
          inert={landing === 'up'}
          aria-hidden={landing === 'up'}
          className={cn(
            'isolate flex size-full flex-col bg-background',
            landing !== 'gone' && 'will-change-transform',
            landing === 'opening' && 'relative z-10',
          )}
        >
          {connectScreen}
        </div>
        {landing !== 'gone' && (
          <Landing
            phone={phone}
            isLeaving={landing === 'opening'}
            problem={isAsking ? problem(state) : null}
            action={
              state._tag === 'Checking' ? null : state._tag === 'Unchecked' ? (
                <Button
                  disabled={state.isTrying}
                  labels={[TRY, TRYING]}
                  onClick={() => send({ _tag: 'CheckAsked' })}
                >
                  {state.isTrying ? TRYING : TRY}
                </Button>
              ) : (
                <GoogleSignIn
                  isLeaving={state._tag !== 'SignedOut'}
                  onSignIn={() => send({ _tag: 'SignInAsked' })}
                />
              )
            }
            part={state._tag === 'SignedIn' ? share : undefined}
            opening={
              state._tag === 'SignedIn' && (
                <Opening
                  name={state.who.account.name}
                  step={step}
                  part={share}
                  isLong={isLong}
                  onReady={open}
                  onSignOut={() =>
                    send({ _tag: 'AccountAsked', ask: { _tag: 'SignOut' } })
                  }
                />
              )
            }
          />
        )}
      </Loader>
    </div>
  );
}
