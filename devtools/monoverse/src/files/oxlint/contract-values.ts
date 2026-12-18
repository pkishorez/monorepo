import { posix } from 'node:path';
import type { Rule } from '@oxlint/plugins';
import type { Declaration, Expression, Program } from 'oxc-parser';

const contractClass =
  /^(Context\.(Service|Reference)|Data\.TaggedError|Schema\.TaggedError(Class)?)\b/;

export const contractValues: Rule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'A contract exports only Context.Service, error classes and plain fixed strings as values, and everything else as types.',
    },
    messages: {
      value:
        '{{folder}} exports {{what}}. A contract exports only Context.Service, error classes and plain fixed strings as values, and everything else as types.',
      reexport:
        "{{folder}} re-exports '{{specifier}}' from outside itself. Declare it here, as a type or a Context.Service.",
    },
    schema: [],
  },
  create(context) {
    const file = context.filename.split('\\').join('/');
    const parts = file.split('/');
    const at = parts.lastIndexOf('contract', parts.length - 2);
    if (at === -1) return {};
    const folder = parts.slice(0, at + 1).join('/');
    const shown = parts.slice(Math.max(0, at - 2), at + 1).join('/');
    return {
      Program(node) {
        const program = node as unknown as Program;
        for (const found of exportsOf(program)) {
          const loc = context.sourceCode.getLocFromIndex(found.at);
          const place = { start: loc, end: loc };
          if (found.kind === 'value') {
            context.report({
              messageId: 'value',
              data: { folder: shown, what: found.what },
              loc: place,
            });
            continue;
          }
          const target = found.specifier.startsWith('.')
            ? posix.join(posix.dirname(file), found.specifier)
            : undefined;
          if (target !== undefined && target.startsWith(`${folder}/`)) continue;
          context.report({
            messageId: 'reexport',
            data: { folder: shown, specifier: found.specifier },
            loc: place,
          });
        }
      },
    };
  },
};

type Export =
  | { readonly kind: 'value'; readonly at: number; readonly what: string }
  | {
      readonly kind: 'reexport';
      readonly at: number;
      readonly specifier: string;
    };

const exportsOf = (program: Program): readonly Export[] => {
  const found: Export[] = [];
  const value = (at: number, what: string) =>
    found.push({ kind: 'value', at, what });
  const reexport = (source: { start: number; value: string }) =>
    found.push({ kind: 'reexport', at: source.start, specifier: source.value });

  for (const statement of program.body) {
    switch (statement.type) {
      case 'ExportNamedDeclaration': {
        if (statement.exportKind === 'type') break;
        const { source, specifiers, declaration } = statement;
        if (source) {
          if (specifiers.some((s) => s.exportKind !== 'type')) reexport(source);
          break;
        }
        if (!declaration) {
          for (const specifier of specifiers)
            if (specifier.exportKind !== 'type')
              value(
                specifier.start,
                'a value by name; export it where it is declared',
              );
          break;
        }
        exported(declaration, value);
        break;
      }
      case 'ExportAllDeclaration':
        if (statement.exportKind !== 'type') reexport(statement.source);
        break;
      case 'ExportDefaultDeclaration':
        value(statement.start, 'a default export');
        break;
      case 'TSExportAssignment':
        value(statement.start, 'an export assignment');
        break;
    }
  }
  return found;
};

const exported = (
  declaration: Declaration,
  value: (at: number, what: string) => void,
): void => {
  switch (declaration.type) {
    case 'TSInterfaceDeclaration':
    case 'TSTypeAliasDeclaration':
      return;
    case 'ClassDeclaration':
    case 'ClassExpression': {
      const parent = declaration.superClass;
      if (parent && isContractClass(parent)) return;
      value(
        declaration.start,
        `the class ${declaration.id?.name ?? ''}, which is neither a Context.Service nor an error`,
      );
      return;
    }
    case 'VariableDeclaration':
      if (
        declaration.kind === 'const' &&
        declaration.declarations.every(
          ({ init }) => init && isFixedString(init),
        )
      )
        return;
      value(
        declaration.start,
        'a variable that is not a const holding a plain fixed string',
      );
      return;
    default:
      value(declaration.start, `a ${describe[declaration.type] ?? 'value'}`);
  }
};

const isContractClass = (parent: Expression): boolean =>
  (parent.type === 'Identifier' && parent.name === 'Error') ||
  contractClass.test(calleeName(parent));

const isFixedString = (node: Expression): boolean => {
  switch (node.type) {
    case 'Literal':
      return typeof node.value === 'string';
    case 'TemplateLiteral':
      return node.expressions.length === 0;
    case 'TSAsExpression':
      return isFixedString(node.expression);
    default:
      return false;
  }
};

const calleeName = (node: Expression): string => {
  switch (node.type) {
    case 'CallExpression':
      return calleeName(node.callee);
    case 'TSInstantiationExpression':
      return calleeName(node.expression);
    case 'MemberExpression':
      return node.property.type === 'Identifier'
        ? `${calleeName(node.object)}.${node.property.name}`
        : '';
    case 'Identifier':
      return node.name;
    default:
      return '';
  }
};

const describe: Readonly<Record<string, string>> = {
  FunctionDeclaration: 'function',
  TSEnumDeclaration: 'enum',
  TSModuleDeclaration: 'namespace',
};
