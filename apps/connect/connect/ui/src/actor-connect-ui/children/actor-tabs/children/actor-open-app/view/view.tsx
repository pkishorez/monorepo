import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { Button } from '@kestack/web-platform/ui/components/button';
import { AppIcon } from '../../../view/shared/index.ts';
import type { OpenAppShape } from '../shape.ts';
import { frameElement, news } from '../shared/index.ts';

export function Body(self: ViewPropsOf<typeof OpenAppShape>) {
  const { root, props, send } = self;
  const { app } = props;
  const now = news(self);
  return (
    <div {...root} className="flex h-full flex-col">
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
              ) : now.next === 'try again' ? (
                <Button onClick={() => send({ _tag: 'TryAsked' })}>
                  Try again
                </Button>
              ) : undefined
            }
          >
            {now.line}
          </PageMessage>
        </div>
      )}
    </div>
  );
}
