import { fakeConnect } from '@kestack/connect-sdk/fake';
import { todosServer } from '../server/index.ts';

export const { fakes, layer: connectLayer } = fakeConnect({
  server: todosServer,
});

export const [, connect] = fakes;

export { fakeComputers } from '@kestack/connect-sdk/fake';
