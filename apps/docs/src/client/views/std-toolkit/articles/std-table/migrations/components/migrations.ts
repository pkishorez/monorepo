import { Migrations } from '@kestack/std-toolkit/migrations';
import { Board } from './table.ts';

export const boardMigrations = Migrations.make(Board, {
  v1: () => import('./to-v2.ts'),
});
