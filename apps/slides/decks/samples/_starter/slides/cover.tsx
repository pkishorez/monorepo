import {
  Aurora,
  Eyebrow,
  Frame,
  Morph,
  SplitText,
  Subtitle,
  Title,
  slide,
} from '@slides/kit';

export default slide({
  title: 'Cover',
  notes: 'Say hello, and what this talk is about.',
  render: () => (
    <>
      <Aurora />
      <Frame>
        <Eyebrow>A new deck</Eyebrow>
        <Morph id="title">
          <Title>
            <SplitText text="Write me with an agent." />
          </Title>
        </Morph>
        <Subtitle>
          Every slide is a TSX file in this folder. Build it to play it.
        </Subtitle>
      </Frame>
    </>
  ),
});
