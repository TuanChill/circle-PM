import { EntityManager } from '@mikro-orm/core';
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UpdateProjectTelegramSubscriptionDto } from './dto/update-project-telegram-subscription.dto';
import {
  DEFAULT_INTEGRATION_EVENT_FILTER,
  INTEGRATION_EVENT_TYPES,
} from './integration-event-catalog';
import { IntegrationLinkCodeService } from './integration-link-code.service';
import { cancelPendingDeliveries } from './integration-subscription-state';
import {
  IntegrationSubscription,
  Project,
  ProjectTeam,
  Team,
  TeamMember,
  Workspace,
  WorkspaceMember,
} from '../../data-access';
import { canManageTeamRole } from '../access-control';
import { WorkspacesService } from '../workspaces/workspaces.service';

const LINK_CODES_PER_HOUR = 10;

interface ProjectIntegrationAccess {
  project: Project;
  workspaceId: string;
  canManage: boolean;
}

/** Project-scoped management of Telegram groups (HTTP API behind project settings). */
@Injectable()
export class ProjectTelegramIntegrationService {
  constructor(
    private readonly em: EntityManager,
    private readonly workspacesService: WorkspacesService,
    private readonly linkCodes: IntegrationLinkCodeService,
    private readonly configService: ConfigService,
  ) {}

  async list(projectId: string, actorId: string) {
    const access = await this.resolveAccess(projectId, actorId);
    const subscriptions = await this.em.find(
      IntegrationSubscription,
      { channel: 'telegram', scopeType: 'project', scopeId: access.project.id },
      { orderBy: { createdAt: 'ASC' } },
    );
    return {
      canManage: access.canManage,
      botUsername: this.botUsername(),
      eventTypes: INTEGRATION_EVENT_TYPES,
      defaultEventFilter: DEFAULT_INTEGRATION_EVENT_FILTER,
      subscriptions: subscriptions.map((subscription) => this.toResponse(subscription)),
    };
  }

  async createLinkCode(projectId: string, actorId: string) {
    const access = await this.resolveAccess(projectId, actorId, true);
    const recent = await this.linkCodes.countRecent(
      access.project.id,
      new Date(Date.now() - 60 * 60 * 1000),
    );
    if (recent >= LINK_CODES_PER_HOUR) {
      throw new HttpException(
        'Too many link codes for this project. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const { code, expiresAt } = await this.linkCodes.create({
      workspaceId: access.workspaceId,
      projectId: access.project.id,
      channel: 'telegram',
      createdBy: actorId,
    });
    return { code, expiresAt, botUsername: this.botUsername(), command: `/link ${code}` };
  }

  async update(
    projectId: string,
    subscriptionId: string,
    actorId: string,
    dto: UpdateProjectTelegramSubscriptionDto,
  ) {
    const access = await this.resolveAccess(projectId, actorId, true);
    if (dto.eventFilter === undefined && dto.status === undefined) {
      throw new BadRequestException('Nothing to update');
    }
    return this.em.transactional(async (tx) => {
      const subscription = await this.findSubscription(tx, access, subscriptionId);
      if (dto.eventFilter !== undefined) subscription.eventFilter = [...dto.eventFilter];
      if (dto.status === 'disabled' && subscription.status !== 'disabled') {
        subscription.status = 'disabled';
        await cancelPendingDeliveries(tx, [subscription.id], 'subscription_disabled');
      } else if (dto.status === 'active') {
        subscription.status = 'active';
        subscription.lastErrorCode = null;
      }
      await tx.flush();
      return this.toResponse(subscription);
    });
  }

  async remove(projectId: string, subscriptionId: string, actorId: string) {
    const access = await this.resolveAccess(projectId, actorId, true);
    await this.em.transactional(async (tx) => {
      const subscription = await this.findSubscription(tx, access, subscriptionId);
      await cancelPendingDeliveries(tx, [subscription.id], 'subscription_removed');
      tx.remove(subscription);
    });
    return { success: true };
  }

  private async findSubscription(
    em: EntityManager,
    access: ProjectIntegrationAccess,
    subscriptionId: string,
  ) {
    const subscription = await em.findOne(IntegrationSubscription, {
      id: subscriptionId,
      channel: 'telegram',
      scopeType: 'project',
      scopeId: access.project.id,
      workspaceId: access.workspaceId,
    });
    if (!subscription) throw new NotFoundException('Telegram group not found');
    return subscription;
  }

  /**
   * Read: anyone who can see the project. Manage: workspace owner/admin, lead/admin of
   * the project's team, or the project lead. Hidden projects are reported as missing.
   */
  private async resolveAccess(
    projectId: string,
    actorId: string,
    requireManage = false,
  ): Promise<ProjectIntegrationAccess> {
    const notFound = new NotFoundException(`Project ${projectId} not found`);
    const project = await this.em.findOne(Project, { id: projectId });
    if (!project) throw notFound;

    const [links, accessibleTeamIds, team] = await Promise.all([
      this.em.find(ProjectTeam, { projectId: project.id }),
      this.workspacesService.getAccessibleTeamIds(actorId),
      this.em.findOne(Team, { id: project.teamId }),
    ]);
    const projectTeamIds = new Set([project.teamId, ...links.map((link) => link.teamId)]);
    if (![...projectTeamIds].some((teamId) => accessibleTeamIds.includes(teamId))) {
      throw notFound;
    }
    const workspaceId = team?.workspaceId;
    if (!workspaceId) throw notFound;

    const [workspace, workspaceMembership, teamMembership] = await Promise.all([
      this.em.findOne(Workspace, { id: workspaceId }),
      this.em.findOne(WorkspaceMember, { workspaceId, memberId: actorId }),
      this.em.findOne(TeamMember, { teamId: project.teamId, memberId: actorId }),
    ]);
    const canManage =
      workspace?.ownerId === actorId ||
      project.leadId === actorId ||
      canManageTeamRole(workspaceMembership?.role, teamMembership?.role);
    if (requireManage && !canManage) {
      throw new HttpException(
        'Only workspace admins, team leads, or the project lead can manage Telegram groups',
        HttpStatus.FORBIDDEN,
      );
    }
    return { project, workspaceId, canManage };
  }

  private toResponse(subscription: IntegrationSubscription) {
    return {
      id: subscription.id,
      chatTitle: subscription.destinationName ?? null,
      status: subscription.status,
      eventFilter: subscription.eventFilter,
      lastErrorCode: subscription.lastErrorCode ?? null,
      createdAt: subscription.createdAt,
      updatedAt: subscription.updatedAt,
    };
  }

  private botUsername() {
    return this.configService.get<string>('app.telegramBotUsername') || null;
  }
}
