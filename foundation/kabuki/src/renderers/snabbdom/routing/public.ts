import { Router as Routing } from '../../../shared/routing/public.ts';
import { link } from './link.ts';
import { mount } from './mount.ts';
import { outlet } from './outlet.ts';
import { blocker, state } from './readers.ts';

/** The app's Routes, the Router that moves through them, and how Snabbdom draws them. */
export const Router = {
  ...Routing,
  /** Joins the Routes to Actors and Views: the Router's View, to draw or make into an app. */
  mount,
  /** Where a View draws the Route under its own. */
  outlet,
  /** A link to a Route. */
  link,
  /** The Router, for a View: the current Route, `navigating`, and moves. */
  state,
  /** Stops a move, Back included, until the user says. */
  blocker,
};
