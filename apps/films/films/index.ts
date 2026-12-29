import type { Film } from '@kestack/film-toolkit';
import blocks from './blocks.ts';
import camera from './camera.ts';
import colours from './colours.ts';
import whatIsAnEffect from './demos/what-is-an-effect.ts';
import whatIsRpcToolkit from './demos/what-is-rpc-toolkit.ts';
import connect from './launch/connect.ts';
import howItWorks from './launch/how-it-works/film.ts';
import leaveTheDesk from './launch/leave-the-desk/film.ts';
import makeItYours from './launch/make-it-yours/film.ts';
import moves from './moves.ts';
import { STORIES } from './stories/index.ts';
import webPage from './web-page.ts';

/** What films are made of, one thing at a time. */
export const BASICS: Readonly<Record<string, Film>> = {
  blocks,
  moves,
  camera,
  colours,
  'web-page': webPage,
};

/** Films that teach something. */
export const DEMOS: Readonly<Record<string, Film>> = {
  'what-is-an-effect': whatIsAnEffect,
  'what-is-rpc-toolkit': whatIsRpcToolkit,
};

/** Films that show a product to the world. */
export const LAUNCHES: Readonly<Record<string, Film>> = {
  connect,
  'leave-the-desk': leaveTheDesk,
  'how-it-works': howItWorks,
  'make-it-yours': makeItYours,
};

/** Every film, by the name of its file. */
export const FILMS: Readonly<Record<string, Film>> = {
  ...BASICS,
  ...DEMOS,
  ...STORIES,
  ...LAUNCHES,
};
