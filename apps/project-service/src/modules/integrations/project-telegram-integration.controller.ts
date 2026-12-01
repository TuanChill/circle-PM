import { User } from '@app/common';
import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UpdateProjectTelegramSubscriptionDto } from './dto/update-project-telegram-subscription.dto';
import { ProjectTelegramIntegrationService } from './project-telegram-integration.service';

@ApiTags('Project Telegram integration')
@ApiBearerAuth()
@Controller('projects/:projectId/integrations/telegram')
export class ProjectTelegramIntegrationController {
  constructor(private readonly service: ProjectTelegramIntegrationService) {}

  @Get()
  @ApiOperation({ summary: 'List Telegram groups linked to the project' })
  list(@Param('projectId') projectId: string, @User('id') actorId: string) {
    return this.service.list(projectId, actorId);
  }

  @Post('link-codes')
  @ApiOperation({ summary: 'Create a one-time code to link a Telegram group' })
  createLinkCode(@Param('projectId') projectId: string, @User('id') actorId: string) {
    return this.service.createLinkCode(projectId, actorId);
  }

  @Patch(':subscriptionId')
  @ApiOperation({ summary: 'Change event filter or pause/resume a Telegram group' })
  update(
    @Param('projectId') projectId: string,
    @Param('subscriptionId') subscriptionId: string,
    @User('id') actorId: string,
    @Body() dto: UpdateProjectTelegramSubscriptionDto,
  ) {
    return this.service.update(projectId, subscriptionId, actorId, dto);
  }

  @Delete(':subscriptionId')
  @ApiOperation({ summary: 'Unlink a Telegram group from the project' })
  remove(
    @Param('projectId') projectId: string,
    @Param('subscriptionId') subscriptionId: string,
    @User('id') actorId: string,
  ) {
    return this.service.remove(projectId, subscriptionId, actorId);
  }
}
