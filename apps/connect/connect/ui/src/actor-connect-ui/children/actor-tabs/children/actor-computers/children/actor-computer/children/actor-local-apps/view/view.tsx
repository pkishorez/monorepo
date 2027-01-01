import { useState } from 'react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import {
  Dialog,
  DialogContent,
} from '@kestack/web-platform/ui/components/dialog';
import { linkTo, reachOf } from '../../../../../../../../../shared/index.ts';
import { about } from '../../../../../../../shared/index.ts';
import type { Place } from '../../../../../../../shared/index.ts';
import { useAdds } from '../../../../../../../view/shared/index.ts';
import { AddRow, AppRow } from '../../../view/shared/index.ts';
import type { LocalAppsShape } from '../shape.ts';
import { appsHere, appsWaiting } from '../shared/index.ts';
import { WaitingRow } from './waiting-row.tsx';
import { WaysToAdd } from './ways-to-add.tsx';

export function Body(
  self: ViewPropsOf<typeof LocalAppsShape> & { readonly addFolder: ReactNode },
) {
  const { root, state, props, addFolder, send } = self;
  const { connections, computer } = props;
  const { computerId, name } = computer;
  const [isAdding, setAdding] = useState(false);
  const link = linkTo(connections, computer);
  const isHere = reachOf(props) !== null;
  const adds = useAdds(computerId);
  const go = (to: Place) => send({ _tag: 'Went', to });
  return (
    <div {...root}>
      <ListSection title="Local Apps">
        <List card settles navigable aria-label={`Local Apps on ${name}`}>
          {appsHere(self).map((app) => (
            <AppRow
              key={app.id}
              app={app}
              about={about.app(computerId, app.id)}
              computer={name}
              isAway={link === 'Stopped' || link === 'Unreached'}
              onOpen={() => go({ _tag: 'OpenApp', app: app.id, thing: null })}
              onSettings={() =>
                go({ _tag: 'AppSettings', computerId, app: app.id })
              }
              onUpdate={null}
              onRemove={() => send({ _tag: 'RemoveAsked', app: app.id })}
            />
          ))}
          {appsWaiting(self, adds).map((app) => (
            <WaitingRow
              key={app.folder}
              app={app}
              about={about.folder(computerId, app.folder)}
              isOff={!isHere}
              onAdd={(adds) => send({ _tag: 'AddAsked', ...adds })}
            />
          ))}
          <AddRow
            key="add"
            label={`Add a Local App to ${name}`}
            onAdd={() => setAdding(true)}
          >
            Add a Local App
          </AddRow>
        </List>
      </ListSection>
      <WaysToAdd
        isOpen={isAdding}
        computer={name}
        isHere={isHere}
        onOpenChange={setAdding}
        onNew={() =>
          go({ _tag: 'Assistant', computerId, chatId: null, drawer: null })
        }
        onFolder={() => send({ _tag: 'FolderAsked' })}
      />
      <Dialog
        phone="top"
        open={state._tag === 'FindingFolder'}
        onOpenChange={(isOpen) => {
          if (!isOpen) send({ _tag: 'FolderDismissed' });
        }}
      >
        <DialogContent>{addFolder}</DialogContent>
      </Dialog>
    </div>
  );
}
