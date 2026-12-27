import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header } from '@kestack/web-platform/ui/blocks/header';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { TitleDrawerLoading } from '@kestack/web-platform/ui/blocks/title-drawer';
import { Button } from '@kestack/web-platform/ui/components/button';
import { AppIcon } from '../../../view/shared/index.ts';
import type { OpenAppShape } from '../shape.ts';
import { frameElement, isFrameShown, news } from '../shared/index.ts';

export function Body(self: ViewPropsOf<typeof OpenAppShape>) {
  const { root, props, send } = self;
  const { app } = props;
  const now = news(self);
  return (
    <div {...root} className="relative flex h-full flex-col">
      {now === null && !isFrameShown(self) && (
        <div className="absolute inset-0 md:animate-shown-late">
          <Header>
            <TitleDrawerLoading title={app.name} line="Opening…" />
          </Header>
        </div>
      )}
      <div
        id={frameElement(app.id)}
        hidden={now !== null}
        className="relative min-h-0 flex-1 [&[hidden]]:hidden"
      />
      {now !== null && (
        <div className="grid min-h-0 flex-1 place-items-center">
          <PageMessage
            icon={<AppIcon icon={app.icon} />}
            title={now.title}
            action={
              now.next === 'choose where' ? (
                <Button
                  onClick={() =>
                    send({ _tag: 'Went', to: { _tag: 'App', app: app.id } })
                  }
                >
                  Choose where it runs
                </Button>
              ) : (
                <Button onClick={() => send({ _tag: 'TryAsked' })}>
                  Try again
                </Button>
              )
            }
          >
            {now.line}
          </PageMessage>
        </div>
      )}
    </div>
  );
}
