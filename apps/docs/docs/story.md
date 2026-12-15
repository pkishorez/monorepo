# The story of the docs site

This site has one job: teach every package of the stack, one page at a time.

## The parts

```text
routes.ts                every URL of the site, its title and its redirects
app.tsx                  the app: each Route joined to its View, in the layout
static.server.ts         lists the articles, so a build draws each one
content                  the packages, and the list of articles in each
client                   how each page looks
  views
    home                 the first page: one stop for each package
    kabuki               all that is kabuki's
      landing            its first page
      articles           its docs pages, one folder for each
      demos              its full-screen demos
    std-toolkit          the same, for std-toolkit
    web-platform         the same, for web-platform
    dune                 the same, for dune
    field                the cloud of particles behind the first pages
      shapes             what the cloud draws: one file for each shape
    shared               what several packages use
      landing            one stop of a package's first page
      examples           Picture, Live, Run and Files
      timeline           the bar that steps back through an app
    not-found            a URL that names no page
infra                    puts the site on Cloudflare
```

Beside `src`, `mdx` is a build step: it prepares each article's words.

## How they work together

An article is two things. Its title, summary and URL are in its package's list,
in `content`. Its words are an MDX file in that package's
`articles`, beside the pictures and the apps it shows. `articles.ts` joins the
two. An article in the list without words does not compile.

Everything else reads the list: `routes.ts`, the sidebar, search, the pager,
and `static.server.ts`. No page here loads data: the words are in the bundle.
But every page is static, so `static.server.ts` tells the build each URL there
is, and the build draws them all. Any other URL is not found.

`app.tsx` is the app. It joins each Route to its View with `Router.mount`, and
draws the page inside the layout, or a demo alone on the full screen. Each
package's View draws its first page, or the article or demo under it.

A build turns MDX into a page. `mdx/remark-docs.ts` does three things on the
way:

1. A code block with `file=` becomes that file. So the code you read is the
   code that runs.
2. Each heading gets an id, made the way the list of articles makes one.
3. The headings are exported, for "On this page".

The home page and three of the packages' first pages are stories told over one
cloud of particles. The page says which shape each stop has. `field` watches
the scroll and draws it. How it works is in [field.md](./field.md).

## The doors and the exception

A part uses only the parts below it, and a `shared` folder beside it. Two parts
are used from beside, so each is a door, named in
[monoverse.json](../monoverse.json):

- **content**: the routes, the build and the views all read the list of
  articles.
- **routes.ts**: every View links to a place on the site, and the routes are
  the one list of places.
- **field**: the home page and three packages' first pages tell their story
  over it. It is one drawing that changes shape, and belongs to none of them.

One import is let through, as an exception:

- **The screens of "Opening an app" use its story.** An article shows readers
  this demo's files as a tree, with `story` beside `app.tsx`. If `story` moved
  below `screens`, the rule would pass and the tree would be harder to read.

One import is not checked. Monoverse does not read MDX, and the article about
that demo takes the demo from `kabuki/demos`, beside `articles`. The demo has
its own page too, so it belongs to neither.

The routes are written apart from the Views, as in every Kabuki Start app. A
View links to other pages through the routes, and `app.tsx` joins every View
to its Route. If the routes named the Views, the two would import each other
in a circle.

## Where a change goes

| A change like this                  | goes here                                                           |
| ----------------------------------- | ------------------------------------------------------------------- |
| An article's words or pictures      | its folder in `client/views/<package>/articles`                     |
| A new article                       | the list in `content`, its folder, then `articles.ts`               |
| An article's title or place         | the list in `content`                                               |
| A package's first page              | `client/views/<package>/landing`; the words are in `story.ts`       |
| A new package                       | its list, `routes.ts`, `app.tsx`, then its folder in `client/views` |
| A new shape in the cloud            | `client/views/field/shapes`                                         |
| How the cloud moves or looks        | `client/views/field`                                                |
| A part only one package uses        | that package's folder                                               |
| A part several packages use         | `client/views/shared`                                               |
| The header, sidebar, search or tabs | `client/views/shared`                                               |
| How Markdown is drawn               | `client/views/shared/prose.tsx`                                     |
| What a build does to MDX            | `mdx/remark-docs.ts`, or the Shiki options in `vite.config.ts`      |

