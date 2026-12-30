import { Move, Step } from '@kestack/kabuki/fake';
import {
  ada,
  cloud,
  CLOUD,
  CLOUD_FROM_COMPUTERS,
  macbook,
  net,
  signIn,
  studio,
} from '../../../../fakes/index.ts';
import { Tabs } from '../index.ts';

const line = (address: string) => ({ host: address });

const computerLines = [line(macbook.address), line(macbook.launcher)];

const cloudLines = [CLOUD, CLOUD_FROM_COMPUTERS].map((url) =>
  line(new URL(url).hostname),
);

export const moves = [
  Move.for(Tabs, (_, world) => {
    const { cut } = net.now(world);
    const isComputerAway = cut.includes(macbook.address);
    const isCloudAway = cut.includes(new URL(CLOUD).hostname);
    const { isOn } = studio.power.now(world, studio.machine);
    return [
      isOn
        ? Move.make(`${studio.name} is turned off`, [
            Step.on(studio.machine, studio.power.do.TurnOff()),
          ])
        : Move.make(
            `${studio.name} runs Connect`,
            [
              Step.on(studio.machine, signIn.do.SignInElsewhere(ada)),
              Step.on(studio.machine, studio.power.do.TurnOn()),
            ],
            { about: 'It shows once Cloud is asked again' },
          ),
      Move.make('An update is published', [cloud.do.PublishConnect()], {
        about: 'It shows once Cloud is asked again, such as from Settings',
      }),
      isComputerAway
        ? Move.make(
            `${macbook.name} comes back`,
            computerLines.map((one) => net.do.Restore(one)),
          )
        : Move.make(
            `${macbook.name} goes away`,
            computerLines.map((one) => net.do.Cut(one)),
          ),
      isCloudAway
        ? Move.make(
            'Cloud comes back',
            cloudLines.map((one) => net.do.Restore(one)),
          )
        : Move.make(
            'Cloud can’t be reached',
            cloudLines.map((one) => net.do.Cut(one)),
          ),
    ];
  }),
];
