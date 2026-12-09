import { Page } from '@kestack/kabuki/routing';
import { ConnectUiHost, PluginUi } from '@kestack/connect-plugin/ui';
import { Store } from '@kestack/std-toolkit/replica';

export const TodosShape = Page.define({
  description:
    'The todos Plugin’s page: one list of every to-do on every Computer that runs it, kept on this device.',
  path: '/',
  requires: [ConnectUiHost, Store],
  data: { instances: PluginUi.instances },
});
