import { Actor } from '@kestack/kabuki';
import { AboutConnectUi, AboutTodosServer } from '../../../replica/index.ts';

export const AppShape = Actor.define('App', {
  description: 'Todos: what it is, and the parts it talks to',
  requires: [AboutConnectUi, AboutTodosServer],
  data: { connectUi: AboutConnectUi.data, todosServer: AboutTodosServer.data },
  message: {},
});
