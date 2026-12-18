import { View } from '@kestack/kabuki/react';
import { AboutCloud, AboutConnectServer } from '../replica/index.ts';
import { AppShape } from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const App = AppShape.build({
  init: ({ app }) => ({ model: { app } }),
  data: {
    cloud: AboutCloud.read(() => ({})),
    connectServer: AboutConnectServer.read(() => ({})),
  },
});

export const AppView = View.make(App, (self) => <Body {...self} />);
