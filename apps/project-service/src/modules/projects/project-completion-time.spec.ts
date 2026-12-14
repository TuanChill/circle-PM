import { nextProjectCompletedAt } from './project-completion-time';

describe('nextProjectCompletedAt', () => {
  const now = new Date('2026-12-02T10:00:00.000Z');
  const earlier = new Date('2026-11-01T10:00:00.000Z');

  it('stamps the time a project enters a completed status', () => {
    expect(nextProjectCompletedAt('started', 'completed', null, now)).toBe(now);
  });

  it('keeps the original stamp while the project stays completed', () => {
    expect(nextProjectCompletedAt('completed', 'completed', earlier, now)).toBe(earlier);
  });

  it('backfills a missing stamp for an already completed project', () => {
    expect(nextProjectCompletedAt('completed', 'completed', null, now)).toBe(now);
  });

  it('clears the stamp when the project leaves the completed category', () => {
    expect(nextProjectCompletedAt('completed', 'started', earlier, now)).toBeNull();
    expect(nextProjectCompletedAt('started', 'canceled', null, now)).toBeNull();
  });
});
