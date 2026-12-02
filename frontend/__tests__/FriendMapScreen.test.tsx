import { render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import FriendMapScreen from '../src/screens/FriendMapScreen';
import {
  fetchFriendMapPlaces,
  FriendMapUnavailableError,
} from '../src/services/FriendMapService';

jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('../src/services/FriendMapService', () => ({
  fetchFriendMapPlaces: jest.fn(),
  FriendMapUnavailableError: class extends Error {},
}));
jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: ({ children }: { children?: ReactNode }) =>
      React.createElement(View, null, children),
    Marker: () => null,
  };
});

beforeEach(() => {
  jest.clearAllMocks();
});

test('shows privacy guidance when a friend map is unavailable', async () => {
  jest.mocked(fetchFriendMapPlaces).mockRejectedValue(
    new FriendMapUnavailableError(),
  );

  const screen = await render(
    <FriendMapScreen
      friendId="friend-1"
      friendName="Alex"
      onBack={jest.fn()}
    />,
  );

  await waitFor(() => {
    expect(screen.getByText('This map isn’t available')).toBeTruthy();
  });
  expect(screen.getByText(
    'You can only see a friend’s map if you’re friends and they’ve chosen to share it with friends.',
  )).toBeTruthy();
});
