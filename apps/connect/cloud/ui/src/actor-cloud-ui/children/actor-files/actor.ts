import {
  FilesWanted,
  KnownComputers,
  KnownReleases,
} from '../../../replica/index.ts';
import {
  fetchFile,
  forgetAppFiles,
  removeFile,
  watchDownloads,
} from './effects.ts';
import { FilesShape } from './shape.ts';
import { appsLeft, fetches, forgets, told } from './shared/index.ts';

export const Files = FilesShape.build({
  init: () => ({ model: { listed: null, refused: {} } }),
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    releases: KnownReleases.read(({ props }) => ({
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
    appLeft: { each: appsLeft, run: forgetAppFiles },
  },
  on: {
    Listed: ({ downloads }, { model, props }) => ({
      model: { listed: downloads },
      emit: {
        _tag: 'Told',
        downloads: told({ ...model, listed: downloads }, props.account.id),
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
          downloads: told({ ...model, refused }, props.account.id),
        },
      };
    },
  },
});
