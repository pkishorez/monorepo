import type { Article } from '../../../shared/landing/index.ts';
import { DatabaseScene } from './scenes/index.ts';
import { Story } from './story.tsx';

export const stdToolkitArticle: Article = {
  title: 'What is std-toolkit?',
  says: 'It is one way for your app to save, find and change its data. You write that code once, and it runs on DynamoDB, on SQLite, and in the browser.',
  minutes: 5,
  install: 'pnpm add @kestack/std-toolkit effect',
  Scene: DatabaseScene,
  Story,
};
