import { Context, Effect, Layer, Schema } from 'effect';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { View } from '../../react/index.ts';
import { Navigation, Page, Router } from '../index.ts';
import type { Types } from '../../core/actor/index.ts';
import { Stopped } from '../../core/runtime/index.ts';
import type { LiveInstance } from '../../core/runtime/index.ts';
import { tagsOf } from '../route/index.ts';
import type { PageFailure, RedirectTo } from '../page/index.ts';

/*
 * The Routes, read down from the root page: values, URLs both ways,
 * Metadata, places, the typing of the Loaders, and the names of the builds.
 */

const Invoices = Page.define({
  path: '/invoices',
  metadata: { title: 'Invoices' },
});
const Billing = Page.define({
  path: '/billing',
  metadata: { title: 'Billing' },
  pages: { Invoices },
});
const Settings = Page.define({ path: '/settings', pages: { Billing } });
const Member = Page.define({
  path: '/:name',
  params: { name: Schema.String },
});
const Teams = Page.define({
  path: '/teams/:team',
  params: { team: Schema.String },
  pages: { Member },
});
const Project = Page.define({
  path: '/:id',
  params: { id: Schema.FiniteFromString },
  metadata: ({ id }) => ({ title: `Project ${id}` }),
});
const Projects = Page.define({
  path: '/projects',
  query: { q: Schema.optionalKey(Schema.String) },
  metadata: { title: 'Projects' },
  pages: { Project },
});
const Dashboard = Page.define({
  path: '/',
  metadata: { title: 'Dashboard' },
});
const App = Page.define({
  pages: { Dashboard, Projects, Teams, Settings },
});

const Routes = Router.define(App, {
  redirect: { '/account': (r) => r.Settings() },
});

describe('a place', () => {
  it('is a tagged value per level', () => {
    expect(Routes.Settings.Billing.Invoices()).toEqual({
      _tag: 'Settings',
      page: { _tag: 'Billing', page: { _tag: 'Invoices' } },
    });
  });

  it('a page with pages is a place on its own too', () => {
    expect(Routes.Settings.Billing()).toEqual({
      _tag: 'Settings',
      page: { _tag: 'Billing' },
    });
  });

  it("takes its own params and its ancestors'", () => {
    expect(Routes.Teams.Member({ team: 'core', name: 'ada' })).toEqual({
      _tag: 'Teams',
      team: 'core',
      page: { _tag: 'Member', name: 'ada' },
    });
  });

  it('is checked by type', () => {
    const typed = () => {
      // @ts-expect-error id must be a number
      Routes.Projects.Project({ id: 'x' });
      // @ts-expect-error id is required
      Routes.Projects.Project();
      // @ts-expect-error a place that is not in the tree
      Routes.Projects.Nowhere();
    };
    expect(typed).toBeTypeOf('function');
  });

  it('is drawn by a build named after its key, the root by `App`', () => {
    const ProjectLive = Project.build();
    const ProjectsLive = Projects.build({
      pages: { Project: ProjectLive },
    });
    const BillingLive = Billing.build({
      pages: { Invoices: Invoices.build() },
    });
    const AppLive = App.build({
      pages: {
        Dashboard: Dashboard.build(),
        Projects: ProjectsLive,
        Teams: Teams.build({ pages: { Member: Member.build() } }),
        Settings: Settings.build({ pages: { Billing: BillingLive } }),
      },
    });
    expect(ProjectLive.name).toBe('Project');
    expect(ProjectsLive.name).toBe('Projects');
    expect(BillingLive.pages.Invoices.name).toBe('Invoices');
    // The root has no key: the Router names it once it is given its View.
    expect(AppLive.name).toBe('Page');
    Router.view(
      Routes,
      View.make(AppLive, () => null),
    );
    expect(AppLive.name).toBe('App');
  });
});

