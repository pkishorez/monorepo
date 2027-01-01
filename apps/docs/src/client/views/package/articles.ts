import type { Article } from '../shared/landing/index.ts';
import { stdToolkitArticle } from './std-toolkit/landing/index.ts';

const ARTICLES: ReadonlyMap<string, Article> = new Map([
  ['std-toolkit', stdToolkitArticle],
]);

export const articleFor = (name: string) => ARTICLES.get(name);
