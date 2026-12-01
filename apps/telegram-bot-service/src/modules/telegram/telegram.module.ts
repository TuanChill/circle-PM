import { Module } from '@nestjs/common';
import { TelegramApiClient } from './telegram-api-client';
import { TelegramDeliveryWorker } from './telegram-delivery-worker';
import { TelegramUpdatePoller } from './telegram-update-poller';

@Module({
  providers: [TelegramApiClient, TelegramDeliveryWorker, TelegramUpdatePoller],
  exports: [TelegramDeliveryWorker, TelegramUpdatePoller],
})
export class TelegramModule {}
