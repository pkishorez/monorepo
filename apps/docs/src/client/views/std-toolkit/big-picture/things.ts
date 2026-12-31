export type Kind = 'user' | 'order' | 'address';

export interface Thing {
  readonly kind: Kind;
  readonly group: string;
  readonly key: string;
  readonly fields: readonly string[];
}

const user = (key: string, ...fields: string[]): Thing => ({
  kind: 'user',
  group: 'User',
  key,
  fields,
});

export const order = (who: string, number: number, product: string): Thing => ({
  kind: 'order',
  group: `Order#${who}`,
  key: `order ${number}`,
  fields: [product],
});

export const addressAt = (who: string, city: string): Thing => ({
  kind: 'address',
  group: `Address#${who}`,
  key: 'home',
  fields: [city],
});

export const ADA = user('ada', 'Ada');
export const ADA_NO_CITY = user('ada', 'Ada', 'empty');
export const ADA_IN_BERLIN = user('ada', 'Ada', 'Berlin');
export const SAM = user('sam', 'Sam');
export const SAM_IN_ROME = user('sam', 'Sam', 'Rome');

export const ORDER_1 = order('ada', 1, 'Lamp');
export const ORDER_1_DESK = order('ada', 1, 'Desk');
export const ORDER_2 = order('sam', 2, 'Lamp');
export const ORDER_3 = order('ada', 3, 'Desk');
export const ORDER_4 = order('ada', 4, 'Chair');

export const ownerKey = ({ group }: Thing) => group.split('#')[1] ?? '';

export const productKey = ({ fields }: Thing) => `Order#${fields[0]}`;
