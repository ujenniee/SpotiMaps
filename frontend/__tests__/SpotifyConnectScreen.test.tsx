import { Alert } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import SpotifyConnectScreen from '../src/screens/SpotifyConnectScreen';
import { connectSpotifyAccount } from '../src/services/SpotifyAuthService';

jest.mock('../src/services/SpotifyAuthService', () => ({
  connectSpotifyAccount: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
});

test('shows the canceled-sign-in alert and does not connect on a null result', async () => {
  jest.mocked(connectSpotifyAccount).mockResolvedValue(null);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const onConnected = jest.fn();
  const onLogout = jest.fn().mockResolvedValue(undefined);

  const screen = await render(
    <SpotifyConnectScreen
      onConnected={onConnected}
      onLogout={onLogout}
    />,
  );

  fireEvent.press(screen.getByText('Connect with Spotify'));

  await waitFor(() => {
    expect(connectSpotifyAccount).toHaveBeenCalledTimes(1);
  });
  expect(alert).toHaveBeenCalledWith(
    'Spotify Sign-In Canceled',
    'Spotify wasn’t connected. You can connect your account anytime.',
    [{ text: 'OK' }],
  );
  expect(onConnected).not.toHaveBeenCalled();
});