describe('a URL read as a Route', () => {
  const read = (url: string) => Routes.read(url).route;

  it('three levels deep, with or without a trailing slash or a doubled one', () => {
    const invoices = Routes.Settings.Billing.Invoices();
    expect(read('/settings/billing/invoices')).toEqual(invoices);
    expect(read('/settings/billing/invoices/')).toEqual(invoices);
    expect(read('/settings//billing/invoices')).toEqual(invoices);
  });

  it('ends at a page with pages when the URL does', () => {
    expect(read('/settings')).toEqual(Routes.Settings());
    expect(read('/settings/billing')).toEqual(Routes.Settings.Billing());
  });

  it('params on a page with pages', () => {
    expect(read('/teams/core/ada')).toEqual(
      Routes.Teams.Member({ team: 'core', name: 'ada' }),
    );
  });

  it('the query, none, and one on a page with pages', () => {
    expect(read('/projects?q=ann')).toEqual(Routes.Projects({ q: 'ann' }));
    expect(read('/projects')).toEqual(Routes.Projects());
    expect(read('/projects?q=a+b')).toEqual(Routes.Projects({ q: 'a b' }));
    expect(read('/projects/4?q=x')).toEqual(
      Routes.Projects.Project({ q: 'x', id: 4 }),
    );
  });

  it('percent-encoded segments, and unicode', () => {
    expect(read('/teams/caf%C3%A9/a%2Fb')).toEqual(
      Routes.Teams.Member({ team: 'café', name: 'a/b' }),
    );
  });

  it('a malformed segment, a param that does not decode, and nowhere are not found', () => {
    expect(read('/teams/%E0%A4%A')).toEqual({
      _tag: 'NotFound',
      path: '/teams/%E0%A4%A',
    });
    expect(read('/projects/abc')).toEqual({
      _tag: 'NotFound',
      path: '/projects/abc',
    });
    expect(read('/nowhere')).toEqual({ _tag: 'NotFound', path: '/nowhere' });
  });

  it('a redirect names the Route that replaces it', () => {
    expect(Routes.read('/account')).toEqual({
      _tag: 'Redirect',
      route: Routes.Settings(),
    });
  });
});

describe('a Route written as a URL', () => {
  it('reads back as itself', () => {
    for (const route of [
      Routes.Dashboard(),
      Routes.Projects({ q: 'a b&c/d' }),
      Routes.Projects(),
      Routes.Projects.Project({ id: 7 }),
      Routes.Teams.Member({ team: 'café', name: 'a/b' }),
      Routes.Settings.Billing.Invoices(),
    ])
      expect(Routes.read(Routes.path(route)).route).toEqual(route);
  });

  it('keeps an @ in a segment as written', () => {
    const route = Routes.Teams.Member({ team: 'a b', name: '@ada' });
    expect(Routes.path(route)).toBe('/teams/a%20b/@ada');
    expect(Routes.read('/teams/a%20b/@ada').route).toEqual(route);
  });

  it('is the one way to write a place: a non-canonical URL reads as the same Route', () => {
    const route = Routes.read('/projects/01/').route;
    expect(Routes.path(route)).toBe('/projects/1');
  });
});

describe('the paths', () => {
  it('are printed as written from the root', () => {
    expect(Routes.paths()).toEqual({
      Dashboard: '/',
      Projects: '/projects',
      'Projects.Project': '/projects/:id',
      Teams: '/teams/:team',
      'Teams.Member': '/teams/:team/:name',
      Settings: '/settings',
      'Settings.Billing': '/settings/billing',
      'Settings.Billing.Invoices': '/settings/billing/invoices',
    });
  });

  it('may not clash: two places at one path are refused', () => {
    const A = Page.define({
      path: '/x/:id',
      params: { id: Schema.String },
    });
    const B = Page.define({
      path: '/x/:name',
      params: { name: Schema.String },
    });
    const Root = Page.define({ pages: { A, B } });
    expect(() => Router.define(Root)).toThrow(/A and B are both at \/x\/:name/);
  });
});

describe('the Metadata', () => {
  it('is the deepest that says anything', () => {
    expect(Routes.metadata(Routes.Settings.Billing.Invoices())).toEqual({
      title: 'Invoices',
    });
    expect(Routes.metadata(Routes.Settings.Billing())).toEqual({
      title: 'Billing',
    });
  });

  it('can be worked out from params, and from a URL, as a server does', () => {
    expect(Routes.metadata('/projects/42')).toEqual({ title: 'Project 42' });
  });
});

// Data, Render Modes, Loaders ------------------------------------------------------

