import { ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayUnique, IsArray, IsIn, IsOptional } from 'class-validator';
import { INTEGRATION_EVENT_TYPES } from '../integration-event-catalog';

export class UpdateProjectTelegramSubscriptionDto {
  @ApiPropertyOptional({
    description: 'Event types this Telegram group receives',
    enum: INTEGRATION_EVENT_TYPES,
    isArray: true,
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(INTEGRATION_EVENT_TYPES.length)
  @IsIn(INTEGRATION_EVENT_TYPES, { each: true })
  eventFilter?: string[];

  @ApiPropertyOptional({
    enum: ['active', 'disabled'],
    description: 'Pause or resume notifications; also re-enables a group after fixing it',
  })
  @IsOptional()
  @IsIn(['active', 'disabled'])
  status?: 'active' | 'disabled';
}
