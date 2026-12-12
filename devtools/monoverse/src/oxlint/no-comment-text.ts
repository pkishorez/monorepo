import type { Rule } from '@oxlint/plugins';

export const noCommentText: Rule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow `// text` and `/* text */` as the text of a JSX element, where they are drawn on the screen.',
    },
    messages: {
      commentText:
        'This is drawn as text, not read as a comment. Remove it, or write it in braces if it is meant to be seen.',
    },
    schema: [],
  },
  create(context) {
    return {
      JSXText(node) {
        if (/^\s*\/[/*]/m.test(node.value))
          context.report({ messageId: 'commentText', node });
      },
    };
  },
};
