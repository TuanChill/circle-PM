import { EntityManager, RequestContext } from '@mikro-orm/core';
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { planMentionEmails } from './mention-email-plan';
import {
  Issue,
  IssueComment,
  Member,
  Notification,
  NotificationPreference,
  Team,
  Workspace,
} from '../../data-access';
import {
  formatCommentExcerpt,
  type MentionEmailItem,
} from '../email/mention-email-templates';
import { SesMailerService } from '../email/ses-mailer.service';

const DISPATCH_INTERVAL_MS = 60_000;
/** Mentions older than this are never emailed (e.g. after a long outage). */
const LOOKBACK_MS = 24 * 60 * 60 * 1000;
const BATCH_SIZE = 500;

interface DispatchContext {
  members: Map<string, Member>;
  issues: Map<string, Issue>;
  commentTextById: Map<string, string>;
  nameByMemberId: Map<string, string>;
  workspaceSlugByTeamId: Map<string, string>;
  frontendUrl: string;
}

/**
 * Emails @mention notifications according to each recipient's preferences:
 * `immediate` → one email per mention (within ~1 minute), `digest` → one batched email.
 * Rows are claimed via `emailed_at` before sending, so concurrent instances never double-send.
 */
@Injectable()
export class MentionEmailScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MentionEmailScheduler.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly em: EntityManager,
    private readonly mailer: SesMailerService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.tick(), DISPATCH_INTERVAL_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await RequestContext.create(this.em, () => this.dispatchPending(new Date()));
    } catch (error) {
      const detail = error instanceof Error ? error.stack : String(error);
      this.logger.error('Mention email dispatch failed', detail);
    } finally {
      this.running = false;
    }
  }

  async dispatchPending(now: Date): Promise<void> {
    const frontendUrl = process.env.FRONTEND_URL?.trim().replace(/\/+$/, '');
    if (!this.mailer.isConfigured() || !frontendUrl) return;

    const pending = await this.em.find(
      Notification,
      {
        type: 'mention',
        read: false,
        emailedAt: null,
        createdAt: { $gte: new Date(now.getTime() - LOOKBACK_MS) },
      },
      { orderBy: { createdAt: 'ASC' }, limit: BATCH_SIZE },
    );
    if (pending.length === 0) return;

    const userIds = [...new Set(pending.map((n) => n.userId))];
    const preferences = await this.em.find(NotificationPreference, {
      memberId: { $in: userIds },
    });
    const plan = planMentionEmails(
      pending,
      new Map(preferences.map((p) => [p.memberId, p])),
      now,
    );
    const due = [...plan.immediate, ...[...plan.digests.values()].flat()];
    if (due.length === 0) return;

    const context = await this.loadContext(due, frontendUrl);
    for (const mention of plan.immediate) {
      // oxlint-disable-next-line no-await-in-loop -- send one at a time to stay under the SES send-rate limit
      await this.deliver(context, 'immediate', mention.userId, [mention], now);
    }
    for (const [userId, mentions] of plan.digests) {
      // oxlint-disable-next-line no-await-in-loop -- send one at a time to stay under the SES send-rate limit
      await this.deliver(context, 'digest', userId, mentions, now);
    }
  }

  private async deliver(
    context: DispatchContext,
    kind: 'immediate' | 'digest',
    userId: string,
    mentions: Notification[],
    now: Date,
  ): Promise<void> {
    const recipient = context.members.get(userId);
    if (!recipient?.email) return;

    const claimed = await this.claim(mentions, now);
    if (claimed.length === 0) return;

    const items = claimed.map((n) => this.toItem(context, n));
    const sent =
      kind === 'immediate'
        ? await this.mailer.sendMentionEmail(recipient.email, recipient.name, items[0])
        : await this.mailer.sendMentionDigestEmail(
            recipient.email,
            recipient.name,
            items,
          );
    if (!sent) await this.release(claimed);
  }

  private async claim(mentions: Notification[], now: Date): Promise<Notification[]> {
    // Per-row conditional updates: a row another instance already claimed matches 0 rows.
    const counts = await Promise.all(
      mentions.map((mention) =>
        this.em.nativeUpdate(
          Notification,
          { id: mention.id, emailedAt: null },
          { emailedAt: now },
        ),
      ),
    );
    return mentions.filter((_, index) => counts[index] > 0);
  }

  private async release(mentions: Notification[]): Promise<void> {
    await this.em.nativeUpdate(
      Notification,
      { id: { $in: mentions.map((m) => m.id) } },
      { emailedAt: null },
    );
  }

  private toItem(context: DispatchContext, mention: Notification): MentionEmailItem {
    const issue = context.issues.get(mention.issueIdentifier);
    const slug = issue ? context.workspaceSlugByTeamId.get(issue.teamId) : undefined;
    const commentText = mention.commentId
      ? context.commentTextById.get(mention.commentId)
      : undefined;
    const commentExcerpt = commentText
      ? formatCommentExcerpt(commentText, context.nameByMemberId)
      : undefined;
    return {
      actorName: context.members.get(mention.actorId)?.name || mention.actorId,
      issueIdentifier: mention.issueIdentifier,
      issueTitle: issue?.title ?? '',
      issueUrl: slug
        ? `${context.frontendUrl}/${encodeURIComponent(slug)}/issue/${encodeURIComponent(mention.issueIdentifier)}`
        : context.frontendUrl,
      ...(commentExcerpt ? { commentExcerpt } : {}),
    };
  }

  private async loadContext(
    mentions: Notification[],
    frontendUrl: string,
  ): Promise<DispatchContext> {
    const commentIds = [
      ...new Set(mentions.map((n) => n.commentId).filter((id): id is string => !!id)),
    ];
    const comments = commentIds.length
      ? await this.em.find(IssueComment, { id: { $in: commentIds } })
      : [];
    const commentTextById = new Map(
      comments.filter((c) => c.text).map((c) => [c.id, c.text as string]),
    );
    // Members tagged inside the comment text are loaded too, so `@id` renders as `@Name`.
    const taggedIds = [...commentTextById.values()].flatMap((text) =>
      [...text.matchAll(/@([a-z0-9_.-]+)/g)].map((match) => match[1]),
    );
    const memberIds = [
      ...new Set([...mentions.flatMap((n) => [n.userId, n.actorId]), ...taggedIds]),
    ];
    const identifiers = [...new Set(mentions.map((n) => n.issueIdentifier))];
    const [members, issues] = await Promise.all([
      this.em.find(Member, { id: { $in: memberIds } }),
      this.em.find(Issue, { identifier: { $in: identifiers } }),
    ]);
    const teamIds = [...new Set(issues.map((i) => i.teamId))];
    const teams = await this.em.find(Team, { id: { $in: teamIds } });
    const workspaceIds = [
      ...new Set(teams.map((t) => t.workspaceId).filter((id): id is string => !!id)),
    ];
    const workspaces = await this.em.find(Workspace, { id: { $in: workspaceIds } });
    const slugByWorkspaceId = new Map(workspaces.map((w) => [w.id, w.slug]));
    const workspaceSlugByTeamId = new Map<string, string>();
    for (const team of teams) {
      const slug = team.workspaceId ? slugByWorkspaceId.get(team.workspaceId) : undefined;
      if (slug) workspaceSlugByTeamId.set(team.id, slug);
    }
    return {
      members: new Map(members.map((m) => [m.id, m])),
      issues: new Map(issues.map((i) => [i.identifier, i])),
      commentTextById,
      nameByMemberId: new Map(members.map((m) => [m.id, m.name])),
      workspaceSlugByTeamId,
      frontendUrl,
    };
  }
}
