import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { FolderPicker } from '@kestack/web-platform/ui/blocks/folder-picker';
import type { FolderPickerProps } from '@kestack/web-platform/ui/blocks/folder-picker';
import { DialogTitle } from '@kestack/web-platform/ui/components/dialog';
import type { FoundFolder } from '../../../../../../../../../../services/connect-server/contract/index.ts';
import { AppIcon } from '../../../../../../../view/shared/index.ts';
import { foldersRead } from '../../../../../shared/index.ts';
import type { AddLocalAppShape } from '../shape.ts';
import { appsFound } from '../shared/index.ts';

type Self = ViewPropsOf<typeof AddLocalAppShape>;

type Pick = Extract<
  FolderPickerProps['rows'],
  { readonly picks: unknown }
>['picks'][number];

const pick = (
  { name, path, kind }: FoundFolder,
  isAdded: boolean,
): ReadonlyArray<Pick> => {
  switch (kind._tag) {
    case 'Plain':
    case 'Agent':
      return [];
    case 'App':
      return [
        {
          name: kind.app.name,
          path,
          caption: isAdded ? 'Already added' : name,
          icon: <AppIcon icon={kind.app.icon} />,
          end: 'Choose',
          isOff: isAdded,
        },
      ];
    case 'Unready':
      return [{ name, path, caption: kind.missing, end: null, isOff: true }];
  }
};

const rows = (self: Self): FolderPickerProps['rows'] => {
  if (self.props.reach === null)
    return { problem: `${self.props.computer} is away.` };
  const { list, problem } = foldersRead(self);
  if (problem !== null) return { problem };
  if (list === null) return null;
  return {
    picks: list.folders.flatMap((folder) =>
      pick(folder, self.props.added.includes(folder.path)),
    ),
    folders: list.folders.flatMap(({ name, path, kind }) =>
      kind._tag === 'Plain' ? [{ name, path, caption: null }] : [],
    ),
  };
};

export function ChooseFolder(self: Self) {
  const { props, model, send } = self;
  const { list } = foldersRead(self);
  return (
    <>
      <DialogTitle>Choose an App’s folder</DialogTitle>
      <FolderPicker
        top={props.computer}
        path={list?.path ?? model.path}
        home={list?.home ?? null}
        picksName="Apps here"
        rows={rows(self)}
        onEnter={(path) => send({ _tag: 'FolderEntered', path })}
        onPick={(path) => {
          const found = appsFound(self).find(({ folder }) => folder === path);
          if (found !== undefined) send({ _tag: 'AppPicked', found });
        }}
      />
    </>
  );
}
