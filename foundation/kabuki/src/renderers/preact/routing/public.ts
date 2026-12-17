import { Router as Routing } from '../../../shared/routing/public.ts';
import { useBlocker, useRouter } from './hooks.ts';
import { Link } from './link.tsx';
import { mount } from './mount.tsx';
import { Outlet } from './outlet.tsx';

/** The app's Routes, the Router that moves through them, and how Preact draws them. */
export const Router = {
  ...Routing,
  /** Joins the Routes to Actors and Views: the Router's View, to draw or make into an app. */
  mount,
  /** Where a View draws the Route under its own. */
  Outlet,
  /** A link to a Route. */
  Link,
  /** The Router, for a component: the current Route, `navigating`, and moves. */
  useRouter,
  /** Stops a move, Back included, until the user says. */
  useBlocker,
};
