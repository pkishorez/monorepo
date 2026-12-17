import type { Program } from 'oxc-parser';
import { docFault } from './shape.ts';
import { surfaceOf } from './surface.ts';

export interface Comment {
  readonly type: string;
  readonly value: string;
  readonly start: number;
  readonly end: number;
}

export type CommentVerdict =
  | { readonly kind: 'allowed' }
  | { readonly kind: 'comment' }
  | { readonly kind: 'directiveWithoutReason' }
  | { readonly kind: 'disablesItself' }
  | { readonly kind: 'docPlace' }
  | { readonly kind: 'docShape'; readonly fault: string }
  | { readonly kind: 'doc'; readonly name: string };

export interface Judged<C extends Comment> {
  readonly comment: C;
  readonly verdict: CommentVerdict;
}

export const commentVerdicts = <C extends Comment>(file: {
  readonly comments: readonly C[];
  readonly program: Program;
  readonly text: string;
  readonly published: boolean;
}): readonly Judged<C>[] => {
  const { comments, program, text, published } = file;
  const docs = published && comments.some(isDoc);
  const surface = docs ? surfaceOf(program) : undefined;
  return comments.map((comment, i) => {
    if (surface === undefined || !isDoc(comment))
      return { comment, verdict: plainVerdict(comment, text) };
    const name = surface.documented(nodeAfter(text, comments, i));
    if (name === undefined) return { comment, verdict: { kind: 'docPlace' } };
    const fault = docFault(comment.value);
    return {
      comment,
      verdict:
        fault === undefined
          ? { kind: 'doc', name }
          : { kind: 'docShape', fault },
    };
  });
};

const ruleName = 'monoverse/no-comments';

const bundlerHints = [
  '@vite-ignore',
  '#__PURE__',
  '@__PURE__',
  '#__NO_SIDE_EFFECTS__',
  '@__NO_SIDE_EFFECTS__',
];

const isDoc = ({ type, value }: Comment): boolean =>
  type === 'Block' && /^\*(?!\*)/.test(value);

const nodeAfter = (
  text: string,
  comments: readonly Comment[],
  i: number,
): number => {
  const skip = (from: number) =>
    from + /^\s*/.exec(text.slice(from))![0].length;
  let at = skip(comments[i]!.end);
  for (const next of comments.slice(i + 1)) {
    if (next.start !== at || isDoc(next)) break;
    at = skip(next.end);
  }
  return at;
};

const marksShader = (comment: Comment, text: string): boolean =>
  comment.type === 'Block' &&
  comment.value === ' glsl ' &&
  /^[ \t]*`/.test(text.slice(comment.end));

const plainVerdict = (comment: Comment, source: string): CommentVerdict => {
  if (comment.type === 'Shebang') return { kind: 'allowed' };
  if (marksShader(comment, source)) return { kind: 'allowed' };
  const text = comment.value.trim();
  if (/^oxlint-(disable|enable)/.test(text)) return directiveVerdict(text);
  const allowed =
    (comment.type === 'Line' &&
      (text.startsWith('@ts-') ||
        text === '@internal' ||
        /^\/\s*<reference\s/.test(comment.value))) ||
    (comment.type === 'Block' &&
      (bundlerHints.includes(text) || /^@jsxImportSource \S+$/.test(text)));
  return { kind: allowed ? 'allowed' : 'comment' };
};

const directiveVerdict = (text: string): CommentVerdict => {
  const [head = '', reason] = text.split(/\s--\s?/, 2);
  const [keyword = '', ...named] = head.trim().split(/[\s,]+/);
  if (named.some((rule) => rule === ruleName))
    return { kind: 'disablesItself' };
  if (keyword === 'oxlint-enable') return { kind: 'allowed' };
  return {
    kind:
      named.length > 0 && reason?.trim() ? 'allowed' : 'directiveWithoutReason',
  };
};
