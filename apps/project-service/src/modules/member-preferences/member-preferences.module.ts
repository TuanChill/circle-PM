import { Module } from '@nestjs/common';
import { MemberPreferencesController } from './member-preferences.controller';
import { MemberPreferencesService } from './member-preferences.service';

@Module({
  controllers: [MemberPreferencesController],
  providers: [MemberPreferencesService],
  exports: [MemberPreferencesService],
})
export class MemberPreferencesModule {}
