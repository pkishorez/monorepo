import { Context } from 'effect';
import type { Local } from '@kestack/plugin-local-pages';

export class Place extends Context.Service<
  Place,
  {
    readonly phone: Local | null;
    readonly connect: string;
  }
>()('Device/service/Place') {}
