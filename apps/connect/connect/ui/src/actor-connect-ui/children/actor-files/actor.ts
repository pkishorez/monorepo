import {
  FilesWanted,
  KnownComputers,
  KnownApps,
} from '../../../replica/index.ts';
import { fetchFile, removeFile, tidy, watchDownloads } from './effects.ts';
import { FilesShape } from './shape.ts';
import { fetches, forgets, told, whatIsThere } from './shared/index.ts';

export const Files = FilesShape.build({
  init: () => ({ model: { listed: null, refused: {} } }),
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    apps: KnownApps.read(({ props }) => ({
      account: props.account.id,
    })),
    files: FilesWanted.read(({ props }) => ({ account: props.account.id })),
  },
  workers: {
    watch: { run: watchDownloads },
    fetch: {
      each: (self) => fetches(self).map(({ key }) => key),
      run: fetchFile,
    },
    remove: {
      each: (self) => forgets(self).map(({ key }) => key),
      run: removeFile,
    },
    tidy: { each: whatIsThere, run: tidy },
  },
  on: {
    Listed: ({ downloads }, { model, props }) => ({
      model: { listed: downloads },
      emit: {
        _tag: 'Told',
        downloads: told(props.account.id, { ...model, listed: downloads }),
      },
    }),
    Asked: ({ file, url, why }, { model, props }) => {
      const { [file]: _, ...others } = model.refused;
      const refused =
        why === null ? others : { ...others, [file]: { url, why } };
      return {
        model: { refused },
        emit: {
          _tag: 'Told',
          downloads: told(props.account.id, { ...model, refused }),
        },
      };
    },
  },
});
