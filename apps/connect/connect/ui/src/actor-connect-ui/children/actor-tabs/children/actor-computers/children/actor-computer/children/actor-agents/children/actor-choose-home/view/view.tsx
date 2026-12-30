import { BotIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { FolderPicker } from '@kestack/web-platform/ui/blocks/folder-picker';
import type { FolderPickerProps } from '@kestack/web-platform/ui/blocks/folder-picker';
import {
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { foldersRead } from '../../../../../../../shared/index.ts';
import type { ChooseHomeShape } from '../shape.ts';
import { homesFound } from '../shared/index.ts';

type Self = ViewPropsOf<typeof ChooseHomeShape>;

const rows = (self: Self): FolderPickerProps['rows'] => {
  if (self.props.reach === null)
    return { problem: `${self.props.computer} is away.` };
  const { list, problem } = foldersRead(self);
  if (problem !== null) return { problem };
  if (list === null) return null;
  return {
    picks: homesFound(self).map(({ name, path, kind, whyNot }) => ({
      name,
      path,
      caption: whyNot ?? kind,
      icon: <BotIcon />,
      end: 'Choose',
      isOff: whyNot !== null,
    })),
    folders: list.folders.flatMap(({ name, path, kind }) =>
      kind._tag === 'Plain' ? [{ name, path, caption: null }] : [],
    ),
  };
};

export function Body(self: Self) {
  const { root, props, model, send } = self;
  const { list } = foldersRead(self);
  return (
    <div {...root} className="flex min-h-0 flex-col gap-2">
      <DialogTitle>Choose its home folder</DialogTitle>
      <DialogDescription>
        Each account of an agent has a folder of its own.
      </DialogDescription>
      <FolderPicker
        top={props.computer}
        path={list?.path ?? model.path}
        home={list?.home ?? null}
        picksName="Agents here"
        rows={rows(self)}
        onEnter={(path) => send({ _tag: 'FolderEntered', path })}
        onPick={(path) => {
          const home = homesFound(self).find((one) => one.path === path);
          if (home !== undefined)
            send({ _tag: 'HomePicked', folder: path, kind: home.kind });
        }}
      />
    </div>
  );
}
