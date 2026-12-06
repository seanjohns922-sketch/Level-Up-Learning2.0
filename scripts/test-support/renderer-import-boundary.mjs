import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

export function assertFocusedRendererImports(entry) {
  // Prevent a static dependency from pulling the full renderer into this entry again.
  const pending = [[entry]];
  const visited = new Set();
  while (pending.length) {
    const chain = pending.shift();
    const file = chain.at(-1);
    assert.notEqual(file, 'components/TaskRenderer.tsx', chain.join(' -> '));
    if (visited.has(file)) continue;
    visited.add(file);
    if (!/\.tsx?$/.test(file)) continue;
    const tree = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    for (const declaration of tree.statements.filter(ts.isImportDeclaration)) {
      const clause = declaration.importClause;
      if (clause?.isTypeOnly) continue;
      if (!clause?.name && clause?.namedBindings?.elements?.length && clause.namedBindings.elements.every(binding => binding.isTypeOnly)) continue;
      const specifier = declaration.moduleSpecifier.text;
      if (!specifier.startsWith('@/') && !specifier.startsWith('.')) continue;
      const base = specifier.startsWith('@/') ? specifier.slice(2) : path.join(path.dirname(file), specifier);
      const target = ['', '.ts', '.tsx', '.json', '/index.ts', '/index.tsx'].map(extension => base + extension).find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
      if (target) pending.push([...chain, target]);
    }
  }
  console.log('PASS focused entry static dependency boundary: no full TaskRenderer import. Dynamic imports and transfer size require separate build checks.');

}
