import { Frame, GradientText, Title, slide } from '@slides/kit';

export default slide({
  title: 'Thanks',
  transition: 'zoom',
  render: () => (
    <Frame align="center">
      <Title size={180}>
        <GradientText>Thanks</GradientText>
      </Title>
    </Frame>
  ),
});
