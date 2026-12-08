import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { People } from '../index.ts';

const story = Story.for(People);

type Seen = Instance<typeof People>;

const idOf = (email: string) =>
  `local_${btoa(email).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;

const GRACE = 'grace@kestack.test';

const grace = idOf(GRACE);

const SAM = 'sam@kestack.test';

const CAMDEN = { lat: 51.539, lng: -0.1426 };

const GREENWICH = { lat: 51.4826, lng: -0.0077 };

const KINGS_CROSS = { lat: 51.5308, lng: -0.1238 };

const placesOf = (people: Seen) => people.data?.places?.value ?? null;

const invited = (people: Seen) =>
  (placesOf(people)?.invites ?? [])
    .filter(({ from }) => !people.model.answered.includes(from))
    .map(({ name, letters, location }) =>
      [name, letters ? 'letters' : '', location ? 'location' : '']
        .filter(Boolean)
        .join(' '),
    )
    .join(', ');

const at =
  (from: string, { lat, lng }: { lat: number; lng: number }) =>
  (people: Seen) => {
    const spot = placesOf(people)?.people.find(
      (each) => each.from === from,
    )?.spot;
    return spot?.lat === lat && spot.lng === lng;
  };

const sharingWith = (people: Seen) => {
  const sharing = placesOf(people)?.sharing ?? [];
  const changed = people.model.changes;
  return [
    ...sharing
      .map(({ email }) => email)
      .filter((email) =>
        changed.every((each) => each.email !== email || each.location),
      ),
    ...changed
      .filter(
        ({ email, location }) =>
          location && sharing.every((each) => each.email !== email),
      )
      .map(({ email }) => email),
  ].join(', ');
};

const sharesLocation = (accepted: boolean) =>
  Story.control('vault', 'SharesLocation', {
    email: GRACE,
    name: 'Grace',
    with: 'ada@kestack.test',
    place: 'Camden',
    accepted,
  });

const permission = (answer: 'granted' | 'denied') =>
  Story.control('geolocation', 'SetPermission', { permission: answer });

const nowhere = (people: Seen) => (placesOf(people)?.people.length ?? -1) === 0;

export const stories = [
  story('Grace shares her location', {
    steps: [sharesLocation(false)],
    expect: (people) => invited(people) === 'Grace location' && nowhere(people),
    next: [
      story('accepts Grace’s invite', {
        steps: [story.send({ _tag: 'AcceptChosen', from: grace })],
        expect: (people) => invited(people) === '' && at(grace, CAMDEN)(people),
        next: [
          story('Grace moves', {
            steps: [
              Story.control('vault', 'Moves', {
                email: GRACE,
                place: 'Greenwich',
              }),
            ],
            expect: at(grace, GREENWICH),
          }),
          story('chooses Grace on the map', {
            steps: [story.send({ _tag: 'PersonChosen', from: grace })],
            expect: (people) =>
              people.model.selected === grace && people.model.flights === 1,
          }),
        ],
      }),
      story('declines Grace’s invite', {
        steps: [story.send({ _tag: 'DeclineChosen', from: grace })],
        expect: (people) => invited(people) === '' && nowhere(people),
      }),
    ],
  }),
  story('shares their location with Sam', {
    steps: [
      story.send({ _tag: 'EmailTyped', email: SAM }),
      story.send({ _tag: 'ShareChosen', email: SAM }),
    ],
    expect: (people) =>
      people._tag === 'Off' &&
      people.model.typed === '' &&
      placesOf(people)
        ?.sharing.map(({ email }) => email)
        .join() === SAM,
    next: [
      story('turns location on', {
        steps: [story.send({ _tag: 'TurnOnChosen' })],
        expect: (people) => people._tag === 'On' && people.state.finding,
        next: [
          story('allows it', {
            steps: [permission('granted')],
            expect: (people) =>
              people._tag === 'On' &&
              !people.state.finding &&
              people.model.me?.lat === KINGS_CROSS.lat,
            next: [
              story('pauses', {
                steps: [story.send({ _tag: 'PauseChosen' })],
                expect: (people) => people._tag === 'Paused',
                next: [
                  story('resumes', {
                    steps: [story.send({ _tag: 'TurnOnChosen' })],
                    expect: (people) =>
                      people._tag === 'On' && !people.state.finding,
                  }),
                ],
              }),
              story('stops sharing with Sam', {
                steps: [story.send({ _tag: 'StopChosen', email: SAM })],
                expect: (people) =>
                  sharingWith(people) === '' &&
                  (placesOf(people)?.sharing.length ?? -1) === 0,
              }),
            ],
          }),
          story('blocks it', {
            steps: [permission('denied')],
            expect: (people) =>
              people._tag === 'Blocked' && people.state.reason === 'denied',
          }),
        ],
      }),
      story('shares with their own email', {
        steps: [story.send({ _tag: 'ShareChosen', email: 'ada@kestack.test' })],
        expect: (people) =>
          people.model.refused !== null && sharingWith(people) === SAM,
      }),
    ],
  }),
  story('the vault goes down', {
    steps: [Story.control('vault', 'SetVault', { vault: 'unreachable' })],
    next: [
      story('shares their location with Sam', {
        steps: [story.send({ _tag: 'ShareChosen', email: SAM })],
        expect: (people) =>
          people.model.problem !== null && sharingWith(people) === '',
      }),
    ],
  }),
];
