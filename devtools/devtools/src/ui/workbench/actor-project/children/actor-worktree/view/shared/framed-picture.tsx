import type { WorkbenchScenarioStep } from '../../../../../replica/index.js';
import { DeviceFrame } from './device-frame.js';

export function FramedPicture({
  picture: { file, kind },
}: {
  readonly picture: WorkbenchScenarioStep['pictures'][number];
}) {
  return (
    <DeviceFrame kind={kind}>
      <img
        src={file}
        alt=""
        loading="lazy"
        className="absolute inset-0 size-full object-cover object-top"
      />
    </DeviceFrame>
  );
}
