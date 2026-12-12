#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { register } from 'node:module';

const source = new URL('../src/main.ts', import.meta.url);

if (existsSync(source)) {
  const { register: registerTs } = await import('tsx/esm/api');
  register('./source.js', import.meta.url);
  registerTs();
  const { main } = await import(source.href);
  main();
} else {
  const { main } = await import('../dist/main.js');
  main();
}
