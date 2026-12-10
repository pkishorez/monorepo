import { Context } from 'effect';
import { IDB } from '@kestack/std-toolkit/db/idb';
import type { IDBLevel } from '@kestack/std-toolkit/db/idb';

const list = IDB.databases(['device'], { account: IDB.each(['saved']) });

export class Databases extends Context.Service<
  Databases,
  IDBLevel<typeof list>
>()('Device/service/Databases') {
  static readonly list = list;
}
