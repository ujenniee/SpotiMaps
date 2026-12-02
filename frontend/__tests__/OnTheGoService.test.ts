import AsyncStorage from '@react-native-async-storage/async-storage';
import {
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
