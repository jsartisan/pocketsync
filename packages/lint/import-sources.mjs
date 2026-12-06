/** Visitors that call `check(node, specifier)` for each static or dynamic import and re-export. */
export function importSources(check) {
  const visit = (node) => {
    if (
      node.source?.type === 'Literal' &&
      typeof node.source.value === 'string'
    )
      check(node.source, node.source.value);
  };
  return {
    ImportDeclaration: visit,
    ExportNamedDeclaration: visit,
    ExportAllDeclaration: visit,
    ImportExpression: visit,
  };
}
