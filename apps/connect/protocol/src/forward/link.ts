import { Option, Schema } from 'effect';
import { PluginName } from '../shared/index.js';
import { base64url, bytesOf, fromBase64url, hmacKey } from './bytes.js';

export const LINK_PATH = '/connect/link';

export const FILE_LINK_PREFIX = '/connect/file/';

export const LINK_MAX_AGE = 24 * 60 * 60_000;

const segmentOk = (segment: string) =>
  segment !== '' && segment !== '.' && segment !== '..';

export const isFilePath = (path: string) =>
  path.length > 0 &&
  path.length <= 1024 &&
  ![...path].some((char) => char < ' ' || '?#\\'.includes(char)) &&
  path.split('/').every(segmentOk);

export const encodedPath = (path: string) =>
  path.split('/').map(encodeURIComponent).join('/');

export const FilePath = Schema.String.check(
  Schema.makeFilter((path: string) => isFilePath(path), {
    expected: 'a path under files/, with no empty, . or .. part',
  }),
);

export const LinkAsked = Schema.Struct({
  computer: Schema.NonEmptyString.check(Schema.isMaxLength(128)),
  path: FilePath,
});
export type LinkAsked = typeof LinkAsked.Type;

export const LinkGiven = Schema.Struct({
  url: Schema.String,
  until: Schema.Finite,
});
export type LinkGiven = typeof LinkGiven.Type;

export const FileLink = Schema.Struct({
  user: Schema.NonEmptyString,
  plugin: PluginName,
  computer: Schema.NonEmptyString,
  path: FilePath,
  until: Schema.Finite,
});
export type FileLink = typeof FileLink.Type;

const FileLinkJson = Schema.fromJsonString(FileLink);

const signed = (body: string) => bytesOf(`file-link\n${body}`);

const TOKEN = /^([A-Za-z0-9_-]{1,4096})\.([A-Za-z0-9_-]{43})$/;

export const signFileLink = async (
  linkKey: string,
  link: FileLink,
): Promise<string> => {
  const body = base64url(bytesOf(Schema.encodeSync(FileLinkJson)(link)));
  const signature = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(linkKey, 'sign'),
    signed(body),
  );
  return `${body}.${base64url(new Uint8Array(signature))}`;
};

export const readFileLink = (token: string): FileLink | null => {
  const found = TOKEN.exec(token);
  const body = found === null ? null : fromBase64url(found[1]!);
  return body === null
    ? null
    : Option.getOrNull(
        Schema.decodeUnknownOption(FileLinkJson)(
          new TextDecoder().decode(body),
        ),
      );
};

export const verifyFileLink = async (
  linkKey: string,
  token: string,
  now: number,
): Promise<FileLink | null> => {
  const found = TOKEN.exec(token);
  const link = readFileLink(token);
  const signature = found === null ? null : fromBase64url(found[2]!);
  if (
    found === null ||
    link === null ||
    signature === null ||
    link.until < now ||
    link.until > now + LINK_MAX_AGE
  )
    return null;
  const valid = await crypto.subtle.verify(
    'HMAC',
    await hmacKey(linkKey, 'verify'),
    new Uint8Array(signature),
    signed(found[1]!),
  );
  return valid ? link : null;
};
