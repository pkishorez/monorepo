import {
  FakeAppShots,
  KnownFakeApps,
  OpenTabs,
} from '../../../../replica/index.js';

export const reads = {
  known: KnownFakeApps.read(() => ({})),
  open: OpenTabs.read(() => ({})),
  shots: FakeAppShots.read(
    ({ props }: { readonly props: { readonly id: string } }) => ({
      id: props.id,
    }),
  ),
};
