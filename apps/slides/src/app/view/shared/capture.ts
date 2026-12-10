import { useEffect, useRef } from 'react';

const fakeStream = (id: string) => {
  const canvas = document.createElement('canvas');
  canvas.width = 1440;
  canvas.height = 900;
  const context = canvas.getContext('2d')!;
  const hue = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 360;
  let frame = 0;
  const draw = (now: number) => {
    context.fillStyle = `hsl(${hue} 40% 14%)`;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.fillRect(0, 0, canvas.width, 44);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((color, index) => {
      context.fillStyle = color;
      context.beginPath();
      context.arc(26 + index * 22, 22, 7, 0, Math.PI * 2);
      context.fill();
    });
    for (let row = 0; row < 6; row += 1) {
      const width = 400 + Math.sin(now / 700 + row) * 180 + row * 60;
      context.fillStyle = `hsl(${hue} 60% ${55 - row * 4}%)`;
      context.fillRect(80, 140 + row * 110, width, 56);
    }
    context.fillStyle = 'white';
    context.font = '600 44px system-ui';
    context.fillText(id.replace('fake:', ''), 80, 110);
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
  const stream = canvas.captureStream(30);
  return { stream, stop: () => cancelAnimationFrame(frame) };
};

const realStream = async (id: string) => {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      mandatory: {
        chromeMediaSource: 'desktop',
        chromeMediaSourceId: id,
        maxWidth: 3840,
        maxHeight: 2400,
        maxFrameRate: 60,
      },
    } as MediaTrackConstraints,
  });
  return { stream, stop: () => {} };
};

export function useCapture(
  id: string,
  onSize: (width: number, height: number) => void,
  onLost: () => void,
) {
  const video = useRef<HTMLVideoElement>(null);
  const handlers = useRef({ onSize, onLost });
  handlers.current = { onSize, onLost };

  useEffect(() => {
    let live = true;
    let release = () => {};
    const node = video.current;
    if (node === null) return;
    const measured = () => {
      if (node.videoWidth > 0)
        handlers.current.onSize(node.videoWidth, node.videoHeight);
    };
    node.addEventListener('loadedmetadata', measured);
    node.addEventListener('resize', measured);
    void (
      id.startsWith('fake:') ? Promise.resolve(fakeStream(id)) : realStream(id)
    )
      .then(({ stream, stop }) => {
        if (!live) {
          stop();
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        node.srcObject = stream;
        void node.play().catch(() => {});
        for (const track of stream.getVideoTracks())
          track.addEventListener('ended', () => handlers.current.onLost());
        release = () => {
          stop();
          stream.getTracks().forEach((track) => track.stop());
        };
      })
      .catch(() => handlers.current.onLost());
    return () => {
      live = false;
      node.removeEventListener('loadedmetadata', measured);
      node.removeEventListener('resize', measured);
      node.srcObject = null;
      release();
    };
  }, [id]);

  return video;
}
