import { Actor } from '@kestack/kabuki';
import { Router } from '@kestack/kabuki/react/routing';
import { View } from '@kestack/kabuki/react';
import { Landing } from './landing/landing.tsx';

const Kabuki = Actor.define('Kabuki', {}).build({});

export const KabukiView = View.make(Kabuki, () => (
  <Router.Outlet fallback={<Landing />} />
));
