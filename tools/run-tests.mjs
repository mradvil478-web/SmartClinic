#!/usr/bin/env node
/**
 * Lance la suite de logique (tools/*_test.ts) sans navigateur : c'est elle qui doit rester verte
 * en intégration continue. Les scripts .mjs pilotés par Puppeteer sont hors de ce périmètre,
 * faute de Chromium dans la CI.
 */
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const files = readdirSync(new URL('./', import.meta.url))
  .filter((name) => name.endsWith('_test.ts'))
  .sort();

if (files.length === 0) {
  console.error('Aucun test trouvé dans tools/.');
  process.exit(1);
}

const failures = [];
for (const file of files) {
  const started = Date.now();
  const result = spawnSync(process.execPath, ['--import', 'tsx', `tools/${file}`], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  });
  const elapsed = Date.now() - started;
  if (result.status === 0) {
    console.log(`ok   ${file} (${elapsed} ms)`);
  } else {
    failures.push(file);
    console.error(`FAIL ${file} (${elapsed} ms)`);
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
    if (output) console.error(output.split('\n').slice(0, 12).join('\n'));
  }
}

console.log(`\n${files.length - failures.length}/${files.length} tests de logique réussis`);
if (failures.length > 0) {
  console.error(`Échecs : ${failures.join(', ')}`);
  process.exit(1);
}
