import { render, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import LocationPermissionScreen from '../src/screens/LocationPermissionScreen';
import { getLocationPermission } from '../src/services/LocationService';

jest.mock('expo-location', () => ({
  hasServicesEnabledAsync: jest.fn(),
}));
jest.mock('../src/services/LocationService', () => ({
  getLocationPermission: jest.fn(),
  requestLocationPermission: jest.fn(),
}));
jest.mock('@expo/vector-icons', () => ({
  MaterialCommunityIcons: () => null,
}));

beforeEach(() => {
  jest.clearAllMocks();
});

test('completes location onboarding immediately when permission and services are available', async () => {
  jest.mocked(Location.hasServicesEnabledAsync).mockResolvedValue(true);
  jest.mocked(getLocationPermission).mockResolvedValue({
    granted: true,
    canAskAgain: true,
  });
  const onDone = jest.fn();

  await render(<LocationPermissionScreen onDone={onDone} />);

  await waitFor(() => {
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
