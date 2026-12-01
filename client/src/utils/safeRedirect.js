/**
 * Returns a same-site path to send the user to after login/registration.
 * Anything that could leave the site (//host, /\host, schemes, control
 * characters) falls back to the home page.
 */
export const safeRedirectPath = (value, fallback = '/') => {
  if (typeof value !== 'string') return fallback;
  const candidate = value.trim();
  if (!candidate.startsWith('/') || candidate.startsWith('//')) return fallback;
  if (candidate.includes('\\') ||/[\u0000-\u001f\u007f]/.test(candidate)) return fallback;
  if (candidate.length > 512) return fallback;
  try {
    const resolved = new URL(candidate, window.location.origin);
    if (resolved.origin !== window.location.origin) return fallback;
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return fallback;
  }
};
