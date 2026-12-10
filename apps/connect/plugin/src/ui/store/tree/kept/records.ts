import { Option, Schema } from 'effect';

export const PIECE = 2 * 1024 * 1024;

export const RECORD = '.json';

export const KEEPING = '.keeping.json';

export const KeptRecord = Schema.Struct({
  key: Schema.String,
  title: Schema.String,
  size: Schema.Finite,
  file: Schema.String,
});
export type KeptRecord = typeof KeptRecord.Type;

export const KeepingRecord = Schema.Struct({
  key: Schema.String,
  title: Schema.String,
  file: Schema.String,
  path: Schema.String,
  version: Schema.optionalKey(Schema.UndefinedOr(Schema.String)),
});
export type KeepingRecord = typeof KeepingRecord.Type;

const keptJson = Schema.fromJsonString(KeptRecord);

const keepingJson = Schema.fromJsonString(KeepingRecord);

export const readKept = (text: string): KeptRecord | null =>
  Option.getOrNull(Schema.decodeUnknownOption(keptJson)(text));

export const readKeeping = (text: string): KeepingRecord | null =>
  Option.getOrNull(Schema.decodeUnknownOption(keepingJson)(text));

export const writtenKept = (record: KeptRecord) =>
  Schema.encodeSync(keptJson)(record);

export const writtenKeeping = (record: KeepingRecord) =>
  Schema.encodeSync(keepingJson)(record);

export const stemOf = (key: string) => key.replace(/[^\w-]/g, '_');

export const fileOf = (key: string, path: string) => {
  const last = path.split('/').at(-1) ?? '';
  const ext = /\.[A-Za-z0-9]{1,8}$/.exec(last)?.[0].toLowerCase() ?? '.bin';
  return `${stemOf(key)}${ext}`;
};

export const resumeAt = (written: number) => written - (written % PIECE);

export const totalOf = (headers: Headers, status: number): number | null => {
  if (status === 206 || status === 416) {
    const total = /\/(\d+)$/.exec(headers.get('content-range') ?? '')?.[1];
    return total === undefined ? null : Number(total);
  }
  const length = headers.get('content-length');
  return length === null ? null : Number(length);
};

export const versionOf = (headers: Headers): string | undefined => {
  const etag = headers.get('etag');
  return etag !== null && etag.startsWith('"') ? etag : undefined;
};
