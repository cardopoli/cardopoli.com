// Single site-local switch. Passcodes remain the default and rollback path.
export const CLIENT_ORIGIN = 'https://cardopoli.com';
export const reservedClient = slug => ['leads','links','sheet','notes','note','tasks','dle-notes','dle-tasker'].includes(slug);
export const clientSlugValid = slug => typeof slug === 'string' && /^[a-z0-9-]{1,40}$/.test(slug) && !reservedClient(slug);
export function clientSigninMode(env, slug) {
  const mode = env.CLIENT_SIGNIN_MODE;
  if (!mode || mode === 'passcode') return 'passcode';
  if (mode === 'pilot') return slug === 'test' ? 'email' : 'passcode';
  if (mode === 'email') return 'email';
  return 'disabled'; // a mistyped switch must not silently reopen passcode access
}
