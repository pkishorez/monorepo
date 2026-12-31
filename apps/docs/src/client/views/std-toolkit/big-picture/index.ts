import type { Script, Story } from '../../shared/story/index.ts';
import { accessPatternsPage } from './pages/access-patterns.ts';
import { anyDatabasePage } from './pages/any-database.ts';
import { breakingChangesPage } from './pages/breaking-changes.ts';
import { changesPage } from './pages/changes.ts';
import { entitiesPage } from './pages/entities.ts';
import { inShortPage } from './pages/in-short.ts';
import { mistakesPage } from './pages/mistakes.ts';
import { theCatchPage } from './pages/the-catch.ts';
import told from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

export const bigPicture: Story = {
  script: told as unknown as Script,
  voice,
  pages: [
    entitiesPage,
    changesPage,
    accessPatternsPage,
    mistakesPage,
    breakingChangesPage,
    anyDatabasePage,
    theCatchPage,
    inShortPage,
  ],
};
