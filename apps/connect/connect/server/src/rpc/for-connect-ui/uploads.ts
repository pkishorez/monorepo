import { Effect } from 'effect';
import {
  NotNext,
  Refused,
  UploadsCalls,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { UploadFiles } from '../../services/upload-files/contract/index.ts';
import type { NotTaken } from '../../services/upload-files/contract/index.ts';

const refused = ({ message }: NotTaken) => new Refused({ why: message });

export const uploadsHandlers = UploadsCalls.toLayer(
  Effect.map(UploadFiles, ({ open, add, remove }) => ({
    'Uploads.Open': (file) =>
      Effect.mapBoth(open(file), {
        onFailure: refused,
        onSuccess: (arrived) => ({ arrived }),
      }),
    'Uploads.Part': (part) =>
      Effect.mapBoth(add(part), {
        onFailure: (error) =>
          error._tag === 'PartNotNext'
            ? new NotNext({ arrived: error.arrived })
            : refused(error),
        onSuccess: (arrived) => ({ arrived }),
      }),
    'Uploads.Remove': ({ fileId }) => Effect.mapError(remove(fileId), refused),
  })),
);
