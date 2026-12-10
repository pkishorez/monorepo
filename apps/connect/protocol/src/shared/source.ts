import { Effect, Schema } from 'effect';
import { PluginName } from './names.js';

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

export const sourceText = (source: PluginSource): string =>
  source._tag === 'GitHub'
    ? `github.com/${source.owner}/${source.repo}#${source.plugin}`
    : source.path;

const isName = Schema.is(PluginName);

export const nameOfSource = (source: PluginSource): string | null => {
  const name =
    source._tag === 'GitHub'
      ? source.plugin
      : (source.path
          .split('/')
          .filter((part) => part !== '')
          .at(-1) ?? '');
  return isName(name) && !name.includes('--') ? name : null;
};
