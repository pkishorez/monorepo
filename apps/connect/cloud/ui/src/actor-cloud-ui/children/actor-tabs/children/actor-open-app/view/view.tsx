import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { Button } from '@kestack/web-platform/ui/components/button';
import { AppIcon } from '../../../view/shared/index.ts';
import type { OpenAppShape } from '../shape.ts';
import { awayLine, frameElement, news } from '../shared/index.ts';
import { ChooseComputer } from './choose-computer.tsx';

export function Body(self: ViewPropsOf<typeof OpenAppShape>) {
  const { root, state, props, send } = self;
  const { app } = props;
  const now = news(self);
  const away = awayLine(self);
  return (
    <div {...root} className="flex h-full flex-col">
      {away !== null && (
        <p
          role="status"
          className="shrink-0 border-b-(length:--hairline) border-border px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 text-center text-label text-muted-foreground"
        >
          {away}
        </p>
      )}
      <div
        id={frameElement(app.id)}
        hidden={now !== null}
        className="min-h-0 flex-1 [&[hidden]]:hidden"
      />
      {now !== null && (
        <div className="grid min-h-0 flex-1 place-items-center">
          <PageMessage
            icon={<AppIcon icon={app.icon} />}
            title={now.title}
            progress={now.isBusy}
            action={
              now.next === 'choose where' ? (
                <Button
                  onClick={() =>
                    send({ _tag: 'Went', to: { _tag: 'App', app: app.id } })
                  }
                >
                  Choose where it runs
                </Button>
              ) : now.next === 'choose another' ? (
                <Button onClick={() => send({ _tag: 'ChoiceAsked' })}>
                  Choose another Computer
                </Button>
              ) : now.next === 'try again' && state._tag === 'Shown' ? (
                <Button
                  onClick={() =>
                    send({
                      _tag: 'ComputerPicked',
                      computerId: state.computerId,
                    })
                  }
                >
                  Try again
                </Button>
              ) : undefined
            }
          >
            {now.line}
          </PageMessage>
        </div>
      )}
      <ChooseComputer self={self} />
    </div>
  );
}
