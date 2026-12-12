import { Effect, Schema } from 'effect';
import { PluginHash, PluginName } from './names.js';

const Owner = Schema.String.check(
  Schema.isPattern(/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/),
);

const Repo = Schema.String.check(
  Schema.isPattern(/^(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/),
);

export const PluginSource = Schema.Union([
  Schema.Struct({
    _tag: Schema.Literal('GitHub'),
    owner: Owner,
    repo: Repo,
    plugin: PluginName,
  }),
  Schema.Struct({
    _tag: Schema.Literal('Folder'),
    path: Schema.NonEmptyString.check(Schema.isMaxLength(1024)),
  }),
  Schema.Struct({
    _tag: Schema.Literal('Official'),
    plugin: PluginName,
  }),
  Schema.Struct({
    _tag: Schema.Literal('Release'),
    plugin: PluginName,
    url: Schema.NonEmptyString.check(Schema.isMaxLength(2048)),
    hash: PluginHash,
  }),
]);
export type PluginSource = typeof PluginSource.Type;

export class SourceInvalid extends Schema.TaggedError<SourceInvalid>()(
  'SourceInvalid',
  { text: Schema.String },
) {
  override get message() {
    return `${this.text} is neither github.com/<owner>/<repo>#<plugin> nor a folder such as ./plugins/todos`;
  }
}

const GITHUB =
  /^(?:https:\/\/)?github\.com\/([^/#\s]+)\/([^/#\s]+?)(?:\.git)?\/?#([^#\s]+)$/;

const FOLDER = /^(?:\/|\.{1,2}\/|~\/)/;

const isSource = Schema.is(PluginSource);

export const parseSource = (
  given: string,
): Effect.Effect<PluginSource, SourceInvalid> => {
  const text = given.trim();
  const github = GITHUB.exec(text);
  const source =
    github !== null
      ? {
          _tag: 'GitHub' as const,
          owner: github[1]!,
          repo: github[2]!,
          plugin: github[3]!,
        }
      : FOLDER.test(text)
        ? { _tag: 'Folder' as const, path: text.replace(/(.)\/+$/, '$1') }
        : null;
  return source !== null && isSource(source)
    ? Effect.succeed(source)
    : Effect.fail(new SourceInvalid({ text: given }));
};

export const sourceText = (source: PluginSource): string => {
  switch (source._tag) {
    case 'GitHub':
      return `github.com/${source.owner}/${source.repo}#${source.plugin}`;
    case 'Folder':
      return source.path;
    case 'Official':
      return `the official ${source.plugin}`;
    case 'Release':
      return source.url;
  }
};

const isName = Schema.is(PluginName);

export const nameOfSource = (source: PluginSource): string | null => {
  const name =
    source._tag === 'Folder'
      ? (source.path
          .split('/')
          .filter((part) => part !== '')
          .at(-1) ?? '')
      : source.plugin;
  return isName(name) && !name.includes('--') ? name : null;
};

export const LOCAL_NAME = 'local-';

export const isLocalName = (name: string) =>
  name.startsWith(LOCAL_NAME) && name.length > LOCAL_NAME.length;

export class NotLocalName extends Schema.TaggedError<NotLocalName>()(
  'NotLocalName',
  { name: Schema.String },
) {
  override get message() {
    return `${this.name} is not a name for an app of your own: its folder, and the name in its plugin.ts, must start with ${LOCAL_NAME}, such as ${LOCAL_NAME}${this.name}`;
  }
}
