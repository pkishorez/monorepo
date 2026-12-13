import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  KeepFailed,
  KeepingRecord,
  ToKeep,
} from '../../../shared/index.js';

export class Disk extends Context.Service<Disk, DiskService>()(
  'Keeper/service/Disk',
) {}

export interface Found {
  readonly key: string;
  readonly title: string;
  readonly size: number;
}

export interface Left {
  readonly record: KeepingRecord;
  readonly ready: boolean;
}

export interface Scan {
  readonly found: ReadonlyArray<Found>;
  readonly left: ReadonlyArray<Left>;
}

export type Landed = Found | null;

export interface DiskService {
  readonly reachable: Stream.Stream<boolean>;
  readonly scan: Effect.Effect<Scan>;
  readonly sweep: Effect.Effect<void>;
  readonly prepare: (file: ToKeep) => Effect.Effect<KeepingRecord, KeepFailed>;
  readonly transfer: (
    record: KeepingRecord,
    progressed: (progress: number | null) => Effect.Effect<void>,
  ) => Effect.Effect<Landed, KeepFailed>;
  readonly clear: (key: string) => Effect.Effect<void>;
  readonly get: (key: string) => Effect.Effect<File, KeepFailed>;
  readonly link: (path: string) => Effect.Effect<string, KeepFailed>;
}
