import { EntityManager } from '@mikro-orm/core';
import { issueActivityEventType } from '../integrations/integration-event-catalog';
import { publishIntegrationEvent } from '../integrations/integration-event-publisher';

export interface IssueActivityIntegrationInput {
  issue: { identifier: string; title: string; projectId?: string | null };
  actorId: string;
  /** `IssueActivity.event` value, or 'comment' for new comments. */
  event: string;
  summary: string;
  correlationId?: string | null;
}

/**
 * Queues integration notifications for an issue activity. Must run before the flush that
 * persists the activity so both commit together.
 */
export async function publishIssueActivity(
  em: EntityManager,
  input: IssueActivityIntegrationInput,
): Promise<void> {
  const eventType =
    input.event === 'comment' ? 'issue.commented' : issueActivityEventType(input.event);
  if (!eventType) return;
  await publishIntegrationEvent(em, {
    projectId: input.issue.projectId,
    eventType,
    actorId: input.actorId,
    summary: input.summary,
    issue: { identifier: input.issue.identifier, title: input.issue.title },
    correlationId: input.correlationId,
  });
}

const COMMENT_PREVIEW_LENGTH = 300;

export function commentSummary(text: string): string {
  const preview = text.trim().replace(/\s+/g, ' ');
  if (!preview) return 'commented';
  return preview.length > COMMENT_PREVIEW_LENGTH
    ? `commented: ${preview.slice(0, COMMENT_PREVIEW_LENGTH)}…`
    : `commented: ${preview}`;
}
