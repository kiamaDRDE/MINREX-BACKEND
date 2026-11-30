import { afterEach, describe, expect, it, jest } from '@jest/globals';
import type { ConfigService } from '@nestjs/config';

import { GeminiProvider } from './gemini.provider.js';

describe('GeminiProvider', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('applies AI_TEMPERATURE, AI_MAX_OUTPUT_TOKENS and AI_REQUEST_TIMEOUT_MS from config', async () => {
    const configMock = {
      get: jest.fn((key: string) => {
        const values: Record<string, unknown> = {
          AI_API_KEY: 'test-gemini-key',
          AI_MODEL: 'gemini-2.0-flash',
          AI_TEMPERATURE: 0.45,
          AI_MAX_OUTPUT_TOKENS: 2048,
          AI_REQUEST_TIMEOUT_MS: 22000,
        };
        return values[key];
      }),
    } as unknown as ConfigService;

    const timeoutSpy = jest.spyOn(AbortSignal, 'timeout');
    const fetchMock = jest.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: { parts: [{ text: 'Réponse officielle MINREX.' }] },
            finishReason: 'STOP',
          },
        ],
      }),
    } as unknown as Response);
    global.fetch = fetchMock;

    const provider = new GeminiProvider(configMock);
    const output = await provider.generate({
      messages: [{ role: 'user', content: 'Aide consulaire' }],
    });

    expect(output.text).toBe('Réponse officielle MINREX.');
    expect(timeoutSpy).toHaveBeenCalledWith(22000);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const requestInit = fetchMock.mock.calls[0]?.[1];
    const rawBody = typeof requestInit?.body === 'string' ? requestInit.body : '{}';
    const parsedBody = JSON.parse(rawBody) as {
      generationConfig: { temperature: number; maxOutputTokens: number };
    };
    expect(parsedBody.generationConfig).toEqual({
      temperature: 0.45,
      maxOutputTokens: 2048,
    });
  });

  it('falls back to legacy AI_TIMEOUT_MS when AI_REQUEST_TIMEOUT_MS is unset', async () => {
    const configMock = {
      get: jest.fn((key: string) => {
        const values: Record<string, unknown> = {
          GEMINI_API_KEY: 'legacy-key',
          AI_TIMEOUT_MS: 18000,
        };
        return values[key];
      }),
    } as unknown as ConfigService;

    const timeoutSpy = jest.spyOn(AbortSignal, 'timeout');
    global.fetch = jest.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: { parts: [{ text: 'OK' }] },
            finishReason: 'STOP',
          },
        ],
      }),
    } as unknown as Response);

    const provider = new GeminiProvider(configMock);
    await provider.generate({
      messages: [{ role: 'user', content: 'Test' }],
    });

    expect(timeoutSpy).toHaveBeenCalledWith(18000);
  });
});
