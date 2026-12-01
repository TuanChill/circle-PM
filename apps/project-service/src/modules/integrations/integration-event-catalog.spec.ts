import {
  DEFAULT_INTEGRATION_EVENT_FILTER,
  INTEGRATION_EVENT_TYPES,
  isIntegrationEventType,
  issueActivityEventType,
  projectActivityEventType,
} from './integration-event-catalog';

describe('integration event catalog', () => {
  it('maps published project activities and ignores internal ones', () => {
    expect(projectActivityEventType('health_update')).toBe('project.health_update');
    expect(projectActivityEventType('milestone_toggled')).toBe(
      'project.milestone_toggled',
    );
    expect(projectActivityEventType('milestones_reordered')).toBeNull();
    expect(projectActivityEventType('members_changed')).toBeNull();
  });

  it('maps issue activities and ignores unknown ones', () => {
    expect(issueActivityEventType('status')).toBe('issue.status_changed');
    expect(issueActivityEventType('assignment')).toBe('issue.assigned');
    expect(issueActivityEventType('milestone')).toBeNull();
  });

  it('only defaults to known event types, with comments on', () => {
    expect(DEFAULT_INTEGRATION_EVENT_FILTER.every(isIntegrationEventType)).toBe(true);
    expect(DEFAULT_INTEGRATION_EVENT_FILTER).toContain('issue.commented');
    expect(new Set(INTEGRATION_EVENT_TYPES).size).toBe(INTEGRATION_EVENT_TYPES.length);
  });

  it('rejects non-catalog values', () => {
    expect(isIntegrationEventType('issue.deleted')).toBe(false);
    expect(isIntegrationEventType(42)).toBe(false);
  });
});
