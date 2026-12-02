import {
  signInWithEmail,
  signUpWithEmail,
  getSupabaseSession,
} from '../src/services/SupabaseAuthService';
import { supabase } from '../src/lib/supabase';

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      signOut: jest.fn(),
      getSession: jest.fn(),
    },
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
});

test('rejects incomplete auth input and requires an active sign-in session', async () => {
  await expect(signInWithEmail('', 'password')).resolves.toEqual({
    ok: false,
    error: 'Email and password are required.',
  });
  await expect(signUpWithEmail('alex@example.com', '')).resolves.toEqual({
    ok: false,
    error: 'Email and password are required.',
  });

  jest.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
    data: { user: null, session: null },
    error: null,
  } as never);

  await expect(signInWithEmail('alex@example.com', 'password')).resolves.toEqual({
    ok: false,
    error: 'Login did not create an active session. Please try again.',
  });
});
