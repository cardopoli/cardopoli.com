// Optional public enquiry protection. Private Studio forms have their own authentication.
const VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const unavailable = {status:503, reason:'security-unavailable'};
const invalid = {status:403, reason:'challenge-required'};

export function enquirySecurity(env) {
  if (env.INBOX_TURNSTILE_ENABLED !== 'true') return {enabled:false};
  if (!env.INBOX_TURNSTILE_SITE_KEY || !env.TURNSTILE_SECRET) return null;
  return {enabled:true, siteKey:env.INBOX_TURNSTILE_SITE_KEY};
}

export async function verifyEnquiry(request, env, token) {
  const config = enquirySecurity(env);
  if (!config) return unavailable;
  if (!config.enabled) return null;
  if (new URL(request.url).origin !== 'https://cardopoli.com') return invalid;
  if (typeof token !== 'string' || !token.trim() || token.length > 2048) return invalid;
  try {
    const response = await fetch(VERIFY, {
      method:'POST', redirect:'manual', signal:AbortSignal.timeout(5000),
      headers:{'content-type':'application/json'},
      body:JSON.stringify({secret:env.TURNSTILE_SECRET, response:token}),
    });
    if (!response.ok) return unavailable;
    const result = await response.json();
    if (result?.['error-codes']?.includes('internal-error')) return unavailable;
    return result?.success === true && result.hostname === 'cardopoli.com' && result.action === 'enquiry' ? null : invalid;
  } catch {
    return unavailable;
  }
}

