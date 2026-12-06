// The lint rules for Piccaso's conventions that oxlint has no native rule
// for. oxlintrc.json loads them through `jsPlugins`, as `piccaso/<name>`.
//
// Before you add a rule, check that oxlint has no native one. List the native
// rules with `pnpm exec oxlint --rules -f json`, because plain `--rules` prints
// nothing.
import { noBarrelImports } from './no-barrel-imports.mjs';
import { oneComponentPerFile } from './one-component.mjs';

const HEX_COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z])/i;

const CLASS_HELPERS = new Set(['cn', 'tv']);

function isStylingAttribute(node) {
  if (node.name.type !== 'JSXIdentifier') return false;
  const { name } = node.name;
  return name === 'style' || name === 'className' || name.endsWith('ClassName');
}

function isClassHelperCall(node) {
  return (
    node.callee.type === 'Identifier' && CLASS_HELPERS.has(node.callee.name)
  );
}

const noHexColors = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Styling uses theme tokens, not hex colours, in className, style and class helpers.',
    },
  },
  create(context) {
    let depth = 0;
    const report = (node, text) => {
      if (depth > 0 && HEX_COLOR.test(text)) {
        context.report({
          node,
          message: `Hex colour in styling. Use a theme token instead of \`${HEX_COLOR.exec(text)[0]}\`.`,
        });
      }
    };
    return {
      JSXAttribute(node) {
        if (isStylingAttribute(node)) depth++;
      },
      'JSXAttribute:exit'(node) {
        if (isStylingAttribute(node)) depth--;
      },
      CallExpression(node) {
        if (isClassHelperCall(node)) depth++;
      },
      'CallExpression:exit'(node) {
        if (isClassHelperCall(node)) depth--;
      },
      Literal(node) {
        if (typeof node.value === 'string') report(node, node.value);
      },
      TemplateElement(node) {
        report(node, node.value.raw);
      },
    };
  },
};

const EFFECT_HOOKS = new Set(['useEffect', 'useLayoutEffect']);
const DISABLE_DIRECTIVE =
  /^\s*(eslint|oxlint)-disable\S*\s.*piccaso\/no-effect/;

const noEffect = {
  meta: {
    type: 'suggestion',
    messages: {
      banned:
        '{{name}} is banned. Derive it during render, do it in the event handler, fetch with React Query, or use a ui/hooks primitive. ' +
        'See the no-use-effect skill.',
      disabled:
        'piccaso/no-effect cannot be disabled. If none of the no-use-effect skill fits, add a primitive to packages/ui/hooks.',
    },
  },
  create(context) {
    const report = (node, name) =>
      context.report({ node, messageId: 'banned', data: { name } });
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (DISABLE_DIRECTIVE.test(comment.value)) {
            context.report({ node: comment, messageId: 'disabled' });
          }
        }
      },
      ImportDeclaration(node) {
        if (node.source.value !== 'react') return;
        for (const specifier of node.specifiers) {
          const [variable] = context.sourceCode.getDeclaredVariables(specifier);
          for (const { identifier } of variable.references) {
            if (specifier.type === 'ImportSpecifier') {
              if (EFFECT_HOOKS.has(specifier.imported.name)) {
                report(identifier, specifier.imported.name);
              }
              continue;
            }
            const member = identifier.parent;
            if (
              member.type === 'MemberExpression' &&
              member.object === identifier &&
              !member.computed &&
              EFFECT_HOOKS.has(member.property.name)
            ) {
              report(member, member.property.name);
            }
          }
        }
      },
    };
  },
};

// Bans `x as unknown as T` and `x as any as T`. The hop through `unknown` or
// `any` lets any value pass as any type, so the compiler checks nothing. A
// partial mock in a test is the one design exclusion, which is why
// oxlintrc.json turns the rule off for test files.
const ESCAPE_TYPES = new Set(['TSUnknownKeyword', 'TSAnyKeyword']);
const ASSERTIONS = new Set(['TSAsExpression', 'TSTypeAssertion']);

const noDoubleCast = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'No `as unknown as T` or `as any as T`. Fix the type at its source.',
    },
  },
  create(context) {
    const check = (node) => {
      const inner = node.expression;
      if (
        ASSERTIONS.has(inner.type) &&
        ESCAPE_TYPES.has(inner.typeAnnotation.type)
      ) {
        const escape =
          inner.typeAnnotation.type === 'TSAnyKeyword' ? 'any' : 'unknown';
        context.report({
          node,
          message: `Double cast through \`${escape}\`. Fix the type at its source. Parse external data at the boundary, or depend on a narrower type.`,
        });
      }
    };
    return { TSAsExpression: check, TSTypeAssertion: check };
  },
};

export default {
  meta: { name: 'piccaso' },
  rules: {
    'no-barrel-imports': noBarrelImports,
    'no-double-cast': noDoubleCast,
    'no-effect': noEffect,
    'no-hex-colors': noHexColors,
    'one-component-per-file': oneComponentPerFile,
  },
};
