import { View } from '@kestack/kabuki/react';
import { AboutConnectUi, AboutTodosServer } from '../replica/index.ts';
import { AppShape } from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const App = AppShape.build({
  data: {
    connectUi: AboutConnectUi.read(() => ({})),
    todosServer: AboutTodosServer.read(() => ({})),
  },
});

export const AppView = View.make(App, (self) => <Body {...self} />);
