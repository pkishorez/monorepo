import { MonitorSmartphoneIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { ConnectUiShape } from '../shape.ts';
import { screen } from '../shared/index.ts';
import { Broken } from './broken.tsx';
import { FirstComputer } from './first-computer.tsx';

export function Body({
  root,
  data,
  state,
  props,
  send,
}: ViewPropsOf<typeof ConnectUiShape>) {
  const now = screen({ data, state });
  return (
    <div {...root} className="contents">
      {now._tag === 'Opening' && (
        <p
          role="status"
          className="m-auto animate-shown-late text-label text-muted-foreground"
        >
          Opening Connect…
        </p>
      )}
      {now._tag === 'Updating' && (
        <p role="status" className="m-auto text-label text-muted-foreground">
          Updating Connect…
        </p>
      )}
      {now._tag === 'FirstComputer' && (
        <FirstComputer
          {...props}
          why={now.why}
          onAsk={(ask) => send({ _tag: 'AccountAsked', ask })}
        />
      )}
      {(now._tag === 'Broken' || now._tag === 'Resetting') && (
        <Broken
          problem={now._tag === 'Broken' ? now : null}
          onReset={() => send({ _tag: 'ResetAsked' })}
          onTry={() => send({ _tag: 'TryAsked' })}
          onSignOut={() =>
            send({ _tag: 'AccountAsked', ask: { _tag: 'SignOut' } })
          }
        />
      )}
      {now._tag === 'Failed' && (
        <main className="m-auto flex flex-col items-center gap-6">
          {props.problem !== null && (
            <p
              role="alert"
              className="px-4 text-label text-pretty text-destructive"
            >
              {props.problem}
            </p>
          )}
          <PageMessage
            icon={<MonitorSmartphoneIcon aria-hidden />}
            title="Connect couldn’t open"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => send({ _tag: 'TryAsked' })}>
                  Try again
                </Button>
                {now.hasUpdate && (
                  <Button
                    variant="secondary"
                    onClick={() => send({ _tag: 'UpdateAsked' })}
                  >
                    Update Connect
                  </Button>
                )}
                <Button
                  variant="ghost"
                  onClick={() =>
                    send({ _tag: 'AccountAsked', ask: { _tag: 'SignOut' } })
                  }
                >
                  Sign out
                </Button>
              </div>
            }
          >
            {now.why}
          </PageMessage>
        </main>
      )}
    </div>
  );
}
