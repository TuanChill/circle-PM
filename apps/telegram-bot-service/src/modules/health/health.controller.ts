import { Controller, Get } from '@nestjs/common';
import { TelegramDeliveryWorker } from '../telegram/telegram-delivery-worker';
import { TelegramUpdatePoller } from '../telegram/telegram-update-poller';

/** Operational status only: no token, chat ids or message content. */
@Controller('health')
export class HealthController {
  constructor(
    private readonly worker: TelegramDeliveryWorker,
    private readonly poller: TelegramUpdatePoller,
  ) {}

  @Get()
  getHealth() {
    return { ...this.worker.getHealth(), ...this.poller.getHealth() };
  }
}
