import type { Topic } from '../../../../../shared/big-picture/index.ts';
import { table } from './table/index.ts';
import { entities } from './entities/index.ts';
import { operations } from './operations/index.ts';
import { SingleTableDesignFilm } from './film.tsx';

export const singleTableDesign: Topic = {
  name: 'Single table design',
  colour: 'leaf',
  film: SingleTableDesignFilm,
  inside: [
    'Say you build a to-do app. It has [projects], like Trip and Home.',
    'And each project has its [tasks]. For Trip, you book flights, and pack bags.',
    'In SQL, projects and tasks each get [a table of their own|sql].',
    'In single table design, they all live in [one table|one]. The idea comes from DynamoDB, and [Rick Houlihan|rick] made it popular.',
    'The rows of that table are kept in groups, called [partitions]. One query reads one group.',
    'In the original design, one group can mix different things: [a project, and all its tasks|mixed].',
    'So one query gives you both, [together]. That is how you join there.',
    'std-toolkit does not do that. Here, a group holds only [one kind|ours] of thing.',
    'You can group your tasks by project, or [by day|day]. But in a group of tasks, there are [only tasks|only].',
    'So to get a project and its tasks, you ask [two questions|two].',
    'That is a big change. We made it to keep things simple: you always [know] what type comes back.',
    'Why this matters so much gets an explainer of its own. For now, remember this: one group, one kind of thing.',
  ],
  open: 'To use it, you need three things: a [table], its [entities], and [operations].',
  topics: [table, entities, operations],
};
