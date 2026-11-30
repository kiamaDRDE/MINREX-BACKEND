import { describe, expect, it, jest } from '@jest/globals';
import type { Request, Response } from 'express';

import type { AuthorizationService } from '../authorization/authorization.service.js';
import { AuthController } from './auth.controller.js';
import type { AuthService } from './auth.service.js';

describe('AuthController — HttpOnly refresh cookie & web response hardening', () => {
  function createController() {
    const refreshExpires = new Date('2026-12-31T00:00:00.000Z');
    const sessionResult = {
      user: { id: 'user-1', email: 'citoyen@minrex.cm', status: 'ACTIVE' },
      accessToken: 'jwt-access-token',
      accessTokenExpiresAt: new Date('2026-11-30T15:00:00.000Z'),
      refreshToken: 'secret-refresh-token-value',
      refreshTokenExpiresAt: refreshExpires,
    };

    const authServiceMock = {
      login: jest.fn<() => Promise<typeof sessionResult>>().mockResolvedValue(sessionResult),
      refresh: jest.fn<() => Promise<typeof sessionResult>>().mockResolvedValue(sessionResult),
    } as unknown as AuthService;

    const authorizationServiceMock = {} as unknown as AuthorizationService;
    const controller = new AuthController(
      authServiceMock,
      authorizationServiceMock,
    );

    const cookieSpy = jest.fn();
    const setHeaderSpy = jest.fn();
    const responseMock = {
      cookie: cookieSpy,
      clearCookie: jest.fn(),
      setHeader: setHeaderSpy,
    } as unknown as Response;

    return { controller, cookieSpy, responseMock, sessionResult };
  }

  it('omits refreshToken from JSON body for web clients while setting HttpOnly cookie on login', async () => {
    const { controller, cookieSpy, responseMock } = createController();
    const webRequest = {
      ip: '127.0.0.1',
      secure: true,
      headers: { 'user-agent': 'vitest', 'x-forwarded-proto': 'https' },
      get: (name: string) => (name.toLowerCase() === 'x-minrex-client' ? 'web' : undefined),
    } as unknown as Request;

    const payload = await controller.login(
      { identifier: 'citoyen@minrex.cm', password: 'Password123!' },
      webRequest,
      responseMock,
    );

    expect(cookieSpy).toHaveBeenCalledWith(
      'minrex_refresh_token',
      'secret-refresh-token-value',
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
      }),
    );
    expect('refreshToken' in payload).toBe(false);
    expect(payload.accessToken).toBe('jwt-access-token');
  });

  it('omits refreshToken from JSON body for web clients on /auth/refresh', async () => {
    const { controller, cookieSpy, responseMock } = createController();
    const webRequest = {
      secure: false,
      cookies: { minrex_refresh_token: 'existing-refresh-token' },
      headers: {},
      body: {},
      get: (name: string) => (name.toLowerCase() === 'x-minrex-client' ? 'web' : undefined),
    } as unknown as Request;

    const payload = await controller.refresh(webRequest, responseMock);

    expect(cookieSpy).toHaveBeenCalledWith(
      'minrex_refresh_token',
      'secret-refresh-token-value',
      expect.objectContaining({
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        path: '/',
      }),
    );
    expect('refreshToken' in payload).toBe(false);
    expect(payload.accessToken).toBe('jwt-access-token');
  });
});
