import type { CookieOptions } from 'express';

export const REFRESH_TOKEN_COOKIE = 'refreshToken';
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function getCookieBaseOptions(): CookieOptions {
  const defaultSameSite =
    process.env.NODE_ENV === 'production' ? 'none' : 'lax';
  const configuredSameSite = (
    process.env.AUTH_COOKIE_SAME_SITE ?? defaultSameSite
  ).toLowerCase();
  let sameSite: 'lax' | 'strict' | 'none';

  if (
    configuredSameSite === 'lax' ||
    configuredSameSite === 'strict' ||
    configuredSameSite === 'none'
  ) {
    sameSite = configuredSameSite;
  } else {
    throw new Error(
      'AUTH_COOKIE_SAME_SITE must be "lax", "strict", or "none".',
    );
  }

  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || sameSite === 'none',
    sameSite,
    path: '/auth',
    ...(process.env.AUTH_COOKIE_DOMAIN
      ? { domain: process.env.AUTH_COOKIE_DOMAIN }
      : {}),
  };
}

export function getRefreshCookieOptions(): CookieOptions {
  return {
    ...getCookieBaseOptions(),
    maxAge: REFRESH_TOKEN_TTL_MS,
  };
}

export function getClearedRefreshCookieOptions(): CookieOptions {
  return getCookieBaseOptions();
}

export function readCookie(
  cookieHeader: string | undefined,
  name: string,
): string | undefined {
  if (!cookieHeader) return undefined;

  for (const cookie of cookieHeader.split(';')) {
    const separator = cookie.indexOf('=');
    if (separator < 0) continue;

    if (cookie.slice(0, separator).trim() === name) {
      return cookie.slice(separator + 1).trim();
    }
  }

  return undefined;
}
