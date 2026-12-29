import {
  conformanceTable,
  runSharedConformance,
  runStorageConformance,
  type PortableConformanceAdapter,
} from '../../std-table/__tests__/conformance/index.js';
import { Memory } from '../index.js';

const memory: PortableConformanceAdapter = {
  name: 'Memory',
  makeLayer: () => Memory.bind(conformanceTable).layer,
};

runStorageConformance(memory);
runSharedConformance(memory);
