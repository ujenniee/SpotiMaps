import React from 'react';
import { render, screen } from '@testing-library/react-native';
import App from '../App';

jest.mock('expo-constants', () => ({ __esModule: true, default: { appOwnership: 'standalone' } }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@react-navigation/native', () => ({
  NavigationContainer: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@react-navigation/bottom-tabs', () => ({
  createBottomTabNavigator: () => ({
    Navigator: ({ children }: { children: React.ReactNode }) => children,
    Screen: () => null,
  }),
}));
jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(),
  getBackgroundPermissionsAsync: jest.fn(),
}));
jest.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: jest.fn(),
      signOut: jest.fn(),
      onAuthStateChange: jest.fn(() => ({
        data: { subscription: { unsubscribe: jest.fn() } },
      })),
    },
  },
}));
jest.mock('../src/services/SupabaseAuthService', () => ({
  getSupabaseSession: jest.fn().mockResolvedValue(null),
  signInWithEmail: jest.fn(),
  signUpWithEmail: jest.fn(),
}));
jest.mock('../src/services/SpotifyAuthService', () => ({
  connectSpotifyAccount: jest.fn(),
  disconnectSpotifyAccount: jest.fn(),
}));
jest.mock('../src/services/SpotifyHistoryService', () => ({
  SpotifyHistoryError: class extends Error {},
  syncListeningHistory: jest.fn(),
}));
jest.mock('../src/services/LocationService', () => ({
  startTracking: jest.fn(),
  stopTracking: jest.fn(),
  startBackgroundTracking: jest.fn(),
  stopBackgroundTracking: jest.fn(),
  isBackgroundTracking: jest.fn(),
  setGPSOwner: jest.fn(),
  clearGPSOwner: jest.fn(),
  syncPendingGPSReadings: jest.fn(),
}));
jest.mock('../src/services/PrivacySettingsService', () => ({
  getPrivacySettings: jest.fn(),
  updatePrivacySettings: jest.fn(),
}));
jest.mock('../src/components/LocationAvailabilityAlert', () => () => null);
jest.mock('../src/screens/SpotifyConnectScreen', () => () => null);
jest.mock('../src/screens/LocationPermissionScreen', () => () => null);
jest.mock('../src/screens/MapScreen', () => () => null);
jest.mock('../src/screens/RouteScreen', () => () => null);
jest.mock('../src/screens/FriendScreen', () => () => null);
jest.mock('../src/screens/FriendMapScreen', () => () => null);
jest.mock('../src/screens/PrivacyScreen', () => () => null);

test('starts the app and shows the sign-up screen when no session exists', async () => {
  await render(React.createElement(App));

  expect(await screen.findByPlaceholderText('email')).toBeTruthy();
  expect(screen.getByPlaceholderText('password')).toBeTruthy();
  expect(screen.getByText('Create account')).toBeTruthy();
});