const Post = Schema.Struct({ title: Schema.String });
const About = Page.define({
  path: '/about',
  metadata: {
    title: 'About',
    description: 'Who we are',
    canonical: 'https://acme.dev/about',
    openGraph: { title: 'About Acme', image: '/og.png' },
    robots: 'index',
  },
});
const BlogPost = Page.define({
  path: '/:slug',
  params: { slug: Schema.String },
  loader: Post,
  metadata: (_params, post) => ({
    title: post?.title ?? 'A post',
    ...(post ? { openGraph: { title: post.title } } : {}),
  }),
});
const Blog = Page.define({
  path: '/blog',
  loader: Schema.Array(Post),
  metadata: { openGraph: { type: 'website', title: 'Blog' } },
  pages: { Post: BlogPost },
});
const AccountSettings = Page.define({ path: '/settings', loader: Post });
const Activity = Page.define({
  path: '/activity',
  render: 'client',
  query: { since: Schema.optionalKey(Schema.String) },
  loader: Post,
});
const Account = Page.define({
  path: '/account/:team',
  params: { team: Schema.String },
  render: 'dynamic',
  pages: { Settings: AccountSettings, Activity },
});
const SiteRoot = Page.define({ pages: { About, Blog, Account } });
const Site = Router.define(SiteRoot, {
  redirect: {
    '/posts/:slug': (r, { slug }) => r.Blog.Post({ slug }),
    '/teams/:team/settings': (r, { team }) => r.Account.Settings({ team }),
  },
});

describe('a place with data', () => {
  it("exposes its data's Schema", () => {
    expect(Site.Blog.loader).toBeDefined();
    expect(Site.Blog.Post.loader).toBe(Post);
    // @ts-expect-error a place with no data has no `loader`
    expect(Site.About.loader).toBeUndefined();
  });

  it('is listed with its dotted name, what its Loader is handed, and its Render Mode', () => {
    expect(
      Site.places(Site.Account.Activity({ team: 'core', since: 'mon' })).map(
        ({ name, params, render, input }) => ({
          name,
          params,
          render,
          input: input !== undefined,
        }),
      ),
    ).toEqual([
      {
        name: 'Account',
        params: { team: 'core' },
        render: 'dynamic',
        input: false,
      },
      {
        name: 'Account.Activity',
        params: { team: 'core', since: 'mon' },
        render: 'client',
        input: true,
      },
    ]);
    expect(Site.places('/nowhere')).toEqual([]);
    expect(Site.every.map((place) => [place.name, place.render])).toEqual([
      ['About', 'static'],
      ['Blog', 'static'],
      ['Blog.Post', 'static'],
      ['Account', 'dynamic'],
      ['Account.Settings', 'dynamic'],
      ['Account.Activity', 'client'],
    ]);
    const isPlace = Schema.is(Site.place);
    expect(isPlace('Account.Activity')).toBe(true);
    expect(isPlace('Account.Nowhere')).toBe(false);
  });

  it('is the same place, the same key, whatever its query', () => {
    const [, a] = Site.places(Site.Account.Activity({ team: 'core' }));
    const [, b] = Site.places(
      Site.Account.Activity({ team: 'core', since: 'mon' }),
    );
    expect(a!.key).toBe(b!.key);
  });
});

describe('a page built with `children` as a function', () => {
  it('is refused, never built without them', () => {
    const Old = Page.define({ path: '/old' });
    expect(() => Old.build({ children: (() => ({})) as never })).toThrow(
      "a page's `children` is an object of Children",
    );
  });
});

describe('a page with Operations', () => {
  it('carries them to its live Instance, typed', () => {
    const Asked = Page.define({
      path: '/asked',
      operations: { answer: { result: Schema.Number } },
    });
    const AskedLive = Asked.build({
      operations: { answer: () => Effect.succeed(42) },
    });
    expectTypeOf<
      LiveInstance<typeof AskedLive>['operations']['answer']
    >().returns.toEqualTypeOf<Effect.Effect<number, Stopped>>();
  });
});

/** No path listed: for a Loader whose paths a test never reads. */
const none = () => Effect.succeed([]);
/** A static place with params, as its Loader is written: the paths it is drawn at, and how one loads. */
const post = <A, E>(
  load: (params: { readonly slug: string }) => Effect.Effect<A, E>,
) => ({
  paths: none,
  load,
});

