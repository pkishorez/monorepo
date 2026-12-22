import {
  Counter,
  Editor,
  Greeting,
  Header,
  Lamp,
  List,
  Row,
  Shelf,
} from '../../../tests/fixture/actors.ts';
import { drew, holding } from '../../../tests/fixture/seen.ts';
import { View, readChild, readChildren } from '../view/public.ts';
const row = View.make(Row, (h) =>
  h.li
    .attr('data-selected', (s) => String(s.props.selected))
    .children((s) => {
      drew(s);
      return s.model.text + ':' + s.model.bumps;
    }),
);
const header = View.make(Header, (h) =>
  h.h1.children((s) => {
    drew(s);
    return s.model.clicks;
  }),
);
const summary = View.make(List, (h) =>
  h.p.children((s) => {
    drew(s);
    const clicks = readChild(s, s.children.header, (c) => c.model.clicks);
    const texts = readChildren(s, s.children.rows, (c) => c.model.text);
    return [s.model.title, clicks ?? 'gone', texts.join('')].join(' ');
  }),
);
export const views = {
  counter: View.make(Counter, (h) =>
    h.output.children((s) => {
      drew(s);
      return s.model.count;
    }),
  ),
  list: View.make(List, (h) =>
    h.section.children(
      h.h2.children((s) => {
        drew(s);
        return s.model.title;
      }),
      h.child((s) => s.children.header, header),
      h.ul.children(h.children((s) => s.children.rows, row)),
    ),
  ),
  holding: View.make(List, (h) =>
    h.ul.children(
      h.children((s) => {
        drew(s);
        return holding(s.children.rows);
      }, row),
    ),
  ),
  summing: View.make(List, (h) =>
    h.p.children((s) => {
      drew(s);
      return (
        'bumps:' +
        readChildren(s, s.children.rows).reduce(
          (sum, r) => sum + r.model.bumps,
          0,
        )
      );
    }),
  ),
  picking: View.make(List, (h) =>
    h.p.children((s) => {
      drew(s);
      const busy = readChild(s, s.children.header, (c) => c.model.clicks > 1);
      const selected = readChildren(
        s,
        s.children.rows,
        (c) => c.props.selected,
      );
      return 'busy:' + busy + ' ' + selected.join(',');
    }),
  ),
  shelf: View.make(Shelf, (h) =>
    h.children((s) => {
      drew(s);
      return holding(s.children.lists);
    }, summary),
  ),
  lamp: View.make(Lamp, (h) =>
    h.div.children(
      h.child((s) => {
        drew(s);
        return s.children.shade;
      }, header),
    ),
  ),
  editor: View.make(Editor, (h) =>
    h.form.children(
      h.input.value((s) => s.model.draft).attr('readonly', true),
      h.p.children((s) => {
        drew(s);
        return s._tag === 'Saving'
          ? 'saving since ' + s.state.since
          : 'editing';
      }),
    ),
  ),
  greeting: View.make(Greeting, (h) =>
    h.p.children((s) => {
      drew(s);
      const { status, value } = s.data.hello;
      return status + ':' + String(value);
    }),
  ),
};
