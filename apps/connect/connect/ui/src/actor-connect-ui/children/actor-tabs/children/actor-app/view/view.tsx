import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { BuildReport } from '@kestack/web-platform/ui/blocks/build-report';
import { Header } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { Trail, TrailScreen } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Loader } from '@kestack/web-platform/ui/components/loader';
import { cn } from '@kestack/web-platform/ui/foundations';
import { AppIcon } from '../../../view/shared/index.ts';
import type { AppShape } from '../shape.ts';
import {
  failure,
  failureTitle,
  frameElement,
  isFrameShown,
  localReport,
} from '../shared/index.ts';

export function Body(self: ViewPropsOf<typeof AppShape>) {
  const { root, props, send } = self;
  const { app } = props;
  const failed = failure(self);
  const report = localReport(self);
  const hasFrame = failed === null && report === null;
  return (
    <div {...root} className="relative flex h-full flex-col">
      <Loader
        isLoading={hasFrame && !isFrameShown(self)}
        label={`Opening ${app.name}`}
        className={cn(
          'min-h-0 flex-1 pb-(--keyboard-height,0px)',
          !hasFrame && 'hidden',
        )}
      >
        <div id={frameElement(app.id)} className="relative size-full" />
      </Loader>
      {report !== null && (report.isBuilt || report.away === null) && (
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
                On {report.computer}, from {report.folder}
              </p>
              <BuildReport
                building={report.building}
                problem={report.problem}
                crash={report.crash}
                history={report.history}
                isBuilt={report.isBuilt}
                away={report.away}
                onReload={() => send({ _tag: 'UpdateAsked' })}
                onStop={() => send({ _tag: 'StopBuildAsked' })}
              />
              {report.isBuilt && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="self-start"
                  onClick={() => send({ _tag: 'TryAsked' })}
                >
                  Open it again
                </Button>
              )}
            </Page>
          </TrailScreen>
        </Trail>
      )}
      {report !== null && !report.isBuilt && report.away !== null && (
        <div className="grid min-h-0 flex-1 place-items-center">
          <PageMessage icon={<AppIcon icon={app.icon} />} title={report.away}>
            {app.name} is a Local App, and its screens come from there.
          </PageMessage>
        </div>
      )}
      {failed !== null && report === null && (
        <div className="grid min-h-0 flex-1 place-items-center">
          <PageMessage
            icon={<AppIcon icon={app.icon} />}
            title={failureTitle(failed, app.name)}
            action={
              <Button onClick={() => send({ _tag: 'TryAsked' })}>
                Try again
              </Button>
            }
          >
            {failed.why}
          </PageMessage>
        </div>
      )}
    </div>
  );
}