describe('the Loaders', () => {
  it('are typed from the Routes: one per place with data, and no other', () => {
    const loaders = Site.loaders({
      Blog: () => Effect.succeed([{ title: 'a' }]),
      'Blog.Post': {
        paths: () => Effect.succeed([{ slug: 'hello' }]),
        load: ({ slug }) =>
          slug === 'x'
            ? Effect.fail(Page.notFound())
            : Effect.succeed({ title: slug }),
      },
      'Account.Settings': ({ team }, request) =>
        Effect.succeed({ title: `${team} ${request.method}` }),
      // A Loader with no option of its own may be written `{ load }` too.
      'Account.Activity': {
        load: ({ since }, _request) =>
          since === undefined
            ? Effect.fail(Page.redirect(Site.About()))
            : Effect.succeed({ title: since }),
      },
    });
    expect(Object.keys(loaders)).toHaveLength(4);
    const typed = () => {
      // @ts-expect-error one is missing
      Site.loaders({
        Blog: () => Effect.succeed([]),
        'Blog.Post': post(() => Effect.succeed({ title: '' })),
        'Account.Settings': () => Effect.succeed({ title: '' }),
      });
      Site.loaders({
        Blog: () => Effect.succeed([]),
        'Blog.Post': post(() => Effect.succeed({ title: '' })),
        'Account.Settings': () => Effect.succeed({ title: '' }),
        'Account.Activity': () => Effect.succeed({ title: '' }),
        // @ts-expect-error a place with no data has no Loader
        About: () => Effect.succeed({}),
      });
      Site.loaders({
        // @ts-expect-error the data is a list of posts
        Blog: () => Effect.succeed({ title: '' }),
        'Blog.Post': post(() => Effect.succeed({ title: '' })),
        'Account.Settings': () => Effect.succeed({ title: '' }),
        'Account.Activity': () => Effect.succeed({ title: '' }),
      });
      Site.loaders({
        // @ts-expect-error a static place is not handed the request
        Blog: (_params: {}, _request: Request) => Effect.succeed([]),
        'Blog.Post': post(() => Effect.succeed({ title: '' })),
        'Account.Settings': () => Effect.succeed({ title: '' }),
        'Account.Activity': () => Effect.succeed({ title: '' }),
      });
      Site.loaders({
        Blog: () => Effect.succeed([]),
        'Blog.Post': {
          paths: none,
          // @ts-expect-error a Loader fails only as not found or a Redirect
          load: () => Effect.fail('nope'),
        },
        'Account.Settings': () => Effect.succeed({ title: '' }),
        'Account.Activity': () => Effect.succeed({ title: '' }),
      });
    };
    expect(typed).toBeTypeOf('function');
  });

  it('fail with errors their Schemas can carry over the wire', () => {
    const carried = (redirect: RedirectTo) =>
      Schema.decodeUnknownSync(Page.Redirect)(
        JSON.parse(
          JSON.stringify(Schema.encodeUnknownSync(Page.Redirect)(redirect)),
        ),
      );
    const decoded = carried(Page.redirect(Site.About()));
    expect(decoded).toBeInstanceOf(Page.Redirect);
    expect(decoded.route).toEqual(Site.About());
    expect(
      carried(Page.redirect(Site.About(), { permanent: true })).permanent,
    ).toBe(true);
    expect(carried(Page.redirect('https://example.com/a')).href).toBe(
      'https://example.com/a',
    );
  });

  it("Redirect only to the app's own Routes, or to a whole URL", () => {
    const Other = Router.define(
      Page.define({ pages: { Elsewhere: Page.define({ path: '/x' }) } }),
    );
    const typed = () => {
      Site.loaders({
        Blog: () => Effect.fail(Page.redirect('https://example.com/blog')),
        'Blog.Post': post(() =>
          Effect.fail(Page.redirect(Site.About(), { permanent: true })),
        ),
        'Account.Settings': () => Effect.succeed({ title: '' }),
        'Account.Activity': () => Effect.succeed({ title: '' }),
      });
      Site.loaders({
        Blog: () => Effect.succeed([]),
        'Blog.Post': {
          paths: none,
          // @ts-expect-error a Route of another app
          load: () => Effect.fail(Page.redirect(Other.Elsewhere())),
        },
        'Account.Settings': () => Effect.succeed({ title: '' }),
        'Account.Activity': () => Effect.succeed({ title: '' }),
      });
      // @ts-expect-error a path is a Route, or a whole URL
      Page.redirect('/about');
    };
    expect(typed).toBeTypeOf('function');
    expect(() => Page.redirect('javascript:alert(1)' as 'https://x')).toThrow(
      'http or https',
    );
  });
});

describe('a redirect with params', () => {
  it('names the Route that replaces it, from what its path holds', () => {
    expect(Site.read('/posts/hello')).toEqual({
      _tag: 'Redirect',
      route: Site.Blog.Post({ slug: 'hello' }),
    });
    expect(Site.read('/teams/core/settings').route).toEqual(
      Site.Account.Settings({ team: 'core' }),
    );
    expect(Site.read('/posts/hello/more').route._tag).toBe('NotFound');
  });
});

