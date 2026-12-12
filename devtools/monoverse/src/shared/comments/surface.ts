import type {
  Argument,
  BindingPattern,
  Class,
  Declaration,
  Expression,
  Program,
  Statement,
} from 'oxc-parser';

export interface Reference {
  readonly from: string;
  readonly name: string | undefined;
}

export interface Surface {
  readonly documented: (start: number) => string | undefined;
  readonly exports: ReadonlyMap<string, string | Reference>;
  readonly stars: readonly string[];
  readonly reach: (local: string) => {
    readonly locals: ReadonlySet<string>;
    readonly imports: readonly Reference[];
  };
}

export const surfaceOf = (program: Program): Surface => {
  const exports = new Map<string, string | Reference>();
  const stars: string[] = [];
  const imports = new Map<string, Reference>();
  const ownerAt = new Map<number, string>();
  const uses = new Map<string, Set<string>>();

  const declare = (
    declaration: Declaration | Statement,
    start: number,
  ): readonly string[] => {
    const names = namesOf(declaration);
    const [first] = names;
    if (first === undefined) return [];
    ownerAt.set(start, first);
    if (declaration.type === 'VariableDeclaration')
      for (const { id, init } of declaration.declarations) {
        if (id.type !== 'Identifier') continue;
        const marks = marksOf(ownerAt, uses, id.name);
        marks.type(id.typeAnnotation);
        if (init) marks.value(init);
      }
    else declarationMembers(declaration, marksOf(ownerAt, uses, first));
    return names;
  };

  for (const statement of program.body)
    switch (statement.type) {
      case 'ImportDeclaration':
        for (const specifier of statement.specifiers)
          imports.set(specifier.local.name, {
            from: statement.source.value,
            name:
              specifier.type === 'ImportSpecifier'
                ? nameOf(specifier.imported)
                : specifier.type === 'ImportDefaultSpecifier'
                  ? 'default'
                  : undefined,
          });
        break;
      case 'ExportAllDeclaration':
        if (statement.exported)
          exports.set(nameOf(statement.exported), {
            from: statement.source.value,
            name: undefined,
          });
        else stars.push(statement.source.value);
        break;
      case 'ExportNamedDeclaration': {
        const { declaration, source, specifiers } = statement;
        if (declaration)
          for (const name of declare(declaration, statement.start))
            exports.set(name, name);
        for (const { local, exported } of specifiers)
          exports.set(
            nameOf(exported),
            source
              ? { from: source.value, name: nameOf(local) }
              : nameOf(local),
          );
        break;
      }
      case 'ExportDefaultDeclaration': {
        const { declaration } = statement;
        const marks = marksOf(ownerAt, uses, 'default');
        exports.set('default', 'default');
        ownerAt.set(statement.start, 'default');
        if (
          declaration.type === 'FunctionDeclaration' ||
          declaration.type === 'ClassDeclaration' ||
          declaration.type === 'TSInterfaceDeclaration'
        )
          declarationMembers(declaration, marks);
        else marks.value(declaration as Expression);
        break;
      }
      default:
        declare(statement, statement.start);
    }

  const reach = (local: string) => {
    const locals = new Set([local]);
    const found: Reference[] = [];
    for (const at of locals) {
      const imported = imports.get(at);
      if (imported) found.push(imported);
      for (const name of uses.get(at) ?? []) locals.add(name);
    }
    return { locals, imports: found };
  };
  const exposed = new Set(
    [...exports.values()].flatMap((to) =>
      typeof to === 'string' ? [...reach(to).locals] : [],
    ),
  );
  return {
    documented: (start) => {
      const owner = ownerAt.get(start);
      return owner !== undefined && exposed.has(owner) ? owner : undefined;
    },
    exports,
    stars,
    reach,
  };
};

interface Marks {
  readonly at: (start: number) => void;
  readonly type: (node: unknown) => void;
  readonly value: (node: Expression | Argument) => void;
}

const marksOf = (
  ownerAt: Map<number, string>,
  uses: Map<string, Set<string>>,
  owner: string,
): Marks => {
  const at = (start: number) => {
    ownerAt.set(start, owner);
  };
  const use = (name: string) => {
    const known = uses.get(owner);
    if (known) known.add(name);
    else uses.set(owner, new Set([name]));
  };
  const type = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(type);
    if (!isNode(node)) return;
    if (node.type === 'TSTypeLiteral' || node.type === 'TSInterfaceBody')
      for (const member of (node.members ?? node.body) as readonly Node[])
        at(member.start);
    const named = typeNameOf(node);
    if (named !== undefined) use(named);
    for (const [key, child] of Object.entries(node))
      if (key !== 'parent') type(child);
  };
  const marks: Marks = {
    at,
    type,
    value: (node) => {
      switch (node.type) {
        case 'Identifier':
          return use(node.name);
        case 'TSAsExpression':
        case 'TSSatisfiesExpression':
          type(node.typeAnnotation);
          return marks.value(node.expression);
        case 'ParenthesizedExpression':
          return marks.value(node.expression);
        case 'CallExpression':
          type(node.typeArguments);
          return node.callee.type === 'Identifier' ||
            node.callee.type === 'MemberExpression'
            ? undefined
            : marks.value(node.callee);
        case 'ArrowFunctionExpression':
        case 'FunctionExpression':
        case 'TSEmptyBodyFunctionExpression':
          return callable(node, marks);
        case 'ClassExpression':
          return classMembers(node, marks);
        case 'ObjectExpression':
          for (const property of node.properties) {
            if (property.type === 'SpreadElement') {
              if (property.argument.type === 'Identifier')
                use(property.argument.name);
              continue;
            }
            at(property.start);
            marks.value(property.value);
          }
      }
    },
  };
  return marks;
};

