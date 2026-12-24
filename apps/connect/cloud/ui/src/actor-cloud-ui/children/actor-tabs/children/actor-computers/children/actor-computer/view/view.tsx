import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { ListSection } from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { TrailBack } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import { linkTo } from '../../../../../../../shared/index.ts';
import {
  appLine,
  computerLine,
  yourApps,
} from '../../../../../shared/index.ts';
import { OutcomeNote } from '../../../view/shared/index.ts';
import type { ComputerShape } from '../shape.ts';
import { leftData } from '../shared/index.ts';
import { LeftData } from './left-data.tsx';
import { RemoveComputer } from './remove-computer.tsx';

export function Body({
  root,
  props: { connections, computer, outcome },
  data,
  send,
}: ViewPropsOf<typeof ComputerShape>) {
  const { name, status, problem, connectVersion } = computer;
  const apps = yourApps({ data });
  const link = linkTo(connections, computer);
  const isStopped = link === 'Stopped';
  const news = isStopped
    ? 'You stopped this Computer. Nothing runs on it.'
    : (problem ??
      (status._tag === 'Offline'
        ? status.why
        : link === 'Unreached'
          ? 'It may be asleep or without internet. This page keeps trying.'
          : null));
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Page
        header={
          <Header>
            <TrailBack label="Back to Computers" />
            <HeaderTitle
              subtitle={[
                computerLine({ data }, connections, computer),
                ...(connectVersion === null
                  ? []
                  : [`Connect ${connectVersion}`]),
              ].join(' · ')}
            >
              {name}
            </HeaderTitle>
          </Header>
        }
      >
        <OutcomeNote outcome={outcome} />
        {news !== null && (
          <div className="mt-3 flex items-center gap-3 rounded-card bg-muted px-4 py-3 text-label">
            <p className="flex-1 text-pretty">{news}</p>
            {isStopped && (
              <Button size="sm" onClick={() => send({ _tag: 'StartAsked' })}>
                Start
              </Button>
            )}
          </div>
        )}
        <ListSection title="Runs these Apps">
          {apps.length === 0 ? (
            <p className="text-body text-pretty text-muted-foreground">
              You have no Apps yet. Add one, and it can run here.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-border">
              {apps.map((app) => (
                <SwitchRow
                  key={app.id}
                  title={app.name}
                  caption={appLine(connections, computer, app.id) ?? undefined}
                  checked={computer.apps.some(
                    ({ id, state }) => id === app.id && state === 'Running',
                  )}
                  onCheckedChange={(on) =>
                    send({ _tag: 'AppTurned', app: app.id, on })
                  }
                />
              ))}
            </div>
          )}
        </ListSection>
        <LeftData
          computer={name}
          left={leftData({ data, connections, computer })}
          onDelete={(app) => send({ _tag: 'DeleteDataAsked', app })}
        />
        <div className="pt-8">
          {isStopped ? (
            <RemoveComputer
              name={name}
              onRemove={() => send({ _tag: 'RemoveAsked' })}
            />
          ) : (
            <Button
              variant="secondary"
              onClick={() => send({ _tag: 'StopAsked' })}
            >
              Stop this Computer
            </Button>
          )}
        </div>
      </Page>
    </div>
  );
}
