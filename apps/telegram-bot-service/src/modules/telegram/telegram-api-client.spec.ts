import { ConfigService } from '@nestjs/config';
import { TelegramApiClient, TelegramApiError } from './telegram-api-client';

const TOKEN = '123456:SECRET-token-value';

function client(token = TOKEN) {
  return new TelegramApiClient({
    get: (key: string) => (key === 'app.botToken' ? token : undefined),
  } as ConfigService);
}

describe('TelegramApiClient', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('returns the result of successful calls', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      json: async () => ({ ok: true, result: { message_id: 7 } }),
    }) as never;
    await expect(client().call('sendMessage', { chat_id: 1 })).resolves.toEqual({
      message_id: 7,
    });
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe(`https://api.telegram.org/bot${TOKEN}/sendMessage`);
    expect(JSON.parse(init.body)).toEqual({ chat_id: 1 });
  });

  it('surfaces Telegram errors with parameters and without the token', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 429,
      json: async () => ({
        ok: false,
        error_code: 429,
        description: 'Too Many Requests: retry after 5',
        parameters: { retry_after: 5 },
      }),
    }) as never;
    const error = await client()
      .call('sendMessage', {})
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(TelegramApiError);
    expect(error).toMatchObject({ errorCode: 429, parameters: { retry_after: 5 } });
    expect(JSON.stringify(error)).not.toContain('SECRET');
    expect(String((error as Error).message)).not.toContain('SECRET');
  });

  it('maps network failures without leaking the URL', async () => {
    global.fetch = jest
      .fn()
      .mockRejectedValue(
        new TypeError(`fetch failed for https://api.telegram.org/bot${TOKEN}/x`),
      ) as never;
    const error = (await client()
      .call('getMe', {})
      .catch((caught: unknown) => caught)) as TelegramApiError;
    expect(error.errorCode).toBe(0);
    expect(error.description).toBe('network_error');
    expect(`${error.message} ${error.description}`).not.toContain('SECRET');
  });

  it('refuses to call without a token', async () => {
    const unconfigured = client('');
    expect(unconfigured.isConfigured()).toBe(false);
    await expect(unconfigured.call('getMe', {})).rejects.toBeInstanceOf(TelegramApiError);
  });
});
