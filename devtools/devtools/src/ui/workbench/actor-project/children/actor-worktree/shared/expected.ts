import { isUp } from '../../../../replica/index.js';
import type {
  Asked,
  StartInstances,
  StopInstances,
} from '../../../../replica/index.js';
import { appGroups, latestInstance } from './place.js';
import type { AppCard, Place } from './place.js';

const inGroup = (what: Asked, { app }: AppCard) =>
  what._tag === 'All' || (what._tag === 'Group' && what.group === app.group);

const startingIds = (place: Place, what: Asked) =>
  what._tag === 'Instance'
    ? place.instances
        .filter(({ name }) => name === what.name)
        .map(({ id }) => id)
    : appGroups(place)
        .flatMap(({ cards }) => cards)
        .filter((card) => inGroup(what, card) && !card.instances.some(isUp))
        .flatMap((card) => latestInstance(card)?.id ?? []);

const stoppingIds = (place: Place, what: Asked) =>
  appGroups(place)
    .flatMap(({ cards }) => cards)
    .flatMap((card) =>
      card.instances.filter(
        (instance) =>
          isUp(instance) &&
          (inGroup(what, card) ||
            (what._tag === 'Instance' && what.name === instance.name)),
      ),
    )
    .map(({ id }) => id);

export const startAsked = (
  place: Place,
  what: Asked,
  { takeOver = false, rebuild = false } = {},
): typeof StartInstances.args.Type => ({
  project: place.project,
  worktree: place.worktree,
  what,
  takeOver,
  rebuild,
  expected: startingIds(place, what),
});

export const stopAsked = (
  place: Place,
  what: Asked,
): typeof StopInstances.args.Type => ({
  project: place.project,
  worktree: place.worktree,
  what,
  expected: stoppingIds(place, what),
});
