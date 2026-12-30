import { Move, Step } from '@kestack/kabuki/fake';
import {
  codingAgents,
  macbook,
} from '../../../../../../../../../../fakes/index.ts';
import { Agents } from '../index.ts';

const CLAUDE = '/Users/ada/.claude';

const onMacbook = (step: ReturnType<(typeof codingAgents.do)['SignOut']>) =>
  Step.on(macbook.machine, step);

const about = 'It shows once its page is opened, which checks it again';

export const moves = [
  Move.for(Agents, ({ props: { computer } }, world) => {
    const claude = codingAgents.now(world, macbook.machine).homes[CLAUDE];
    if (computer.name !== macbook.name || claude === undefined) return [];
    return [
      claude.status._tag === 'SignedOut'
        ? Move.make(
            'Claude is signed in to, in a terminal',
            [
              onMacbook(
                codingAgents.do.SignIn({
                  home: CLAUDE,
                  account: 'ada@kestack.dev',
                  plan: 'Max',
                }),
              ),
            ],
            { about },
          )
        : Move.make(
            'Claude is signed out, in a terminal',
            [onMacbook(codingAgents.do.SignOut({ home: CLAUDE }))],
            { about },
          ),
      claude.left > 0 &&
        Move.make(
          'Claude’s usage runs out',
          [onMacbook(codingAgents.do.UseUp({ home: CLAUDE }))],
          { about },
        ),
    ];
  }),
];
