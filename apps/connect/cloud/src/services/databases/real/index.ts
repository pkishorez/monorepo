import { IDB } from '@kestack/std-toolkit/db/idb';
import { Databases } from '../contract/index.ts';

export const databasesLayer = IDB.under(Databases, 'connect', { tidy: true });
