import { AppError, toAppError } from '@infra/supabase/supabaseError';

import { sessionAccessError } from '../sessionAccessError';

jest.mock('@infra/supabase', () => jest.requireActual('@infra/supabase/supabaseError'));

describe('session access recovery', () => {
  it.each(['profile_not_found', 'academy_not_found', 'not_authenticated', 'forbidden'] as const)(
    'blocks access for %s even with cached data', (code) => {
      const error = new AppError(code);
      expect(sessionAccessError(error, true)).toBe(error);
    },
  );
  it('keeps cached data usable for transient network errors', () => {
    expect(sessionAccessError(new AppError('network'), true)).toBeNull();
  });
  it('shows recovery when initial loading failed', () => {
    const error = new AppError('network');
    expect(sessionAccessError(error, false)).toBe(error);
  });
  it('does not block a successful response', () => {
    expect(sessionAccessError(null, false)).toBeNull();
  });
  it.each(['user_not_found', 'session_not_found', 'refresh_token_not_found', 'bad_jwt', 'PGRST301'])(
    'recognizes invalid sessions: %s', (code) => {
      expect(toAppError({ code }).code).toBe('not_authenticated');
    },
  );
  it('does not treat an unrelated missing item as a broken session', () => {
    expect(sessionAccessError(new AppError('not_found'), true)).toBeNull();
  });
});
