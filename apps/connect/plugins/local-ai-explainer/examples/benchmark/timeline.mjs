export const lengthOf = ({ scenes }) =>
  scenes.reduce((s, l) => s + l.frames, 0);
export function paint(draw, c, props, frame) {
  const { fps, scenes, words } = props;
  let i = 0,
    local = frame;
  while (i < scenes.length - 1 && local >= scenes[i].frames)
    local -= scenes[i++].frames;
  const u = local / scenes[i].frames;
  c.save();
  draw(c, {
    t: frame / fps,
    i,
    u,
    p: i + u,
    duration: lengthOf(props) / fps,
    seconds: local / fps,
    scenes,
    words,
  });
  c.restore();
}
