import { Effect } from 'effect';
import {
  CardsCalls,
  Refused,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { appOf, onceStarted } from '../../http/shared/index.ts';
import type { RunningServer } from './shared.ts';

export const cardsHandlers = (server: RunningServer) => {
  const offered = ({ appId, tool: name }: CardTool) =>
    Effect.gen(function* () {
      const tools = yield* onceStarted(server, '8 seconds', appId);
      return (
        tools.find(({ tool }) => appOf(name) === appId && tool.name === name) ??
        (yield* new Refused({ why: `${appId} is not running now` }))
      );
    });
  return CardsCalls.toLayer({
    'Cards.Page': (asked) =>
      Effect.gen(function* () {
        const { page } = yield* offered(asked);
        return { html: page === undefined ? null : yield* page };
      }),
    'Cards.Call': ({ args, ...asked }) =>
      Effect.flatMap(offered(asked), ({ call }) => call(args)),
  });
};

interface CardTool {
  readonly appId: string;
  readonly tool: string;
}
