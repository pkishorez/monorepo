import type { Claude } from './claude/contract.ts';
import type { Disk } from './disk/contract.ts';
import type { Machine } from './machine/contract.ts';
import type { Media } from './media/contract.ts';
import type { Speech } from './speech/contract.ts';
import type { YouTube } from './youtube/contract.ts';

export type Edges = Disk | YouTube | Media | Claude | Speech | Machine;
