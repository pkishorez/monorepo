import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { BuildReport } from '@kestack/web-platform/ui/blocks/build-report';
import { Header } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { TitleDrawerLoading } from '@kestack/web-platform/ui/blocks/title-drawer';
import { Trail, TrailScreen } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { AppIcon } from '../../../view/shared/index.ts';
import type { OpenAppShape } from '../shape.ts';
import {
  failure,
  frameElement,
  isConnecting,
  isFrameShown,
  isUnbuilt,
  releaseSeen,
} from '../shared/index.ts';

export function Body(self: ViewPropsOf<typeof OpenAppShape>) {
  const { root, props, send } = self;
  const { app } = props;
  const why = failure(self);
  const unbuilt =
    isUnbuilt(self) && !isConnecting(self)
      ? releaseSeen(self).local
      : undefined;
  return (
    <div {...root} className="relative flex h-full flex-col">
      {why === null && unbuilt === undefined && !isFrameShown(self) && (
        <div className="absolute inset-0 md:animate-shown-late">
          <Header>
            <TitleDrawerLoading title={app.name} line="Opening…" />
          </Header>
        </div>
      )}
      <div
        id={frameElement(app.id)}
        hidden={why !== null || unbuilt !== undefined}
        className="relative min-h-0 flex-1 [&[hidden]]:hidden"
      />
      {unbuilt !== undefined && unbuilt.away === null && (
        <Trail align="center">
          <TrailScreen name={app.name}>
            <Page
              header={
                <Header>
                  <h1 className="truncate py-3 pl-3 text-screen md:py-1">
                    {app.name}
                  </h1>
                </Header>
              }
            >
              <p className="text-label text-pretty wrap-anywhere text-muted-foreground">
                On {unbuilt.computer}, from {unbuilt.folder}
              </p>
              <BuildReport
                building={unbuilt.building}
                problem={unbuilt.problem}
                crash={unbuilt.crash}
                history={unbuilt.history}
                isBuilt={false}
                onReload={() => send({ _tag: 'UpdateAsked' })}
                onStop={() => send({ _tag: 'StopBuildAsked' })}
              />
            </Page>
          </TrailScreen>
        </Trail>
      )}
      {unbuilt !== undefined && unbuilt.away !== null && (
        <div className="grid min-h-0 flex-1 place-items-center">
          <PageMessage icon={<AppIcon icon={app.icon} />} title={unbuilt.away}>
            {app.name} is a Local App, and its screens come from there.
          </PageMessage>
        </div>
      )}
      {why !== null && (
        <div className="grid min-h-0 flex-1 place-items-center">
          <PageMessage
            icon={<AppIcon icon={app.icon} />}
            title={`Couldn’t show ${app.name}`}
            action={
              <Button onClick={() => send({ _tag: 'TryAsked' })}>
                Try again
              </Button>
            }
          >
            {why}
          </PageMessage>
        </div>
      )}
    </div>
  );
}
