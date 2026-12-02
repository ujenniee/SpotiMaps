import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ComponentProps, ReactNode } from 'react';
import RouteShareModal from '../src/components/RouteShareModal';
import RouteScreen from '../src/screens/RouteScreen';
import {
  buildRouteSegments,
  endOnTheGoSession,
  getActiveOnTheGoSession,
  getOnTheGoSongs,
  type OnTheGoSession,
  type RouteSegment,
} from '../src/services/OnTheGoService';

jest.mock('../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('../src/services/OnTheGoService', () => ({
  startOnTheGoSession: jest.fn(),
  endOnTheGoSession: jest.fn(),
  getActiveOnTheGoSession: jest.fn(),
  appendOnTheGoReadings: jest.fn(),
  getOnTheGoSongs: jest.fn(),
  buildRouteSegments: jest.fn(),
}));
jest.mock('../src/services/LocationService', () => ({
  getCurrentLocation: jest.fn(),
}));
jest.mock('../src/components/RouteShareModal', () => ({
  __esModule: true,
  default: jest.fn(() => null),
}));
jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: ({ children }: { children?: ReactNode }) => (
      React.createElement(View, null, children)
    ),
    Polyline: () => null,
  };
});

const routeSegments: RouteSegment[] = [{
  id: 'one-two',
  song: null,
  genre: 'Pop',
  coordinates: [
    { latitude: 47.65, longitude: -122.31 },
    { latitude: 47.66, longitude: -122.3 },
  ],
}];

function session(endedAt: number | null): OnTheGoSession {
  return {
    id: 'trip-1',
    userId: 'user-1',
    startedAt: 100,
    endedAt,
    readings: [
      { latitude: 47.65, longitude: -122.31, timestamp: 100 },
      { latitude: 47.66, longitude: -122.3, timestamp: 200 },
    ],
  };
}

function latestShareProps(): ComponentProps<typeof RouteShareModal> {
  const calls = jest.mocked(RouteShareModal).mock.calls;
  return calls[calls.length - 1][0];
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getActiveOnTheGoSession).mockResolvedValue(session(null));
  jest.mocked(getOnTheGoSongs).mockResolvedValue([]);
  jest.mocked(buildRouteSegments).mockReturnValue(routeSegments);
});

async function renderRouteScreen() {
  return render(
    <RouteScreen
      userId="user-1"
      isTracking
      isSettingsLoading={false}
      trackingStatus={null}
      onTrackingChange={jest.fn()}
    />,
  );
}

test('allows sharing an active route', async () => {
  const screen = await renderRouteScreen();

  await fireEvent.press(await screen.findByLabelText('Share On The Go map'));

  expect(latestShareProps()).toMatchObject({
    visible: true,
    routeSegments,
    routeLegend: [{ genre: 'Pop', color: expect.any(String) }],
  });
});

test('keeps the just-finished route available for sharing', async () => {
  jest.mocked(endOnTheGoSession).mockResolvedValue(session(300));
  const screen = await renderRouteScreen();

  await fireEvent.press(await screen.findByText('End Tracking'));
  await waitFor(() => expect(endOnTheGoSession).toHaveBeenCalledWith('user-1'));
  await fireEvent.press(await screen.findByLabelText('Share On The Go map'));

  expect(latestShareProps()).toMatchObject({
    visible: true,
    routeSegments,
  });
});

test('does not offer sharing when a trip has no route', async () => {
  jest.mocked(getActiveOnTheGoSession).mockResolvedValue(null);
  jest.mocked(buildRouteSegments).mockReturnValue([]);
  const screen = await renderRouteScreen();

  await screen.findByText('Start Tracking');

  expect(screen.queryByLabelText('Share On The Go map')).toBeNull();
});
