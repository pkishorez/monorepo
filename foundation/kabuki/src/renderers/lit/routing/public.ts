import { Router as Routing } from '../../../shared/routing/public.ts';
import { blocker } from './blocker.ts';
import { state } from './frame.ts';
import { link } from './link.ts';
import { mount } from './mount.ts';
import { outlet } from './outlet.ts';

/** The app's Routes, the Router that moves through them, and how lit draws them. */
export const Router = {
  ...Routing,
  /** Joins the Routes to Actors and Views: the Router's View, to draw or make into an app. */
  mount,
  /** Where a View draws the Route under its own. */
  outlet,
  /** A link to a Route: the `href` of an `<a>`. */
  link,
  /** The Router, for a View: the current Route, `navigating`, and moves. */
  state,
  /** Stops a move, Back included, until the user says. */
  blocker,
};
