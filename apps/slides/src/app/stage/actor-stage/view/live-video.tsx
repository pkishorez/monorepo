import type { Placed } from '../../../logic/shared/index.ts';
import { useCapture } from '../../../view/shared/index.ts';

const percent = (value: number) => `${value * 100}%`;

export function LiveVideo({
  id,
  visible,
  placed,
  onSize,
  onLost,
}: {
  readonly id: string;
  readonly visible: boolean;
  readonly placed: Placed | null;
  readonly onSize: (width: number, height: number) => void;
  readonly onLost: () => void;
}) {
  const video = useCapture(id, onSize, onLost);
  const crop = placed?.crop;
  const ratio = crop ? crop.width / crop.height : 16 / 9;

  return (
    <div
      className="absolute inset-0 grid place-items-center transition-opacity duration-200 ease-out [container-type:size]"
      style={{ opacity: visible ? 1 : 0 }}
    >
      <div
        className="relative overflow-hidden"
        style={{
          width: `min(100cqw, ${100 * ratio}cqh)`,
          height: `min(100cqh, ${100 / ratio}cqw)`,
        }}
      >
        <video
          ref={video}
          muted
          playsInline
          className="absolute max-w-none object-fill"
          style={
            placed && crop
              ? {
                  left: percent(-crop.x / crop.width),
                  top: percent(-crop.y / crop.height),
                  width: percent(placed.window.width / crop.width),
                  height: percent(placed.window.height / crop.height),
                }
              : { inset: 0, width: '100%', height: '100%' }
          }
        />
      </div>
    </div>
  );
}
