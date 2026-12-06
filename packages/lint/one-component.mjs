import { readFileSync } from 'node:fs';
import { sep } from 'node:path';

const UI_COMPONENTS = `${sep}packages${sep}ui${sep}components${sep}`;
const PASCAL_CASE = /^[A-Z][A-Za-z0-9]*$/;
const WRAPPERS = new Set(['memo', 'forwardRef']);
const CLASS_BASES = new Set(['Component', 'PureComponent']);
const FUNCTIONS = new Set(['ArrowFunctionExpression', 'FunctionExpression']);

const nameOf = (node) =>
  node?.type === 'Identifier'
    ? node.name
    : node?.type === 'MemberExpression'
      ? node.property.name
      : null;

// `memo(function X() {})` and `forwardRef((props, ref) => ...)` wrap the
// component function.
function componentFunction(init) {
  if (FUNCTIONS.has(init?.type)) return init;
  if (init?.type === 'CallExpression' && WRAPPERS.has(nameOf(init.callee)))
    return componentFunction(init.arguments[0]);
  return null;
}

function* declarations(program) {
  for (const statement of program.body) {
    const node =
      statement.type === 'ExportNamedDeclaration' ||
      statement.type === 'ExportDefaultDeclaration'
        ? statement.declaration
        : statement;
    if (node?.type === 'FunctionDeclaration' && node.id)
      yield { name: node.id.name, node, mustRenderJsx: true };
    else if (
      node?.type === 'ClassDeclaration' &&
      node.id &&
      CLASS_BASES.has(nameOf(node.superClass))
    )
      yield { name: node.id.name, node, mustRenderJsx: false };
    else if (node?.type === 'VariableDeclaration')
      for (const { id, init } of node.declarations) {
        const fn = componentFunction(init);
        if (id.type === 'Identifier' && fn)
          yield { name: id.name, node: fn, mustRenderJsx: true };
      }
  }
}

// A compound family that one INDEX.md bullet lists, as
// `Name / NamePart / ...`, may share a file. Each name maps to its bullet's first.
const familyCache = new Map();
function familiesFor(filename) {
  const index = `${filename.slice(0, filename.indexOf(UI_COMPONENTS) + UI_COMPONENTS.length)}INDEX.md`;
  if (!familyCache.has(index)) {
    const families = new Map();
    for (const [, bold] of readFileSync(index, 'utf8').matchAll(
      /^\s*-\s*\*\*([^*]+)\*\*/gm,
    )) {
      const names = bold.replace(/\.$/, '').split(' / ');
      for (const name of names) families.set(name, names[0]);
    }
    familyCache.set(index, families);
  }
  return familyCache.get(index);
}

export const oneComponentPerFile = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'One React component per file. A compound family listed in packages/ui/components/INDEX.md may share one.',
    },
    schema: [
      {
        type: 'object',
        properties: { max: { type: 'integer', minimum: 1 } },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const max = context.options[0]?.max ?? 1;
    const candidates = new Map();
    const rendering = new Set();
    const markRenderer = (node) => {
      for (let at = node.parent; at; at = at.parent)
        if (candidates.has(at)) rendering.add(at);
    };
    return {
      Program(program) {
        for (const candidate of declarations(program))
          if (PASCAL_CASE.test(candidate.name))
            candidates.set(candidate.node, candidate);
      },
      JSXElement: markRenderer,
      JSXFragment: markRenderer,
      'Program:exit'() {
        const components = [...candidates.values()].filter(
          ({ node, mustRenderJsx }) => !mustRenderJsx || rendering.has(node),
        );
        const families = context.filename.includes(UI_COMPONENTS)
          ? familiesFor(context.filename)
          : new Map();
        const units = new Map();
        for (const component of components) {
          const unit = families.get(component.name) ?? component.name;
          if (!units.has(unit)) units.set(unit, component);
        }
        if (units.size <= max) return;
        context.report({
          node: [...units.values()][max].node,
          message: `This file holds too many React components (${units.size}). Maximum allowed is ${max}. Move each component into its own file named after it.`,
        });
      },
    };
  },
};
