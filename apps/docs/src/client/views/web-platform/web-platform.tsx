import { Actor } from '@kestack/kabuki';
import { Router } from '@kestack/kabuki/next/routing';
import { View } from '@kestack/kabuki/react';
import { Landing } from './landing/landing.tsx';

const WebPlatform = Actor.define('WebPlatform', {}).build({});

export const WebPlatformView = View.make(WebPlatform, () => (
  <Router.Outlet fallback={<Landing />} />
));
