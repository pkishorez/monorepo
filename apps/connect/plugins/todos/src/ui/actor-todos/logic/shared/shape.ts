import { Page } from '@kestack/kabuki/routing';
import { ConnectUiHost, PluginUi } from '@kestack/connect-plugin/ui';
import { Store } from '@kestack/std-toolkit/replica';

export const TodosShape = Page.define({
  description:
    'The todos Plugin’s page: every Instance on every Computer that runs it in a sidebar, and the to-dos of the one picked, kept on this device.',
  path: '/',
  requires: [ConnectUiHost, Store],
  data: { instances: PluginUi.instances },
});
