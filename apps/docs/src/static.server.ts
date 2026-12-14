import { Effect } from 'effect';
import { Start } from '@kestack/kabuki/next/start/static';
import {
  DUNE_CONTENTS,
  EXAMPLE_NAMES,
  KABUKI_CONTENTS,
  STD_TOOLKIT_CONTENTS,
  WEB_PLATFORM_CONTENTS,
} from './content/index.ts';
import { routes } from './routes.ts';

const slugs = (contents: { readonly slugs: ReadonlyArray<string> }) => () =>
  Effect.succeed(contents.slugs.map((slug) => ({ slug })));

export default Start.static(routes, {
  routes: {
    'Kabuki.Doc': { paths: slugs(KABUKI_CONTENTS) },
    'StdToolkit.Doc': { paths: slugs(STD_TOOLKIT_CONTENTS) },
    'WebPlatform.Doc': { paths: slugs(WEB_PLATFORM_CONTENTS) },
    'WebPlatform.Example': {
      paths: () =>
        Effect.succeed(EXAMPLE_NAMES.map((example) => ({ example }))),
    },
    'Dune.Doc': { paths: slugs(DUNE_CONTENTS) },
  },
});
