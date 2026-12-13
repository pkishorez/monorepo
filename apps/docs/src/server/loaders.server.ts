import { Effect } from 'effect';
import { Start } from '@kestack/kabuki/start/server';
import {
  DUNE_CONTENTS,
  KABUKI_CONTENTS,
  STD_TOOLKIT_CONTENTS,
  WEB_PLATFORM_CONTENTS,
} from '../pages/shared/content/index.ts';
import { EXAMPLES, router } from '../pages/index.ts';

const loaders = router.loaders({
  'Kabuki.Doc': {
    paths: () =>
      Effect.succeed(KABUKI_CONTENTS.slugs.map((slug) => ({ slug }))),
  },
  'StdToolkit.Doc': {
    paths: () =>
      Effect.succeed(STD_TOOLKIT_CONTENTS.slugs.map((slug) => ({ slug }))),
  },
  'WebPlatform.Example': {
    paths: () =>
      Effect.succeed(
        (Object.keys(EXAMPLES) as Array<keyof typeof EXAMPLES>).map(
          (example) => ({ example }),
        ),
      ),
  },
  'WebPlatform.Doc': {
    paths: () =>
      Effect.succeed(WEB_PLATFORM_CONTENTS.slugs.map((slug) => ({ slug }))),
  },
  'Dune.Doc': {
    paths: () => Effect.succeed(DUNE_CONTENTS.slugs.map((slug) => ({ slug }))),
  },
});

export default Start.server(loaders);
