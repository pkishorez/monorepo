import { describe } from 'vitest';
import type { RendererUnderTest } from './renderer.ts';
import { appSuite } from './suites/app.ts';
import { pwaSuite } from './suites/pwa.ts';
import { routingSuite } from './suites/routing.ts';
import { startSuite } from './suites/start.ts';
import { viewSuite } from './suites/view.ts';

export const conformance = <Node>(renderer: RendererUnderTest<Node>): void => {
  describe(`${renderer.name} draws Views`, () => viewSuite(renderer));
  describe(`${renderer.name} runs an app`, () => appSuite(renderer));
  describe(`${renderer.name} draws Routes`, () => routingSuite(renderer));
  describe(`${renderer.name} draws pages`, () => startSuite(renderer));
  describe(`${renderer.name} draws the PWA`, () => pwaSuite(renderer));
};
