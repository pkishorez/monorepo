import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { LocalAppsMade } from '../../../../../../../../../replica/index.ts';
import { reachOf } from '../../../../../../../../shared/index.ts';
import { AddFolder, AddFolderView } from './children/actor-add-folder/index.ts';
import { lookAgain } from './effects.ts';
import { LocalAppsShape } from './shape.ts';
import { foldersAdded } from './shared/index.ts';
import { Body } from './view/index.ts';

export const LocalApps = LocalAppsShape.build({
  init: () => ({ model: { opened: 0 }, state: { _tag: 'Still' } }),
  data: {
    made: LocalAppsMade.read(({ props }) => ({ at: reachOf(props) })),
  },
  workers: {
    look: {
      each: ({ props }) => (props.isShown ? ['shown'] : []),
      run: lookAgain,
    },
  },
  on: {
    Went: ({ to }) => ({ emit: { _tag: 'Went', to } }),
    AddAsked: ({ folder, app }) => ({ emit: { _tag: 'Added', folder, app } }),
    RemoveAsked: ({ app }) => ({ emit: { _tag: 'Removed', app } }),
  },
  states: {
    Still: {
      on: {
        FolderAsked: (_, { model }) => ({
          model: { opened: model.opened + 1 },
          state: { _tag: 'FindingFolder' },
        }),
      },
    },
    FindingFolder: {
      on: {
        FolderDismissed: () => ({ state: { _tag: 'Still' } }),
        FolderChosen: ({ folder, app }) => ({
          state: { _tag: 'Still' },
          emit: { _tag: 'Added', folder, app },
        }),
      },
    },
  },
  children: {
    addFolder: Actor.child(AddFolder, {
      each: ({ model }) => (model.opened === 0 ? [] : [`${model.opened}`]),
      props: ({ props }) => ({
        computer: props.computer.name,
        reach: reachOf(props),
        added: foldersAdded(props),
      }),
      emits: {
        Chosen: ({ folder, app }) => ({ _tag: 'FolderChosen', folder, app }),
      },
    }),
  },
});

export const LocalAppsView = View.make(LocalApps, (self) => (
  <Body
    {...self}
    addFolder={self.children.addFolder.map((one) => (
      <AddFolderView key={one.key} instance={one} />
    ))}
  />
));
