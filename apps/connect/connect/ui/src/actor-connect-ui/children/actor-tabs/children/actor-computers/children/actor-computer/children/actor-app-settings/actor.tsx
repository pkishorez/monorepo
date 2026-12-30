import { View } from '@kestack/kabuki/react';
import {
  BuildLocalApp,
  KnownApps,
  KnownComputers,
} from '../../../../../../../../../replica/index.ts';
import { reachOf } from '../../../../../../../../shared/index.ts';
import { AppSettingsShape } from './shape.ts';
import { Body } from './view/index.ts';

export const AppSettings = AppSettingsShape.build({
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    apps: KnownApps.read(({ props }) => ({ account: props.account.id })),
  },
  on: {
    Went: ({ to }) => ({ emit: { _tag: 'Went', to } }),
    CheckAsked: (_, { props: { account } }) => ({
      command: KnownApps.refresh({ account: account.id }),
    }),
    UpdateAsked: () => ({ emit: { _tag: 'UpdateAsked' } }),
    BuildAsked: ({ verb }, { props }) => {
      const at = reachOf(props);
      return at === null
        ? {}
        : {
            command: BuildLocalApp.run(
              { ...at, app: props.app, verb },
              {
                done: () => ({ _tag: 'BuildAnswered', why: null }) as const,
                failed: ({ message }) =>
                  ({ _tag: 'BuildAnswered', why: message }) as const,
              },
            ),
          };
    },
    BuildAnswered: ({ why }) =>
      why === null ? {} : { emit: { _tag: 'Refused', why } },
    RemoveAsked: () => ({ emit: { _tag: 'Removed' } }),
  },
});

export const AppSettingsView = View.make(AppSettings, (self) => (
  <Body {...self} />
));
