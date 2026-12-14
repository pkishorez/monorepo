import { Actor } from '@kestack/kabuki';
import { Router } from '@kestack/kabuki/next/routing';
import { View } from '@kestack/kabuki/react';
import { Landing } from './landing/index.ts';

const Dune = Actor.define('Dune', {}).build({});

export const DuneView = View.make(Dune, () => (
  <Router.Outlet fallback={<Landing />} />
));
