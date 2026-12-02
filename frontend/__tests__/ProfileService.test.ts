import {
  normalizeUsername,
  validateUsername,
  updateMyUsername,
} from '../src/services/ProfileService';
import { supabase } from '../src/lib/supabase';

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: jest.fn(),
    },
    from: jest.fn(),
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
});

test('normalizes usernames and reports validation and duplicate-name errors', async () => {
  expect(normalizeUsername('  Alex_One  ')).toBe('alex_one');
  expect(validateUsername('ab')).toContain('3–20 characters');
  expect(validateUsername('valid.user_1')).toBeNull();

  jest.mocked(supabase.auth.getUser).mockResolvedValue({
    data: { user: { id: 'user-1' } },
    error: null,
  } as never);

  const single = jest.fn().mockResolvedValue({
    data: null,
    error: { code: '23505', message: 'duplicate key' },
  });
  const select = jest.fn(() => ({ single }));
  const eq = jest.fn(() => ({ select }));
  const update = jest.fn(() => ({ eq }));
  jest.mocked(supabase.from).mockReturnValue({ update } as never);

  await expect(updateMyUsername(' Taken.Name ')).resolves.toEqual({
    ok: false,
    error: 'That username is already taken. Try another one.',
  });

  expect(update).toHaveBeenCalledWith({ username: 'taken.name' });
});
