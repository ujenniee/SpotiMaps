import { fireEvent, render } from '@testing-library/react-native';
import SmallActionButton from '../src/components/SmallActionButton';

test('disabled small action button does not invoke onPress', async () => {
  const onPress = jest.fn();
  const screen = await render(
    <SmallActionButton
      label="Retry"
      disabled
      onPress={onPress}
    />,
  );

  fireEvent.press(screen.getByText('Retry'));
  expect(onPress).not.toHaveBeenCalled();
});
