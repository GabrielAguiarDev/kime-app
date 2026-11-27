import { toAppError } from '@infra/supabase';

/** Keep cached data usable offline, but never ignore invalid account/access data. */
export function sessionAccessError(error: unknown, hasData: boolean): unknown {
  if (!error) return null;
  const { code } = toAppError(error);
  return !hasData || ['not_authenticated', 'profile_not_found', 'academy_not_found', 'forbidden'].includes(code)
    ? error
    : null;
}
