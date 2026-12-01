/**
 * Event types that integrations (Telegram today) can subscribe to. Subscriptions store a
 * subset of these as their filter; anything not listed here is never published.
 */
// No `project.created`: a project has no linked groups at the moment it is created.
export const INTEGRATION_EVENT_TYPES = [
  'project.updated',
  'project.health_update',
  'project.milestone_added',
  'project.milestone_updated',
  'project.milestone_deleted',
  'project.milestone_toggled',
  'project.deleted',
  'issue.created',
  'issue.status_changed',
  'issue.assigned',
  'issue.priority_changed',
  'issue.title_changed',
  'issue.description_changed',
  'issue.estimate_changed',
  'issue.commented',
] as const;

export type IntegrationEventType = (typeof INTEGRATION_EVENT_TYPES)[number];

/** Filter applied to newly linked destinations; admins can change it per subscription. */
export const DEFAULT_INTEGRATION_EVENT_FILTER: readonly IntegrationEventType[] = [
  'project.health_update',
  'project.milestone_added',
  'project.milestone_toggled',
  'project.deleted',
  'issue.created',
  'issue.status_changed',
  'issue.assigned',
  'issue.commented',
];

const PROJECT_ACTIVITY_EVENT_TYPES: Readonly<Record<string, IntegrationEventType>> = {
  updated: 'project.updated',
  health_update: 'project.health_update',
  milestone_added: 'project.milestone_added',
  milestone_updated: 'project.milestone_updated',
  milestone_deleted: 'project.milestone_deleted',
  milestone_toggled: 'project.milestone_toggled',
  deleted: 'project.deleted',
};

const ISSUE_ACTIVITY_EVENT_TYPES: Readonly<Record<string, IntegrationEventType>> = {
  created: 'issue.created',
  status: 'issue.status_changed',
  assignment: 'issue.assigned',
  priority: 'issue.priority_changed',
  title: 'issue.title_changed',
  description: 'issue.description_changed',
  estimate: 'issue.estimate_changed',
};

/** Maps a `ProjectActivity.event` to an integration event type, or null when not published. */
export function projectActivityEventType(event: string): IntegrationEventType | null {
  return PROJECT_ACTIVITY_EVENT_TYPES[event] ?? null;
}

/** Maps an `IssueActivity.event` to an integration event type, or null when not published. */
export function issueActivityEventType(event: string): IntegrationEventType | null {
  return ISSUE_ACTIVITY_EVENT_TYPES[event] ?? null;
}

export function isIntegrationEventType(value: unknown): value is IntegrationEventType {
  return (
    typeof value === 'string' &&
    (INTEGRATION_EVENT_TYPES as readonly string[]).includes(value)
  );
}
