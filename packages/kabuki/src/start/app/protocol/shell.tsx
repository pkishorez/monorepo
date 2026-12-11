export const NOT_HERE = 'kabuki-start/app-shell';

export class NotHere extends Error {
  readonly digest = NOT_HERE;
  constructor() {
    super('the App Shell leaves the app to the browser');
  }

  static Draw(): never {
    throw new NotHere();
  }
}
