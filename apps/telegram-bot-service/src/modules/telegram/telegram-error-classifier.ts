import { TelegramApiError } from './telegram-api-client';

export type TelegramFailure =
  /**
   * Transient: try again later. `keepRetrying` marks failures that are not the group's
   * fault (rate limit, Telegram outage, network, bad token): they never use up attempts.
   */
  | { kind: 'retry'; errorCode: string; retryAfterSeconds: number; keepRetrying: boolean }
  /** Group became a supergroup: switch to the new chat id and retry. */
  | { kind: 'migrate'; errorCode: string; newChatId: string }
  /** Destination unusable (bot removed, chat gone): stop the subscription. */
  | { kind: 'disable'; errorCode: string }
  /** Message itself was rejected; retrying will not help. */
  | { kind: 'permanent'; errorCode: string };

const NO_RIGHTS_PATTERN =
  /not enough rights|have no rights|need administrator rights|chat_write_forbidden|topic_closed/;

export function classifyTelegramError(error: unknown): TelegramFailure {
  if (!(error instanceof TelegramApiError)) {
    return {
      kind: 'retry',
      errorCode: 'unexpected_error',
      retryAfterSeconds: 0,
      keepRetrying: false,
    };
  }
  const code = error.errorCode;
  const description = error.description.toLowerCase();

  if (error.parameters.migrate_to_chat_id !== undefined) {
    return {
      kind: 'migrate',
      errorCode: 'telegram_chat_migrated',
      newChatId: String(error.parameters.migrate_to_chat_id),
    };
  }
  if (code === 429) {
    return {
      kind: 'retry',
      errorCode: 'telegram_429',
      retryAfterSeconds: Math.max(1, Number(error.parameters.retry_after) || 1),
      keepRetrying: true,
    };
  }
  if (code === 403) return { kind: 'disable', errorCode: 'telegram_403' };
  if (code === 400 && description.includes('chat not found')) {
    return { kind: 'disable', errorCode: 'telegram_chat_not_found' };
  }
  // The bot is still in the group but may not post (restricted, read-only, closed topic).
  if (code === 400 && NO_RIGHTS_PATTERN.test(description)) {
    return { kind: 'disable', errorCode: 'telegram_no_rights' };
  }
  if (code === 400) return { kind: 'permanent', errorCode: 'telegram_400' };
  // 401/404 mean a wrong or revoked token: an operator problem, keep messages queued.
  if (code === 401 || code === 404) {
    return {
      kind: 'retry',
      errorCode: `telegram_${code}`,
      retryAfterSeconds: 60,
      keepRetrying: true,
    };
  }
  return {
    kind: 'retry',
    errorCode: code === 0 ? 'telegram_network' : `telegram_${code}`,
    retryAfterSeconds: 0,
    keepRetrying: code === 0 || code >= 500,
  };
}
