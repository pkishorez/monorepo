import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';

import { Projects } from '../../../../../../services/projects/contract/index.js';
import {
  absolute,
  hiddenOf,
  isWaiting,
  type FolderPickerShape,
} from './shared/index.js';

const DEBOUNCE = '150 millis';

export const workers: WorkersOf<typeof FolderPickerShape> = {
  load: {
    each: ({ model }) => {
      const query = model.query.trim();
      return isWaiting(model)
        ? [JSON.stringify([model.home, model.segments, query])]
        : [];
    },
    run: (self, key) =>
      Effect.gen(function* () {
        const [home, segments, query] = JSON.parse(key) as [
          string | null,
          ReadonlyArray<string>,
          string,
        ];
        if (query !== '') yield* Effect.sleep(DEBOUNCE);
        const projects = yield* Projects;
        const hidden = hiddenOf(query);
        const message = yield* projects
          .listFolders({
            path: home === null ? null : absolute(home, segments),
            query,
            hidden,
          })
          .pipe(
            Effect.map(({ home, path, kind, folders, truncated }) => ({
              home,
              listing: {
                query,
                hidden,
                path,
                kind,
                folders,
                truncated,
                problem: null,
              },
            })),
            Effect.catch(({ message: problem }) =>
              Effect.succeed({
                home: null,
                listing: {
                  query,
                  hidden,
                  path: '',
                  kind: null,
                  folders: [],
                  truncated: false,
                  problem,
                },
              }),
            ),
          );
        yield* self.send({ _tag: 'Loaded', segments, ...message });
      }),
  },
};
