import { Module } from '@nestjs/common';
import { InboxController } from './inbox.controller';
import { InboxService } from './inbox.service';
import { MentionEmailScheduler } from './mention-email-scheduler';
import { SesMailerService } from '../email/ses-mailer.service';
import { IssuesModule } from '../issues/issues.module';

@Module({
  imports: [IssuesModule],
  controllers: [InboxController],
  providers: [InboxService, MentionEmailScheduler, SesMailerService],
  exports: [InboxService],
})
export class InboxModule {}