describe('the Metadata, in full', () => {
  it('merges field by field, Open Graph too, and is handed the data once there', () => {
    const route = Site.Blog.Post({ slug: 'hi' });
    expect(Site.metadata(route)).toEqual({
      title: 'A post',
      openGraph: { type: 'website', title: 'Blog' },
    });
    expect(Site.metadata(route, { 'Blog.Post': { title: 'Hi' } })).toEqual({
      title: 'Hi',
      openGraph: { type: 'website', title: 'Hi' },
    });
  });

  it('writes its tags, each marked, so only those are replaced', () => {
    expect(
      tagsOf(Site.metadata('/about')).map(({ attributes }) => attributes),
    ).toEqual([
      { name: 'description', content: 'Who we are', 'data-kabuki': '' },
      { name: 'robots', content: 'index', 'data-kabuki': '' },
      { rel: 'canonical', href: 'https://acme.dev/about', 'data-kabuki': '' },
      { property: 'og:title', content: 'About Acme', 'data-kabuki': '' },
      { property: 'og:image', content: '/og.png', 'data-kabuki': '' },
    ]);
  });
});

describe("the root's Metadata", () => {
  const Home = Page.define({ path: '/', metadata: { title: 'Home' } });
  const Plain = Page.define({ path: '/about' });
  const Rooted = Router.define(
    Page.define({
      metadata: { title: 'Site', description: 'A site' },
      pages: { Home, About: Plain },
    }),
    { notFound: { title: 'Not found', robots: 'noindex' } },
  );

  it('is under every place, field by field', () => {
    expect(Rooted.metadata('/')).toEqual({
      title: 'Home',
      description: 'A site',
    });
    expect(Rooted.metadata('/about')).toEqual({
      title: 'Site',
      description: 'A site',
    });
  });

  it("is under the not-found Route's", () => {
    expect(Rooted.metadata('/nowhere')).toEqual({
      title: 'Not found',
      description: 'A site',
      robots: 'noindex',
    });
  });

  it('is a root page with no data', () => {
    const Loaded = Page.define({ loader: Post });
    // @ts-expect-error the root page has no loader
    expect(() => Router.define(Loaded)).toThrow(/root page has no loader/);
  });
});

describe('the Stale time', () => {
  const Data = Schema.Struct({ n: Schema.Number });
  const Item = Page.define({
    path: '/:id',
    params: { id: Schema.String },
    loader: Data,
  });
  const Quick = Page.define({ path: '/quick', loader: Data, staleTime: 10 });
  const Feed = Page.define({
    path: '/feed',
    render: 'dynamic',
    loader: Data,
    staleTime: 5_000,
    pages: { Quick, Item },
  });
  const Live = Page.define({ path: '/live', render: 'client', loader: Data });
  const Fixed = Page.define({ path: '/fixed', loader: Data });
  const Root = Page.define({ pages: { Feed, Live, Fixed } });

  it("is a place's own, else its parent's, else the Router's; a static place's is Infinity", () => {
    const Fresh = Router.define(Root, { staleTime: 1_000 });
    expect(Fresh.every.map((place) => [place.name, place.staleTime])).toEqual([
      ['Feed', 5_000],
      ['Feed.Quick', 10],
      ['Feed.Item', 5_000],
      ['Live', 1_000],
      ['Fixed', Infinity],
    ]);
  });

  it('is 0 unless the Router says', () => {
    expect(
      Router.define(Root).every.find(({ name }) => name === 'Live')?.staleTime,
    ).toBe(0);
  });

  it('is refused on a static page', () => {
    // A page is static from its parent, so it says so when the Router is made.
    const Inside = Page.define({ path: '/inside', loader: Data, staleTime: 5 });
    const Outer = Page.define({ path: '/outer', pages: { Inside } });
    expect(() => Router.define(Page.define({ pages: { Outer } }))).toThrow(
      /Outer\.Inside is static/,
    );
  });
});

