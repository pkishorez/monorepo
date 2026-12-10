import { Frame, Morph, Reveal, Title, slide } from '@slides/kit';

export default slide({
  title: 'One idea',
  steps: 2,
  notes: 'Press right to reveal each point.',
  render: () => (
    <Frame>
      <Morph id="title">
        <Title size={84}>One idea per slide</Title>
      </Morph>
      <div style={{ fontSize: 52, marginTop: 64, display: 'grid', gap: 28 }}>
        <Reveal at={1}>→ Steps reveal parts of a slide.</Reveal>
        <Reveal at={2}>→ Morph moves an element to the next slide.</Reveal>
      </div>
    </Frame>
  ),
});
