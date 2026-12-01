import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { codeAt, plainly } from '../../../../../logic/shared/index.ts';
import { listKeyOf, type FolderBrowserShape } from './shared/index.ts';

const TYPING = '150 millis';

const pathQueryOf = (listKey: string) => {
  const [path, query] = JSON.parse(listKey) as [string, string];
  return { path, query };
};

export const workers: WorkersOf<typeof FolderBrowserShape> = {
  list: {
    each: listKeyOf,
    run: (self, listKey) =>
      Effect.gen(function* () {
        const { path, query } = pathQueryOf(listKey);
        if (query !== '') yield* Effect.sleep(TYPING);
        const { model } = yield* self.get;
        const code = yield* codeAt(model.key);
        const listing = yield* code.ListFolder({ path, query });
        yield* self.send({ _tag: 'Listed', listing });
      }).pipe(
        Effect.scoped,
        Effect.catch((error) =>
          self.send({ _tag: 'Unlisted', why: plainly(error).message }),
        ),
      ),
  },
};
