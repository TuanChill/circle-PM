import { TelegramApiError } from './telegram-api-client';
import { classifyTelegramError } from './telegram-error-classifier';

describe('classifyTelegramError', () => {
  it('honours retry_after on rate limits', () => {
    expect(
      classifyTelegramError(
        new TelegramApiError(429, 'Too Many Requests', { retry_after: 17 }),
      ),
    ).toEqual({
      kind: 'retry',
      errorCode: 'telegram_429',
      retryAfterSeconds: 17,
      keepRetrying: true,
    });
  });

  it('follows supergroup migration', () => {
    expect(
      classifyTelegramError(
        new TelegramApiError(400, 'group chat was upgraded to a supergroup chat', {
          migrate_to_chat_id: -1001234567890,
        }),
      ),
    ).toEqual({
      kind: 'migrate',
      errorCode: 'telegram_chat_migrated',
      newChatId: '-1001234567890',
    });
  });

  it('disables destinations the bot can no longer reach', () => {
    expect(classifyTelegramError(new TelegramApiError(403, 'bot was kicked')).kind).toBe(
      'disable',
    );
    expect(
      classifyTelegramError(new TelegramApiError(400, 'Bad Request: chat not found')),
    ).toEqual({ kind: 'disable', errorCode: 'telegram_chat_not_found' });
  });

  it('disables groups where the bot may no longer post', () => {
    expect(
      classifyTelegramError(
        new TelegramApiError(
          400,
          'Bad Request: not enough rights to send text messages to the chat',
        ),
      ),
    ).toEqual({ kind: 'disable', errorCode: 'telegram_no_rights' });
    expect(
      classifyTelegramError(new TelegramApiError(400, 'Bad Request: TOPIC_CLOSED')).kind,
    ).toBe('disable');
  });

  it('treats other bad requests as permanent', () => {
    expect(
      classifyTelegramError(new TelegramApiError(400, "can't parse entities")).kind,
    ).toBe('permanent');
  });

  it('retries network, server and token problems', () => {
    expect(classifyTelegramError(new TelegramApiError(0, 'network_error'))).toEqual({
      kind: 'retry',
      errorCode: 'telegram_network',
      retryAfterSeconds: 0,
      keepRetrying: true,
    });
    expect(classifyTelegramError(new TelegramApiError(502, 'Bad Gateway')).kind).toBe(
      'retry',
    );
    expect(classifyTelegramError(new TelegramApiError(401, 'Unauthorized'))).toEqual({
      kind: 'retry',
      errorCode: 'telegram_401',
      retryAfterSeconds: 60,
      keepRetrying: true,
    });
    expect(classifyTelegramError(new TelegramApiError(502, 'Bad Gateway'))).toMatchObject(
      {
        keepRetrying: true,
      },
    );
    expect(classifyTelegramError(new Error('boom'))).toMatchObject({
      kind: 'retry',
      keepRetrying: false,
    });
  });
});