const typeNameOf = (node: Node): string | undefined => {
  const name =
    node.type === 'TSTypeReference'
      ? node.typeName
      : node.type === 'TSTypeQuery'
        ? node.exprName
        : node.type === 'TSInterfaceHeritage' ||
            node.type === 'TSClassImplements'
          ? node.expression
          : undefined;
  return leftmost(name);
};

const leftmost = (name: unknown): string | undefined => {
  if (!isNode(name)) return undefined;
  if (name.type === 'Identifier') return String(name.name);
  if (name.type === 'TSQualifiedName' || name.type === 'MemberExpression')
    return leftmost(name.left ?? name.object);
  return undefined;
};

interface Node {
  readonly type: string;
  readonly start: number;
  readonly [key: string]: unknown;
}

const isNode = (value: unknown): value is Node =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Node).type === 'string';

const nameOf = (node: { readonly type: string }): string =>
  'name' in node
    ? String(node.name)
    : String((node as { value?: unknown }).value);

const namesOf = (declaration: Declaration | Statement): readonly string[] => {
  switch (declaration.type) {
    case 'VariableDeclaration':
      return declaration.declarations.flatMap(({ id }) => bound(id));
    case 'FunctionDeclaration':
    case 'TSDeclareFunction':
    case 'ClassDeclaration':
    case 'TSInterfaceDeclaration':
    case 'TSTypeAliasDeclaration':
    case 'TSEnumDeclaration':
      return declaration.id ? [declaration.id.name] : [];
    case 'TSModuleDeclaration':
      return declaration.id.type === 'Identifier' ? [declaration.id.name] : [];
    default:
      return [];
  }
};

const bound = (pattern: BindingPattern): readonly string[] => {
  switch (pattern.type) {
    case 'Identifier':
      return [pattern.name];
    case 'AssignmentPattern':
      return bound(pattern.left);
    case 'ArrayPattern':
      return pattern.elements.flatMap((element) =>
        element === null
          ? []
          : bound(element.type === 'RestElement' ? element.argument : element),
      );
    case 'ObjectPattern':
      return pattern.properties.flatMap((property) =>
        bound(
          property.type === 'RestElement' ? property.argument : property.value,
        ),
      );
  }
};

const declarationMembers = (
  declaration: Declaration | Statement,
  marks: Marks,
): void => {
  switch (declaration.type) {
    case 'FunctionDeclaration':
    case 'TSDeclareFunction':
      return callable(declaration, marks);
    case 'ClassDeclaration':
      return classMembers(declaration, marks);
    case 'TSInterfaceDeclaration':
      marks.type(declaration.extends);
      return marks.type(declaration.body);
    case 'TSTypeAliasDeclaration':
      return marks.type(declaration.typeAnnotation);
    case 'TSEnumDeclaration':
      for (const member of declaration.body.members) marks.at(member.start);
      return;
    case 'TSModuleDeclaration':
      for (const statement of declaration.body?.body ?? [])
        if (
          statement.type === 'ExportNamedDeclaration' &&
          statement.declaration
        ) {
          marks.at(statement.start);
          declarationMembers(statement.declaration, marks);
        }
  }
};

const callable = (
  {
    params,
    returnType,
  }: { readonly params: unknown; readonly returnType?: unknown },
  marks: Marks,
): void => {
  for (const param of [params].flat()) parameterType(param, marks);
  marks.type(returnType);
};

const parameterType = (param: unknown, marks: Marks): void => {
  if (!isNode(param)) return;
  marks.type(param.typeAnnotation);
  parameterType(param.left, marks);
};

const classMembers = (
  { body, superClass, superTypeArguments, implements: implemented }: Class,
  marks: Marks,
): void => {
  if (superClass?.type === 'CallExpression') marks.value(superClass);
  marks.type(superTypeArguments);
  marks.type(implemented);
  for (const member of body.body) {
    if (
      member.type === 'StaticBlock' ||
      ('accessibility' in member && member.accessibility === 'private') ||
      ('key' in member && member.key.type === 'PrivateIdentifier')
    )
      continue;
    marks.at(member.start);
    if ('typeAnnotation' in member) marks.type(member.typeAnnotation);
    if (!('value' in member) || !member.value) continue;
    marks.value(member.value as Expression);
    if (member.type === 'MethodDefinition' && member.kind === 'constructor')
      for (const param of member.value.params)
        if (
          param.type === 'TSParameterProperty' &&
          param.accessibility !== 'private'
        )
          marks.at(param.start);
  }
};
