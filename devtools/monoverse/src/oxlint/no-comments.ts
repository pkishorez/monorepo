import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Rule } from '@oxlint/plugins';
import type { Program } from 'oxc-parser';
import { commentVerdicts, isPublished } from '../shared/comments/index.ts';

const fileStart = {
  start: { line: 1, column: 0 },
  end: { line: 1, column: 0 },
};

export const noComments: Rule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        "Disallow comments, except the ones tools read and a published package's documentation of what it exports.",
    },
    messages: {
      comment:
        "Comments are not allowed. Say it in code (a name, a type, a test), or move the note to this package's docs/.",
      directiveWithoutReason:
        'Name the rule this directive turns off, and say why after `--`.',
      disablesItself:
        "Line {{line}} turns monoverse/no-comments off, which it cannot be. Move the note to this package's docs/.",
      docPlace:
        "A documentation comment goes only on an exported declaration, or a member of one. Say it in code, or move the note to this package's docs/.",
      docShape: 'This documentation comment is out of shape. {{fault}}',
    },
    schema: [
      {
        type: 'object',
        properties: {
          exempt: { type: 'array', items: { type: 'string' } },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const manifest = manifestFor(dirname(context.filename));
    const { exempt = [] } = (context.options[0] ?? {}) as {
      readonly exempt?: readonly string[];
    };
    if (manifest.name !== undefined && exempt.includes(manifest.name))
      return {};
    return {
      Program() {
        const { sourceCode } = context;
        const judged = commentVerdicts({
          comments: sourceCode.getAllComments(),
          program: sourceCode.ast as unknown as Program,
          text: sourceCode.text,
          published: manifest.published,
        });
        for (const { comment, verdict } of judged)
          switch (verdict.kind) {
            case 'allowed':
            case 'doc':
              break;
            case 'disablesItself':
              context.report({
                messageId: verdict.kind,
                data: { line: String(comment.loc.start.line) },
                loc: fileStart,
              });
              break;
            case 'docShape':
              context.report({
                messageId: verdict.kind,
                data: { fault: verdict.fault },
                loc: comment.loc,
              });
              break;
            default:
              context.report({ messageId: verdict.kind, loc: comment.loc });
          }
      },
    };
  },
};

interface Manifest {
  readonly name: string | undefined;
  readonly published: boolean;
}

const manifests = new Map<string, Manifest>();

const manifestFor = (folder: string): Manifest => {
  const known = manifests.get(folder);
  if (known) return known;
  const above = dirname(folder);
  const manifest =
    readManifest(folder) ??
    (above === folder
      ? { name: undefined, published: false }
      : manifestFor(above));
  manifests.set(folder, manifest);
  return manifest;
};

const readManifest = (folder: string): Manifest | undefined => {
  let text: string;
  try {
    text = readFileSync(join(folder, 'package.json'), 'utf8');
  } catch {
    return undefined;
  }
  try {
    const json = JSON.parse(text) as { readonly name?: unknown } | null;
    return {
      name: typeof json?.name === 'string' ? json.name : undefined,
      published: isPublished(json),
    };
  } catch {
    return { name: undefined, published: false };
  }
};
