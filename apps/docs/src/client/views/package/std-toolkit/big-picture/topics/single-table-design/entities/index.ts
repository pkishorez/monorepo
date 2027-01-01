import type { Topic } from '../../../../../../shared/big-picture/index.ts';
import { keyedEntity } from './keyed-entity/index.ts';
import { singleEntity } from './single-entity/index.ts';
import { EntitiesFilm } from './film.tsx';

export const entities: Topic = {
  name: 'Entities',
  colour: 'ice',
  film: EntitiesFilm,
  inside: [
    'An entity is one kind of thing in your app, like a [project], or a [task].',
    'They all [share] one table. But the name of the entity is part of every [partition key|name], so they are [never in the same group|own].',
    'And that is how you work with them: one at a time. When you think about tasks, [projects do not exist|alone].',
    'Still, a task [belongs] to a project. So it keeps the [id] of that project, and nothing more.',
    'To std-toolkit, that id is just text. [Delete|delete] the project, and the task [still points to it|dangling].',
    'A SQL database can check this for you. It is called referential integrity. Here, [your app|app] has to take care of it.',
    'How to do that well gets an explainer of its own. For now, remember this: each entity stands alone, and only ids connect them.',
  ],
  open: 'There are two kinds: a [keyed entity|keyed-entity], for what you have many of, and a [single entity|single-entity], for what exists only once.',
  topics: [keyedEntity, singleEntity],
};
