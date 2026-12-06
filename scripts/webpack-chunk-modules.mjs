// Inspect trusted local build output without evaluating webpack module factories.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export function inspectChunkModules(source, filename = 'chunk.js') {
  const tree = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  if (tree.parseDiagnostics.length) throw new Error(`Cannot parse ${filename}`);
  const modules = [];
  function visit(node) {
    // Next webpack chunks register [chunkIds, { moduleId: factory }, ...].
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'push') {
      const payload = node.arguments[0];
      if (payload && ts.isArrayLiteralExpression(payload) &&
          ts.isArrayLiteralExpression(payload.elements[0]) &&
          payload.elements[1] && ts.isObjectLiteralExpression(payload.elements[1])) {
        for (const property of payload.elements[1].properties) {
          if (!ts.isPropertyAssignment(property) ||
              !(ts.isArrowFunction(property.initializer) || ts.isFunctionExpression(property.initializer))) continue;
          const name = property.name;
          if (!(ts.isNumericLiteral(name) || ts.isStringLiteral(name) || ts.isIdentifier(name))) continue;
          modules.push({
            id: name.text,
            bytes: Buffer.byteLength(source.slice(property.getStart(tree), property.end)),
          });
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  if (!modules.length) throw new Error(`No webpack module factories found in ${filename}`);
  return {
    file: filename,
    bytes: Buffer.byteLength(source),
    moduleCount: modules.length,
    modules: modules.sort((a, b) => b.bytes - a.bytes),
    note: 'Raw module-property bytes from parsed local webpack registration objects. No code is executed. Module IDs are build-specific; bytes exclude chunk wrappers and do not estimate compressed contribution or browser latency.',
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2);
  if (!files.length) throw new Error('Pass one or more local webpack chunk paths');
  console.log(JSON.stringify(files.map(file => inspectChunkModules(fs.readFileSync(file, 'utf8'), file)), null, 2));
}
