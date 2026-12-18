import { FakeWorld } from '@kestack/kabuki/fake';
import { stories } from './actor-app/stories/index.ts';
import { connectUi } from './services/connect-ui/fake/index.ts';
import { todosServer } from './services/todos-server/fake/index.ts';

export const world = FakeWorld.make([connectUi, todosServer], { stories });