## What the code cannot say

### Comments

- **Code that an article shows may hold comments.** They are for the reader.
  All other code here has none, and its reasons are in this folder.

### The site

- **A new version is taken as soon as it is ready**, without asking, since a
  reader has nothing to lose. The site never offers to be installed.
- **The site is drawn in the new UI.** The Kabuki inspector and the devtools
  inside the demos still use the old one. So `styles.css` loads the old
  stylesheet first and the new one after it, to win. The old one also needs a
  `dark` class on `<html>`, which `shared/theme.ts` keeps in step. Both go when
  those tools move.
- **The theme is kept in a cookie for the whole domain**, shared with the other
  apps on it. They know only light and dark, so the site offers only those.
- **A link in an article must name a page.** `links.test.ts` checks them all,
  and a page with a wrong one fails to draw.
- **`mdx` comes before React in `vite.config.ts`**, so React sees the JSX that
  MDX made. Shiki is told its languages, because it loads all 200 without.
- **The Worker's id in `infra` stays `Worker`**, the name of its first deploy.
  A new id would replace the Worker.
- **Tailwind finds class names by reading the source**, so each is written out
  in full, even in a table of sizes or colors.

### The layout

- **The whole page is one Gesture Zone.** A swipe right pulls out the menu. On
  a touch screen, a still left thumb and a moving finger walk through every
  page. Code that scrolls sideways has a zone of its own, so a swipe scrolls it
  and the menu stays shut. So does a demo that has swipes.
- **The tab bar and the home page's rail are moved without React** as the page
  scrolls. Nothing is drawn or laid out again.
- **Search matches the letters as typed, on purpose.** Fuzzy matching found "time" in
  "Introduction". Search and the thumb walk both move by clicking a link, so
  the Router moves as for any other.
- **The footer has a ground of its own, above the particles**, so it reads the
  same on every page.
- **A package's last stop is as tall as the room between the header (57px) and
  the footer (69px).** If either changes, change `landing/ending.tsx` in each
  package, and `ending` in `field/card.ts`.

### The examples

- **A Live app keeps running behind its code tabs.** It is never unmounted. The
  devtools load apart, so the app is ready first. Closing them goes back to the
  latest Step: an old one cannot be pressed, and nothing would say why.
- **Reloading a Live app starts it over from init.** It does not mount
  the app again.
- **A game takes the keys while most of it is in view**, or after a click. Its
  ring says so. Scrolling away or Esc gives them back.
- **A Run is outside React.** Leaving the page stops it and closes its Scope.
- **A picture moves one thing at a time.** Each step is a cause and what it
  changes. Every box has room for its fullest step from the start, so nothing
  below it moves.
- **With less motion asked for, a picture holds the one step that tells the
  idea.** A walkthrough starts paused at step 1.
- **A demo reads the clock only in the browser.** A time drawn on the server
  would differ from the browser's.
- **Full-screen demos for recording are drawn only in the browser.** One is
  picked by the URL's hash, which never reaches a server. Snake reads its seed
  and captions from the query.
- **std-toolkit's examples run on a real table in memory.** Each visit starts
  with an empty one. In the hero, three releases each make their own StdTable
  of the same table, because a StdTable holds each entity once.

### dune's first page

- **Each part is its own canvas.** A canvas cannot hold another, so the words
  of the first screen span it all, and the app is laid over them in an empty
  column. A canvas cannot grow with what is in it either, so `lit.tsx` measures
  the content and sets the height. Each is on the page's own color, so no edge
  shows.
- **The to-dos listen to every frame of their animations (`DRAWN`).** Without a
  listener, Motion hands a fade to the compositor. The canvas never sees that,
  and would show only the end.
- **The colors are dark, whatever the site's theme**, as the light looks best
  there. Text on the accent is dark ink, since white on that orange is too
  faint. Lamps and the lighting take only hex, so two colors are also kept as
  hex.
- **The list always shows the Step it is given**, and a row says only where it
  should be. So time travel animates it like any change, and a row can turn
  back halfway.
