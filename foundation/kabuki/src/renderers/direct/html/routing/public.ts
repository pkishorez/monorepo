import { Router as Routing } from '../../../../shared/routing/public.ts';
import { blocker } from './blocker.ts';
import { state } from './frame.ts';
import { link } from './link.ts';
import { mount } from './mount.ts';
import { outlet } from './outlet.ts';
export const Router = { ...Routing, mount, link, outlet, state, blocker };