describe('a Render Mode', () => {
  const Data = Schema.Struct({ ok: Schema.Boolean });

  it('is only ever later than the page above: no page says static', () => {
    // @ts-expect-error static is where an app starts, never said
    Page.define({ path: '/x', render: 'static' });
    // One typed loosely is refused when the Router is made.
    const Early = Page.define({
      path: '/early',
      render: 'static' as never,
    });
    const Late = Page.define({
      path: '/late',
      render: 'dynamic',
      pages: { Early },
    });
    expect(() => Router.define(Page.define({ pages: { Late } }))).toThrow(
      'Late.Early is static under a dynamic page: a page is never drawn earlier than the page above it',
    );
  });

  it('is refused as dynamic under a client page, by type and when the Router is made', () => {
    const Thread = Page.define({ path: '/:id', render: 'dynamic' });
    const Folder = Page.define({ path: '/folder', pages: { Thread } });
    const Inbox = Page.define({
      path: '/inbox',
      render: 'client',
      pages: { Folder },
    });
    const Root = Page.define({ pages: { Inbox } });
    expect(() =>
      // @ts-expect-error Inbox.Folder.Thread is dynamic under a client page
      Router.define(Root),
    ).toThrow('Inbox.Folder.Thread is dynamic under a client page');
    // Read lazily, it is refused the same.
    // @ts-expect-error Inbox.Folder.Thread is dynamic under a client page
    const lazy = Router.define(() => Root);
    expect(() => lazy.every).toThrow('Inbox.Folder.Thread is dynamic');
    // Under a client root too.
    const Shell = Page.define({ render: 'client', pages: { Thread } });
    expect(() =>
      // @ts-expect-error Thread is dynamic under the client root
      Router.define(Shell),
    ).toThrow('Thread is dynamic under a client page');
    // Later under earlier is how an app is written.
    const Client = Page.define({ path: '/c', render: 'client' });
    const Dynamic = Page.define({
      path: '/d',
      render: 'dynamic',
      pages: { Client },
    });
    expect(
      Router.define(Page.define({ pages: { Dynamic } })).every.map(
        ({ name, render }) => [name, render],
      ),
    ).toEqual([
      ['Dynamic', 'dynamic'],
      ['Dynamic.Client', 'client'],
    ]);
  });

  it('says what a Loader is handed: a static place its path params alone', () => {
    const Guide = Page.define({
      path: '/:guide',
      params: { guide: Schema.String },
      query: { tab: Schema.optionalKey(Schema.String) },
      loader: Data,
    });
    const Search = Page.define({
      path: '/search',
      render: 'dynamic',
      query: { q: Schema.optionalKey(Schema.String) },
      loader: Data,
    });
    const Docs = Page.define({
      path: '/docs/:section',
      params: { section: Schema.String },
      pages: { Guide, Search },
    });
    const router = Router.define(Page.define({ pages: { Docs } }));
    const [, guide] = router.places(
      router.Docs.Guide({ section: 'start', guide: 'install', tab: 'npm' }),
    );
    // The same whatever the query, so its Loader is not handed it.
    expect(guide!.params).toEqual({ section: 'start', guide: 'install' });
    const [, search] = router.places(
      router.Docs.Search({ section: 'start', q: 'ssr' }),
    );
    expect(search!.params).toEqual({ section: 'start', q: 'ssr' });
    // Every place says the path params down to it, in its URL's order, and whether it names its own.
    expect(
      router.every.map(({ name, keys, lists }) => [name, keys, lists]),
    ).toEqual([
      ['Docs', ['section'], true],
      ['Docs.Guide', ['section', 'guide'], true],
      ['Docs.Search', ['section'], false],
    ]);
    const typed = () => {
      router.loaders({
        'Docs.Guide': {
          paths: () => Effect.succeed([{ section: 'start', guide: 'install' }]),
          // @ts-expect-error a static place is not handed its query
          load: ({ tab }) => Effect.succeed({ ok: tab === undefined }),
        },
        'Docs.Search': ({ q }) => Effect.succeed({ ok: q !== undefined }),
        Docs: { paths: () => Effect.succeed([{ section: 'start' }]) },
      });
    };
    expect(typed).toBeTypeOf('function');
  });

  it('gives a static place whose path names params its paths to list', () => {
    const Guide = Page.define({
      path: '/:guide',
      params: { guide: Schema.FiniteFromString },
      loader: Data,
    });
    const About = Page.define({ path: '/about', loader: Data });
    const Live = Page.define({
      path: '/live/:id',
      params: { id: Schema.String },
      render: 'client',
      loader: Data,
    });
    // No data, but params: its paths are still listed, or it could not be drawn ahead.
    const Section = Page.define({
      path: '/docs/:section',
      params: { section: Schema.String },
      pages: { Guide, About },
    });
    const router = Router.define(Page.define({ pages: { Section, Live } }));
    const loaders = router.loaders({
      Section: { paths: () => Effect.succeed([{ section: 'start' }]) },
      'Section.Guide': {
        // Every path param down to it, typed as its Schemas read them.
        paths: () => Effect.succeed([{ section: 'start', guide: 1 }]),
        load: ({ section, guide }) =>
          Effect.succeed({ ok: section.length > guide }),
      },
      // None of its own: it is drawn wherever the page above it is.
      'Section.About': ({ section }) => Effect.succeed({ ok: section === '' }),
      // A client place lists nothing: the browser draws it.
      Live: ({ id }) => Effect.succeed({ ok: id === '' }),
    });
    expect(Object.keys(loaders)).toEqual([
      'Section',
      'Section.Guide',
      'Section.About',
      'Live',
    ]);
    const typed = () => {
      router.loaders({
        Section: { paths: () => Effect.succeed([{ section: 'start' }]) },
        // @ts-expect-error a static place with params lists its paths
        'Section.Guide': () => Effect.succeed({ ok: true }),
        'Section.About': () => Effect.succeed({ ok: true }),
        Live: () => Effect.succeed({ ok: true }),
      });
      router.loaders({
        Section: { paths: () => Effect.succeed([{ section: 'start' }]) },
        'Section.Guide': {
          // @ts-expect-error a path is every param down to it, as its Schema reads it
          paths: () => Effect.succeed([{ guide: '1' }]),
          load: () => Effect.succeed({ ok: true }),
        },
        'Section.About': () => Effect.succeed({ ok: true }),
        Live: () => Effect.succeed({ ok: true }),
      });
      // @ts-expect-error Section has paths to list, and no Loader
      router.loaders({
        'Section.Guide': {
          paths: () => Effect.succeed([]),
          load: () => Effect.succeed({ ok: true }),
        },
        'Section.About': () => Effect.succeed({ ok: true }),
        Live: () => Effect.succeed({ ok: true }),
      });
    };
    expect(typed).toBeTypeOf('function');
  });
});

