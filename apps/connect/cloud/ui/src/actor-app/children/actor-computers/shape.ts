import { Actor } from '@kestack/kabuki';
import { AppCatalog, KnownComputers } from '../../../replica/index.ts';

export const ComputersShape = Actor.define('Computers', {
  description: "The signed-in User's Computers, as Cloud knows them",
  requires: [KnownComputers, AppCatalog],
  data: { known: KnownComputers.data, catalog: AppCatalog.data },
});
