import AsyncStorage from '@react-native-async-storage/async-storage';
import { BACKGROUND_LOCATION_TASK } from '../src/services/BackgroundLocationTask';

let backgroundTask: ((event: {
  data?: { locations?: unknown[] };
  error?: unknown;
}) => Promise<void>) | null = null;

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-location', () => ({}));

jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn((name: string, handler: typeof backgroundTask) => {
    if (name === 'spotimaps-background-location') {
      backgroundTask = handler;
    }
  }),
}));

jest.mock('../src/services/OnTheGoService', () => ({
  appendOnTheGoReadings: jest.fn(),
}));

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

test('background location ignores readings when no active GPS owner exists', async () => {
  expect(BACKGROUND_LOCATION_TASK).toBe('spotimaps-background-location');

  await backgroundTask?.({
    data: {
      locations: [{
        timestamp: 3000,
        coords: { latitude: 47.65, longitude: -122.31 },
      }],
    },
  });

  expect(await AsyncStorage.getAllKeys()).toEqual([]);
});