describe("a page's Provides", () => {
  it('cover what the pages under it need: the need stops at the page', () => {
    class Greeting extends Context.Service<
      Greeting,
      { readonly text: string }
    >()('Greeting') {}
    const Child = Page.define({ path: '/child', requires: [Greeting] });
    const ChildLive = Child.build({
      workers: {
        greet: { run: () => Effect.flatMap(Greeting, () => Effect.never) },
      },
    });
    const Parent = Page.define({ pages: { Child } });
    const ParentLive = Parent.build({
      pages: { Child: ChildLive },
      provides: {
        capabilities: [Greeting],
        layer: () => Layer.succeed(Greeting, { text: 'hi' }),
      },
    });
    type Same<X, Y> =
      (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2
        ? true
        : false;
    const child: Same<Types<typeof ChildLive>['open'], Greeting | Navigation> =
      true;
    const parent: Same<Types<typeof ParentLive>['open'], Navigation> = true;
    expect([child, parent]).toEqual([true, true]);
  });
});

describe('a whole query', () => {
  // Dynamic: what it shows is the request's, so its Loader is handed the query.
  const Authorize = Page.define({
    path: '/authorize',
    render: 'dynamic',
    query: {
      client_id: Schema.optionalKey(Schema.String),
      search: Page.wholeQuery,
    },
  });
  const Signed = Router.define(
    Page.define({ pages: { Authorize, Dashboard } }),
  );
  const SIGNED =
    'client_id=notes&scope=a+b&ba_param=client_id&ba_param=scope&sig=s1';

  it('reads every pair of the query as written, a repeated one too', () => {
    expect(Signed.read(`/authorize?${SIGNED}`).route).toEqual({
      _tag: 'Authorize',
      client_id: 'notes',
      search: SIGNED,
    });
    expect(Signed.read('/authorize').route).toEqual({ _tag: 'Authorize' });
  });

  it('writes it back whole, each field said over it', () => {
    const route = Signed.read(`/authorize?${SIGNED}`).route;
    expect(Signed.path(route)).toBe(`/authorize?${SIGNED}`);
    expect(
      Signed.path(Signed.Authorize({ search: SIGNED, client_id: 'other' })),
    ).toBe(
      '/authorize?client_id=other&scope=a+b&ba_param=client_id&ba_param=scope&sig=s1',
    );
    expect(Signed.path(Signed.Authorize({ client_id: 'notes' }))).toBe(
      '/authorize?client_id=notes',
    );
  });

  it('is what the Loader is handed, and the Data cache keeps a copy under', () => {
    const [place] = Signed.places(`/authorize?${SIGNED}`);
    expect(place?.params).toEqual({ client_id: 'notes', search: SIGNED });
    const [other] = Signed.places('/authorize?client_id=notes&sig=s2');
    expect(other?.params).not.toEqual(place?.params);
  });
});

describe('Page.define', () => {
  const Draft = Page.define({
    path: '/draft',
    model: { text: Schema.String, edits: Schema.Number },
    state: { Reading: {}, Editing: { since: Schema.Number } },
    message: { Edit: {}, Typed: { text: Schema.String } },
  });
  const DraftLive = Draft.build({
    init: () => ({ model: { text: '', edits: 0 }, state: { _tag: 'Reading' } }),
    on: {
      Edit: () => ({ state: { _tag: 'Editing', since: 0 } }),
      Typed: ({ text }, { model }) => ({
        model: { text, edits: model.edits + 1 },
      }),
    },
  });

  it('makes the Schemas from fields and cases, as Actor.define does', () => {
    const { schemas, states } = DraftLive.definition;
    expect(states).toEqual(['Reading', 'Editing']);
    expect(Schema.is(schemas.model!)({ text: '', edits: 0 })).toBe(true);
    expect(Schema.is(schemas.state!)({ _tag: 'Editing', since: 1 })).toBe(true);
    expect(Schema.is(schemas.message!)({ _tag: 'Typed', text: 'a' })).toBe(
      true,
    );
    expectTypeOf<Types<typeof DraftLive>['model']>().toEqualTypeOf<{
      readonly text: string;
      readonly edits: number;
    }>();
  });

  it('refuses a Model that is not a struct', () => {
    Page.define({
      // @ts-expect-error the Model must be a struct
      model: Schema.String,
    });
  });
});

describe("a page's Loader, as a Query", () => {
  const Task = Schema.Struct({ id: Schema.String, title: Schema.String });
  const TaskPage = Page.define({
    path: '/:task',
    params: { task: Schema.String },
    query: { tab: Schema.optionalKey(Schema.String) },
    loader: Task,
    tags: ({ task }) => [`task:${task}`],
    data: { online: { schema: Schema.Boolean, initial: true } },
    render: 'dynamic',
    staleTime: 2_000,
  });
  const Project = Page.define({
    path: '/projects/:project',
    params: { project: Schema.String },
    pages: { Task: TaskPage },
  });
  const Plain = Page.define({ path: '/plain' });
  const Kept = Page.define({ path: '/kept', loader: Task });
  const Root = Page.define({ pages: { Project, Plain, Kept } });
  const Tasks = Router.define(Root);

  it('is named by its dotted name, asked with every param down to it and its query, and fresh for its Stale time', () => {
    const query = TaskPage.query;
    expect(query.name).toBe('Project.Task');
    expect(query.staleTime).toBe(2_000);
    expect(query.tags?.({ project: 'p', task: '1' })).toEqual([
      'task:1',
      'page:Project.Task',
    ]);
    expect(
      Schema.decodeUnknownSync(query.args)({
        project: 'p',
        task: '1',
        tab: 'notes',
      }),
    ).toEqual({ project: 'p', task: '1', tab: 'notes' });
    // A static page's is asked without its query, and never goes stale.
    expect(Kept.query.staleTime).toBe(Infinity);
    expect(Kept.query.tags?.({})).toEqual(['page:Kept']);
    expectTypeOf(TaskPage.query.run).returns.toEqualTypeOf<
      Effect.Effect<typeof Task.Type, PageFailure>
    >();
    expect(Tasks.Project.Task.loader).toBe(Task);
  });

  it("is the page's `data.loader`, beside its own data; a page with no Loader has none", () => {
    const Live = TaskPage.build({
      data: { online: { read: ({ set }) => set(false) } },
    });
    expect(Object.keys(Live.blueprint.schemas.data ?? {}).sort()).toEqual([
      'loader',
      'online',
    ]);
    expect(Plain.build().blueprint.schemas.data).toBeUndefined();
    type Data = Types<typeof Live>['data'];
    expectTypeOf<Data['online']['value']>().toEqualTypeOf<boolean>();
    expectTypeOf<Data['loader']['value']['_tag']>().toEqualTypeOf<
      'Pending' | 'Success' | 'Failure'
    >();
    type PlainData = Types<ReturnType<typeof Plain.build>>['data'];
    expectTypeOf<keyof PlainData>().toEqualTypeOf<never>();
  });

  it('may not be read before its router is made', () => {
    const Early = Page.define({ path: '/early', loader: Task });
    expect(() => Early.query).toThrow(/before its router is made/);
  });

  it("reserves `loader`: a page's own data may not name it, by type or when the router is made", () => {
    const Clash = Page.define({
      path: '/clash',
      // @ts-expect-error `loader` is the page's Loader's
      data: { loader: { schema: Schema.String } },
    });
    expect(() =>
      Router.define(Page.define({ pages: { Clash } }) as never),
    ).toThrow(/names `loader` in its own `data`/);
  });
});
