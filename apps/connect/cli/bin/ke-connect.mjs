#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { register } from 'node:module';

const source = new URL('../src/main.ts', import.meta.url);

if (existsSync(source)) {
  const { register: registerTs } = await import('tsx/esm/api');
  register('./source.js', import.meta.url);
  registerTs();
  const { main } = await import(source.href);
  main();
} else {
  const { launch } = await import('../src/launcher/index.mjs');
  const { defaults } = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
  );
  process.exitCode = await launch({ argv: process.argv.slice(2), defaults });
}
