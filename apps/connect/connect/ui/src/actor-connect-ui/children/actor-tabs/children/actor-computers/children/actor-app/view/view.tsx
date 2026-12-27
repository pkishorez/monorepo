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
import type { Connections } from '../../../../../../../shared/index.ts';
import {
  appLine,
  computerLine,
  computersWith,
  runningOn,
} from '../../../../../shared/index.ts';
import { outcomeNotice } from '../../../view/shared/index.ts';
import type { AppShape } from '../shape.ts';
import { RemoveApp } from './remove-app.tsx';

const captionOf = (
  connections: Connections,
  computer: Computer,
  app: string,
) => {
  const line = computerLine(connections, computer);
  return (
    appLine(connections, computer, app) ??
    (line === 'Online' ? undefined : line)
  );
};

export function Body({
  root,
  props: {
    app: { id, name, description },
    connections,
    outcome,
  },
  data,
  send,
}: ViewPropsOf<typeof AppShape>) {
  const computers = computersSeen({ data });
  const there = computersWith({ data }, id);
  const running = runningOn({ data }, id);
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Page
        notices={[outcomeNotice(outcome)]}
        header={
          <Header>
            <TrailBack label="Back to Computers" />
            <HeaderTitle>{name}</HeaderTitle>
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
                    caption={captionOf(connections, computer, id)}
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
        {there.length > 0 && (
          <div className="pt-8">
            <RemoveApp
              name={name}
              computers={there.map((computer) => computer.name)}
              onRemove={() => send({ _tag: 'RemoveAsked' })}
            />
          </div>
        )}
      </Page>
    </div>
  );
}
