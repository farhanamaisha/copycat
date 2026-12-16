import { getRefreshCookieOptions } from './auth-cookie.util';

describe('refresh cookie options', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalSameSite = process.env.AUTH_COOKIE_SAME_SITE;

  afterEach(() => {
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }

    if (originalSameSite === undefined) {
      delete process.env.AUTH_COOKIE_SAME_SITE;
    } else {
      process.env.AUTH_COOKIE_SAME_SITE = originalSameSite;
    }
  });

  it('uses a secure cross-site cookie by default in production', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.AUTH_COOKIE_SAME_SITE;

    expect(getRefreshCookieOptions()).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/auth',
    });
  });

  it('keeps the lax cookie default in development', () => {
    process.env.NODE_ENV = 'development';
    delete process.env.AUTH_COOKIE_SAME_SITE;

    expect(getRefreshCookieOptions()).toMatchObject({
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/auth',
    });
  });
});
