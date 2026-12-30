import type { AppManifest } from '@kestack/connect-contracts/connect';
import { CONNECT } from '@kestack/connect-contracts/connect';
import type { Built } from '@kestack/connect-releases';

export const builtRelease = (
  builds: {
    readonly connect: number;
    readonly apps: { readonly [id: string]: number };
  },
  apps: ReadonlyArray<AppManifest>,
): Built => ({
  connect: {
    number: CONNECT,
    launcher: 1,
    server: `Connect ${builds.connect}, on a Computer`,
    ui: `Connect ${builds.connect}, in the page`,
  },
  apps: apps.map((manifest) => ({
    ...manifest,
    server: `${manifest.name} ${builds.apps[manifest.id]}, on a Computer`,
    ui: `${manifest.name} ${builds.apps[manifest.id]}, in the page`,
  })),
});
