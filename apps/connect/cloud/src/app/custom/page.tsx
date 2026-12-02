import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { CustomPage, CustomsPage } from '../logic/shared/index.ts';
import { Sandbox, SandboxView } from './actor-sandbox/index.ts';

export const CustomsPageLive = CustomsPage.build({});

export const CustomPageLive = CustomPage.build({
  children: {
    sandbox: Actor.child(Sandbox, {
      key: ({ props }) => `${props.params.computer}/${props.params.plugin}`,
      input: ({ props }) => ({
        computer: props.params.computer,
        plugin: props.params.plugin,
      }),
      props: ({ props }) => ({ at: props.query.at ?? '/' }),
    }),
  },
});

export const CustomPageView = View.make(CustomPageLive, ({ children }) => (
  <SandboxView instance={children.sandbox} />
));
