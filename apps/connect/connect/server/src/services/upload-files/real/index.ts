import { Effect, Layer } from 'effect';
import { Folder } from '@kestack/cli-platform';
import { NotTaken } from '../contract/index.ts';
import { uploadFilesIn } from '../shared/index.ts';

export const diskUploadFilesLayer = (folder: string) =>
  Layer.unwrap(
    Effect.map(Folder, ({ directory }) =>
      uploadFilesIn(
        Effect.mapError(
          directory(folder),
          ({ message }) => new NotTaken({ message }),
        ),
      ),
    ),
  );
