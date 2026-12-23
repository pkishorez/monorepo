import { Effect } from 'effect';
import type { Versions } from '@kestack/connect-contracts/compatibility';
import {
  contentType,
  keyFor,
  listCatalog,
  MANIFEST,
} from '../services/catalog/index.ts';
import type { AppFileName, AppsShelf } from '../services/catalog/index.ts';
import type { BuiltApp } from './built.ts';
import { CannotPublish } from './errors.ts';
import { isRefused, publishingPlan } from './plan.ts';

const upload = (shelf: AppsShelf, { manifest, files }: BuiltApp) => {
  const put = (name: AppFileName, text: string) =>
    Effect.orDie(
      Effect.tryPromise(() =>
        shelf.put(keyFor(manifest.id, manifest.version, name), text, {
          httpMetadata: { contentType: contentType(name) },
        }),
      ),
    );
  return Effect.andThen(
    Effect.all([
      put('server.mjs', files['server.mjs']),
      put('ui.mjs', files['ui.mjs']),
    ]),
    put(MANIFEST, files[MANIFEST]),
  );
};

export const publishApps = (
  shelf: AppsShelf,
  built: ReadonlyArray<BuiltApp>,
  connect: { readonly version: string; readonly provides: Versions },
) =>
  Effect.gen(function* () {
    const plan = publishingPlan({
      built: built.map(({ manifest }) => manifest),
      published: yield* listCatalog(shelf),
      connect,
    });
    const refused = plan.filter(isRefused);
    if (refused.length > 0)
      return yield* Effect.fail(
        new CannotPublish({ why: refused.map(({ why }) => why).join('\n') }),
      );
    for (const [at, publishing] of plan.entries()) {
      const { id, version } = publishing;
      if (publishing._tag === 'Skip') {
        yield* publishing.changed
          ? Effect.logWarning(
              `${id} ${version} is already published with other files: bump its version to publish them`,
            )
          : Effect.logInfo(`${id} ${version} is already published`);
        continue;
      }
      yield* upload(shelf, built[at]!);
      yield* Effect.logInfo(`${id} ${version} is published`);
    }
    return plan;
  });
