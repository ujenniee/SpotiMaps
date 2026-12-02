import { render, waitFor } from '@testing-library/react-native';
import UsernameSection from '../src/components/UsernameSection';
import { getMyUsername } from '../src/services/ProfileService';

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    useFocusEffect: (callback: () => void | (() => void)) => {
      React.useEffect(() => callback(), []);
    },
  };
});

jest.mock('../src/services/ProfileService', () => ({
  USERNAME_RULES: '3–20 characters: lowercase letters, numbers, periods, or underscores',
  getMyUsername: jest.fn(),
  normalizeUsername: (value: string) => value.trim().toLowerCase(),
  updateMyUsername: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
});

test('loads the saved Supabase username', async () => {
  jest.mocked(getMyUsername).mockResolvedValue('saveduser');

  const screen = await render(<UsernameSection />);

  await waitFor(() => {
    expect(screen.getByLabelText('Username').props.value).toBe('saveduser');
  });
  expect(getMyUsername).toHaveBeenCalled();
});

test('shows a prompt when no username is saved', async () => {
  jest.mocked(getMyUsername).mockResolvedValue(null);

  const screen = await render(<UsernameSection />);

  expect(await screen.findByText('Pick a username so friends can find and add you.')).toBeTruthy();
});
