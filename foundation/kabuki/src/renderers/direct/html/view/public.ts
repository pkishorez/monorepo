import { app, mount } from './app.ts';
import { make } from './view.ts';
export { html } from './html.ts';
export { Kabuki } from './app.ts';
export { isLive, readChild, readChildren } from '../../shared/index.ts';
export const Html = { make, app, mount };
export const View = Html;
