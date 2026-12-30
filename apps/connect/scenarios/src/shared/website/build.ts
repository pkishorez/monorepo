import { join } from 'node:path';
import { createBuilder, mergeConfig } from 'vite';
import { cloudUi } from '@kestack/connect-cloud-ui/vite';
import { publish } from './publish.ts';
import { folderFor, isWebsite, releasesOf, scriptNames } from './websites.ts';

const CLOUD_UI = join(import.meta.dirname, '../../../../cloud/ui');

const website = process.argv[2];
if (!isWebsite(website)) throw new Error('Name the website to build.');

for (const [version, { reset, startsWith = '' }] of releasesOf(website)) {
  const builder = await createBuilder(
    mergeConfig(cloudUi({ reset }), {
      root: CLOUD_UI,
      configFile: false,
      build: {
        outDir: folderFor(website, version),
        emptyOutDir: true,
        rolldownOptions: {
          output: {
            entryFileNames: scriptNames(version),
            banner: ({ isEntry }: { readonly isEntry: boolean }) =>
              isEntry ? startsWith : '',
          },
        },
      },
    }),
  );
  await builder.buildApp();
}

await publish(website, 'first');
