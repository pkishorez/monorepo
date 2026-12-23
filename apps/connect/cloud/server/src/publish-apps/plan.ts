import { Schema } from 'effect';
import {
  AppId,
  AppVersion,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';
import type { AppManifest } from '@kestack/connect-contracts/cloud-server/for-connect-server';
import {
  checkNeeds,
  needsMessage,
} from '@kestack/connect-contracts/compatibility';
import type { Versions } from '@kestack/connect-contracts/compatibility';
import { newestFirst } from '../services/catalog/index.ts';
import type { CatalogApp } from '../services/catalog/index.ts';

const FILES = ['server.mjs', 'ui.mjs'] as const;

export const publishingPlan = ({
  built,
  published,
  connect,
}: {
  readonly built: ReadonlyArray<AppManifest>;
  readonly published: ReadonlyArray<CatalogApp>;
  readonly connect: { readonly version: string; readonly provides: Versions };
}): ReadonlyArray<Publishing> =>
  built.map((manifest): Publishing => {
    const { id, version } = manifest;
    const refuse = (why: string): Publishing => ({
      _tag: 'Refuse',
      id,
      version,
      why: `${id} ${version} cannot be published: ${why}`,
    });
    if (!Schema.is(AppId)(id) || !Schema.is(AppVersion)(version))
      return refuse(
        'an id is lowercase letters, digits and dashes, and a version is numbers between dots',
      );
    if (built.filter((other) => other.id === id).length > 1)
      return refuse(`more than one App package is ${id}`);
    const versions = published.find((app) => app.id === id)?.versions ?? [];
    const same = versions.find((other) => other.version === version);
    if (same !== undefined)
      return {
        _tag: 'Skip',
        id,
        version,
        changed: FILES.some(
          (file) => same.sha256[file] !== manifest.sha256[file],
        ),
      };
    const [latest] = versions;
    if (latest !== undefined && newestFirst(manifest, latest) >= 0)
      return refuse(`it is not higher than ${latest.version}, the latest`);
    const unfit = checkNeeds(manifest.needs, connect.provides).filter(
      ({ compatibility }) => compatibility !== 'compatible',
    );
    if (unfit.length > 0)
      return refuse(
        unfit
          .map((need) =>
            needsMessage(
              `${id} ${version}`,
              `Connect ${connect.version}`,
              need,
            ),
          )
          .join('; '),
      );
    return { _tag: 'Upload', id, version };
  });

export const isRefused = (
  publishing: Publishing,
): publishing is Extract<Publishing, { readonly _tag: 'Refuse' }> =>
  publishing._tag === 'Refuse';

export type Publishing =
  | {
      readonly _tag: 'Skip';
      readonly id: string;
      readonly version: string;
      readonly changed: boolean;
    }
  | { readonly _tag: 'Upload'; readonly id: string; readonly version: string }
  | {
      readonly _tag: 'Refuse';
      readonly id: string;
      readonly version: string;
      readonly why: string;
    };
