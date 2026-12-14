import { Effect, Layer } from 'effect';
import { Cloud } from '../../cloud/contract/index.ts';
import { Place } from '../../place/contract/index.ts';
import { PageRefused, Pages } from '../contract/index.ts';
import { installerOver } from './native.ts';
import { builtOver } from './web.ts';

const onlyOnPhone = Effect.fail(
  new PageRefused({ why: 'Only Connect’s phone app keeps app pages.' }),
);

export const pagesLayer = Layer.effect(
  Pages,
  Effect.gen(function* () {
    const { phone, connect } = yield* Place;
    const cloud = yield* Cloud;
    const build = builtOver(cloud, connect);
    return phone === null
      ? Pages.of({
          local: Effect.succeed(false),
          build,
          kept: () => Effect.succeed(null),
          install: () => onlyOnPhone,
          served: () => onlyOnPhone,
        })
      : Pages.of({
          local: Effect.succeed(true),
          build,
          ...installerOver(cloud, phone),
        });
  }),
);

export { fileLinksOf, framePolicyOf, isIntact } from './document.ts';
