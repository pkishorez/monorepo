export type Role =
  | 'alert'
  | 'alertdialog'
  | 'application'
  | 'article'
  | 'banner'
  | 'blockquote'
  | 'button'
  | 'caption'
  | 'cell'
  | 'checkbox'
  | 'code'
  | 'columnheader'
  | 'combobox'
  | 'complementary'
  | 'contentinfo'
  | 'definition'
  | 'deletion'
  | 'dialog'
  | 'directory'
  | 'document'
  | 'emphasis'
  | 'feed'
  | 'figure'
  | 'form'
  | 'generic'
  | 'grid'
  | 'gridcell'
  | 'group'
  | 'heading'
  | 'img'
  | 'insertion'
  | 'link'
  | 'list'
  | 'listbox'
  | 'listitem'
  | 'log'
  | 'main'
  | 'mark'
  | 'marquee'
  | 'math'
  | 'menu'
  | 'menubar'
  | 'menuitem'
  | 'menuitemcheckbox'
  | 'menuitemradio'
  | 'meter'
  | 'navigation'
  | 'none'
  | 'note'
  | 'option'
  | 'paragraph'
  | 'presentation'
  | 'progressbar'
  | 'radio'
  | 'radiogroup'
  | 'region'
  | 'row'
  | 'rowgroup'
  | 'rowheader'
  | 'scrollbar'
  | 'search'
  | 'searchbox'
  | 'separator'
  | 'slider'
  | 'spinbutton'
  | 'status'
  | 'strong'
  | 'subscript'
  | 'suggestion'
  | 'superscript'
  | 'switch'
  | 'tab'
  | 'table'
  | 'tablist'
  | 'tabpanel'
  | 'term'
  | 'textbox'
  | 'time'
  | 'timer'
  | 'toolbar'
  | 'tooltip'
  | 'tree'
  | 'treegrid'
  | 'treeitem';

type Flag = boolean | 'true' | 'false';
type Numeric = number | `${number}`;
export interface Aria {
  activedescendant: string;
  atomic: Flag;
  autocomplete: 'none' | 'inline' | 'list' | 'both';
  braillelabel: string;
  brailleroledescription: string;
  busy: Flag;
  checked: Flag | 'mixed';
  colcount: Numeric;
  colindex: Numeric;
  colindextext: string;
  colspan: Numeric;
  controls: string;
  current: Flag | 'page' | 'step' | 'location' | 'date' | 'time';
  describedby: string;
  description: string;
  details: string;
  disabled: Flag;
  dropeffect: string;
  errormessage: string;
  expanded: Flag;
  flowto: string;
  grabbed: Flag;
  haspopup: Flag | 'menu' | 'listbox' | 'tree' | 'grid' | 'dialog';
  hidden: Flag;
  invalid: Flag | 'grammar' | 'spelling';
  keyshortcuts: string;
  label: string;
  labelledby: string;
  level: Numeric;
  live: 'off' | 'polite' | 'assertive';
  modal: Flag;
  multiline: Flag;
  multiselectable: Flag;
  orientation: 'vertical' | 'horizontal';
  owns: string;
  placeholder: string;
  posinset: Numeric;
  pressed: Flag | 'mixed';
  readonly: Flag;
  relevant: string;
  required: Flag;
  roledescription: string;
  rowcount: Numeric;
  rowindex: Numeric;
  rowindextext: string;
  rowspan: Numeric;
  selected: Flag;
  setsize: Numeric;
  sort: 'none' | 'ascending' | 'descending' | 'other';
  valuemax: Numeric;
  valuemin: Numeric;
  valuenow: Numeric;
  valuetext: string;
}
export type Attribute<K extends string> = K extends 'role'
  ? Role
  : K extends `aria-${infer A}`
    ? A extends keyof Aria
      ? Aria[A]
      : never
    : string | number | boolean;
