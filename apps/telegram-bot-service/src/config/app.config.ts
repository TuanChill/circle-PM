import { registerAs } from '@nestjs/config';

export const getAppConfig = () => ({
  appName: process.env.TELEGRAM_BOT_SERVICE_APP_NAME || 'Telegram Bot Service',
  appPort: Number(process.env.TELEGRAM_BOT_SERVICE_APP_PORT) || 3306,
  /** Bot token from BotFather. Secret: never log it or put it in error messages. */
  botToken: process.env.TELEGRAM_BOT_TOKEN || '',
  workerPollIntervalMs: Number(process.env.TELEGRAM_BOT_POLL_INTERVAL_MS) || 3000,
  /** Origin used to build links in messages, e.g. https://pm.example.com. */
  webBaseUrl: (process.env.CIRCLE_WEB_URL || 'http://localhost:3001').replace(/\/+$/, ''),
});

export const appConfiguration = registerAs('app', getAppConfig);
