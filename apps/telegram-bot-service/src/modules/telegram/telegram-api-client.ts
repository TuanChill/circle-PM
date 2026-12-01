import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const TELEGRAM_API_ORIGIN = 'https://api.telegram.org';
const DEFAULT_TIMEOUT_MS = 15_000;

/** Subset of Telegram's `ResponseParameters` used for retry and chat migration. */
export interface TelegramResponseParameters {
  retry_after?: number;
  migrate_to_chat_id?: number;
}

/**
 * Error from the Bot API or the network. Carries only status, code and Telegram's
 * description — never the request URL, which contains the bot token.
 */
export class TelegramApiError extends Error {
  constructor(
    /** HTTP-like error code from Telegram; 0 for network/timeouts. */
    readonly errorCode: number,
    readonly description: string,
    readonly parameters: TelegramResponseParameters = {},
  ) {
    super(`Telegram API error ${errorCode}`);
    this.name = 'TelegramApiError';
  }
}

interface TelegramEnvelope<T> {
  ok: boolean;
  result?: T;
  error_code?: number;
  description?: string;
  parameters?: TelegramResponseParameters;
}

@Injectable()
export class TelegramApiClient {
  private readonly token: string;

  constructor(configService: ConfigService) {
    this.token = configService.get<string>('app.botToken') || '';
  }

  isConfigured(): boolean {
    return this.token.length > 0;
  }

  async call<T>(
    method: string,
    body: Record<string, unknown>,
    options: { timeoutMs?: number; signal?: AbortSignal } = {},
  ): Promise<T> {
    if (!this.isConfigured()) {
      throw new TelegramApiError(0, 'Telegram bot token is not configured');
    }
    const timeout = AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    const signal = options.signal ? AbortSignal.any([timeout, options.signal]) : timeout;

    let response: Response;
    try {
      response = await fetch(`${TELEGRAM_API_ORIGIN}/bot${this.token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal,
      });
    } catch (error) {
      const aborted = error instanceof Error && error.name === 'AbortError';
      throw new TelegramApiError(0, aborted ? 'request_aborted' : 'network_error');
    }

    let envelope: TelegramEnvelope<T>;
    try {
      envelope = (await response.json()) as TelegramEnvelope<T>;
    } catch {
      throw new TelegramApiError(response.status || 0, 'invalid_response');
    }
    if (!envelope.ok) {
      throw new TelegramApiError(
        envelope.error_code ?? response.status,
        String(envelope.description ?? '').slice(0, 200),
        envelope.parameters ?? {},
      );
    }
    return envelope.result as T;
  }
}
