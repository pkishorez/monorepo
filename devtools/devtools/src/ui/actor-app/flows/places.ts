import { Act, Flow, Locator } from '@kestack/kabuki/fake';
import type { AnyActor } from '@kestack/kabuki/types';
import { SessionFlows } from '../children/shared/actor-session-flows/index.js';
import { App } from '../index.js';
import { AppBrowser } from '../../workbench/actor-project/children/actor-worktree/children/actor-app-browser/index.js';
import { AppInstance } from '../../workbench/actor-project/children/actor-worktree/children/actor-app-instance/index.js';
import { Scenario } from '../../workbench/actor-project/children/actor-worktree/children/actor-tests/children/actor-scenario/index.js';
import { Tests } from '../../workbench/actor-project/children/actor-worktree/children/actor-tests/index.js';
import { Worktree } from '../../workbench/actor-project/children/actor-worktree/index.js';
import { Project } from '../../workbench/actor-project/index.js';

const { role } = Locator;

export const button = (name: string) => role('button', { name });

export const link = (name: string) => role('link', { name });

export const press = (name: string) => Act.click(button(name));

export const follow = (name: string) => Act.click(link(name));

export const pick = (menu: string, item: string) => [
  press(menu),
  Act.click(role('menuitem', { name: item })),
];

const PAGES = [
  'KabukiApp',
  'Workbench',
  'Worktree',
  'Tests',
  'Scenario',
  'Instance',
  'Browser',
  'Kabuki',
];

const page = (actor: AnyActor, name: string) =>
  Flow.place(actor, name, ({ children }) =>
    PAGES.every(
      (route) =>
        (children as Readonly<Record<string, unknown>>)[route] === undefined,
    ),
  );

export const home = page(App, 'Home');

export const flowsPage = page(SessionFlows, 'the flows of an app');

export const cartFlow = button('Fills the cart');

export const project = page(Project, 'the page of a project');

export const worktree = page(Worktree, 'the page of a worktree');

export const instance = page(AppInstance, 'the page of an app');

export const browser = page(AppBrowser, 'the page of a browser');

export const tests = page(Tests, 'the tests');

export const scenario = page(Scenario, 'the page of a test');
