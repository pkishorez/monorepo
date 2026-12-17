import { Actor } from '@kestack/kabuki';
import { Router } from '@kestack/kabuki/react/routing';
import { View } from '@kestack/kabuki/react';
import { Landing } from './landing/landing.tsx';

const StdToolkit = Actor.define('StdToolkit', {}).build({});

export const StdToolkitView = View.make(StdToolkit, () => (
  <Router.Outlet fallback={<Landing />} />
));
