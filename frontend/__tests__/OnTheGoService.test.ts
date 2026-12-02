import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  appendOnTheGoReadings,
  startOnTheGoSession,
  type OnTheGoSession,
} from '../src/services/OnTheGoService';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('does not start a second On-the-Go session for the same user', async () => {
  await expect(startOnTheGoSession('')).rejects.toThrow(
    'You must be logged in to start a trip.',
  );

  await AsyncStorage.setItem(
    'spotimaps-on-the-go-active:user-1',
    JSON.stringify({
      id: 'existing-trip',
      userId: 'user-1',
      startedAt: 100,
      endedAt: null,
      readings: [],
    } satisfies OnTheGoSession),
  );

  await expect(startOnTheGoSession('user-1')).rejects.toThrow(
    'An On-the-Go session is already active.',
  );
  expect(await AsyncStorage.getItem('spotimaps-on-the-go-active:user-1')).toContain(
    'existing-trip',
  );
});

test('creates one empty active On-the-Go session with stable ownership', async () => {
  jest.spyOn(Date, 'now').mockReturnValue(1700000000000);

  const session = await startOnTheGoSession('user-1');

  expect(session).toMatchObject({
    userId: 'user-1',
    startedAt: 1700000000000,
    endedAt: null,
    readings: [],
  });
  expect(session.id).toMatch(/^1700000000000-/);
  expect(JSON.parse(
    (await AsyncStorage.getItem('spotimaps-on-the-go-active:user-1'))!,
  )).toEqual(session);
});

test('appends only valid, in-session, unique On-the-Go readings', async () => {
  await AsyncStorage.setItem(
    'spotimaps-on-the-go-active:user-1',
    JSON.stringify({
      id: 'trip-1',
      userId: 'user-1',
      startedAt: 1000,
      endedAt: null,
      readings: [
        { latitude: 47.65, longitude: -122.31, timestamp: 2000 },
      ],
    } satisfies OnTheGoSession),
  );

  await appendOnTheGoReadings('user-1', [
    { latitude: 47.66, longitude: -122.30, timestamp: 3000 },
    { latitude: 47.67, longitude: -122.29, timestamp: 2000 },
    { latitude: 91, longitude: 0, timestamp: 2500 },
    { latitude: 47.68, longitude: -122.28, timestamp: 500 },
  ]);

  const session = JSON.parse(
    (await AsyncStorage.getItem('spotimaps-on-the-go-active:user-1'))!,
  ) as OnTheGoSession;

  expect(session.readings).toEqual([
    { latitude: 47.65, longitude: -122.31, timestamp: 2000 },
    { latitude: 47.66, longitude: -122.30, timestamp: 3000 },
  ]);
});
