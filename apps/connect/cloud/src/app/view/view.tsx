import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Nested,
  NestedNote,
  Page,
} from '@kestack/web-platform/ui/blocks/app-shell';
import {
  addPageOf,
  type Device,
  listsCustoms,
  pickerOf,
  railOf,
  unusedPluginOf,
} from '../logic/shared/index.ts';
import { AddPlugin } from './add-plugin.tsx';
import { RowsSkeleton } from './shared/index.ts';
import { Shell } from './shell.tsx';
import { Opening } from './opening.tsx';
import { SignIn } from './sign-in.tsx';

export function Body(
  self: ViewPropsOf<typeof Device> & {
    readonly page: ReactNode;
    readonly pluginNested: ReactNode;
    readonly settingsNested: ReactNode;
    readonly customList: ReactNode;
    readonly customNested: ReactNode;
    readonly switcher: ReactNode;
  },
) {
  const { send } = self;
  switch (self._tag) {
    case 'Opening':
      return <Opening online={self.data.online.value} />;
    case 'SignedOut':
      return (
        <SignIn
          accounts={self.state.accounts}
          busy={self.state.busy}
          failed={self.state.failed}
          onGoogle={() => send({ _tag: 'GoogleChosen' })}
          onAccount={(id) => send({ _tag: 'AccountChosen', id })}
        />
      );
    case 'SignedIn': {
      const unused = unusedPluginOf(self);
      const page = unused && addPageOf(self, unused);
      return (
        <Shell
          rail={railOf(self)}
          picker={pickerOf(self)}
          onPicked={(place) => send({ _tag: 'Picked', place })}
          page={
            self.props.route.page?._tag === 'Start' ? (
              <Page title="Connect">
                <RowsSkeleton rows={4} />
              </Page>
            ) : listsCustoms(self) ? (
              self.customList
            ) : page ? (
              <AddPlugin
                page={page}
                onAdd={(computer) =>
                  send({ _tag: 'AddChosen', plugin: page.plugin, computer })
                }
              />
            ) : (
              self.page
            )
          }
          notFound={self.props.route.notFound}
          pluginNested={
            page ? (
              <Nested title={page.title}>
                <NestedNote>Not on any Computer yet.</NestedNote>
              </Nested>
            ) : (
              self.pluginNested
            )
          }
          settingsNested={self.settingsNested}
          customNested={self.customNested}
          switcher={self.switcher}
        />
      );
    }
  }
}
