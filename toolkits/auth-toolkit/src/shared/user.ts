/** The User as every program sees it, whatever credential proved them. */
export interface User {
  readonly id: string;
  readonly email: string;
  readonly name: string;
}
