import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { ListSection } from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { TrailBack } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import type { Computer } from '../../../../../../../../replica/index.ts';
import { computersSeen } from '../../../../../../../shared/index.ts';
import type { Connections, Known } from '../../../../../../../shared/index.ts';
import {
  appLine,
  computerLine,
  newVersions,
  runningOn,
} from '../../../../../shared/index.ts';
import { OutcomeNote, UpdateRow } from '../../../view/shared/index.ts';
import type { AppShape } from '../shape.ts';
import { RemoveApp } from './remove-app.tsx';

const captionOf = (
  known: Known,
  connections: Connections,
  computer: Computer,
  app: string,
) => {
  const line = computerLine(known, connections, computer);
  return (
    appLine(connections, computer, app) ??
    (line === 'Online' ? undefined : line)
  );
};

export function Body({
  root,
  props: {
    app: { id, name, description, version },
    connections,
    outcome,
    notUpdated,
  },
  data,
  send,
}: ViewPropsOf<typeof AppShape>) {
  const computers = computersSeen({ data });
  const update = newVersions({ data }).apps.find((app) => app.id === id);
  const running = runningOn({ data }, id);
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Page
        header={
          <Header>
            <TrailBack label="Back to Computers" />
            <HeaderTitle subtitle={`Version ${version}`}>{name}</HeaderTitle>
            <HeaderActions>
              <Button
                size="sm"
                className="mr-3"
                disabled={running.length === 0}
                onClick={() => send({ _tag: 'OpenAsked' })}
              >
                Open
              </Button>
            </HeaderActions>
          </Header>
        }
      >
        <OutcomeNote outcome={outcome} />
        {update !== undefined && (
          <div className="mt-3 rounded-card bg-muted py-2 pr-2 pl-4">
            <UpdateRow
              title={`${name} ${update.version} is ready`}
              name={`Update ${name}`}
              isMain
              problem={notUpdated}
              onUpdate={() => send({ _tag: 'UpdateAsked' })}
            />
          </div>
        )}
        <p className="pt-3 text-body text-pretty text-muted-foreground">
          {description}
        </p>
        <ListSection title="Runs on">
          {computers.length === 0 ? (
            <p className="text-body text-pretty text-muted-foreground">
              Connect a Computer first. Then choose it here.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-border">
              {computers.map((computer) => {
                const state = computer.apps.find((app) => app.id === id)?.state;
                return (
                  <SwitchRow
                    key={computer.computerId}
                    title={computer.name}
                    caption={captionOf({ data }, connections, computer, id)}
                    checked={state === 'Running'}
                    onCheckedChange={(on) =>
                      send({
                        _tag: 'ComputerTurned',
                        computerId: computer.computerId,
                        on,
                      })
                    }
                  />
                );
              })}
            </div>
          )}
        </ListSection>
        <div className="pt-8">
          <RemoveApp
            name={name}
            runningOn={running.map((computer) => computer.name)}
            onRemove={() => send({ _tag: 'RemoveAsked' })}
          />
        </div>
      </Page>
    </div>
  );
}
