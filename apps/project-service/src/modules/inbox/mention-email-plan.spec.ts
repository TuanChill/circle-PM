import {
  MENTION_DIGEST_DELAY_MS,
  MentionEmailPreference,
  planMentionEmails,
} from './mention-email-plan';

describe('planMentionEmails', () => {
  const now = new Date('2026-12-01T12:00:00Z');
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const mention = (id: string, userId: string, createdAt: Date) => ({
    id,
    userId,
    createdAt,
  });
  const pref = (partial: Partial<MentionEmailPreference>): MentionEmailPreference => ({
    email: true,
    emailFormat: 'digest',
    categories: { mentions: true },
    ...partial,
  });

  it('sends immediate-format mentions individually right away', () => {
    const pending = [mention('n1', 'alice', ago(1000)), mention('n2', 'alice', ago(500))];
    const plan = planMentionEmails(
      pending,
      new Map([['alice', pref({ emailFormat: 'immediate' })]]),
      now,
    );
    expect(plan.immediate.map((m) => m.id)).toEqual(['n1', 'n2']);
    expect(plan.digests.size).toBe(0);
  });

  it('holds a digest until the oldest pending mention reaches the delay', () => {
    const fresh = [mention('n1', 'bob', ago(MENTION_DIGEST_DELAY_MS - 1000))];
    expect(planMentionEmails(fresh, new Map(), now).digests.size).toBe(0);

    const due = [
      mention('n1', 'bob', ago(MENTION_DIGEST_DELAY_MS)),
      mention('n2', 'bob', ago(1000)),
    ];
    const plan = planMentionEmails(due, new Map(), now);
    expect(plan.digests.get('bob')?.map((m) => m.id)).toEqual(['n1', 'n2']);
  });

  it('defaults to digest when the recipient has no saved preferences', () => {
    const plan = planMentionEmails(
      [mention('n1', 'carol', ago(MENTION_DIGEST_DELAY_MS * 2))],
      new Map(),
      now,
    );
    expect(plan.immediate).toHaveLength(0);
    expect(plan.digests.has('carol')).toBe(true);
  });

  it('skips recipients with email or the mentions category turned off', () => {
    const old = ago(MENTION_DIGEST_DELAY_MS * 2);
    const plan = planMentionEmails(
      [mention('n1', 'dave', old), mention('n2', 'erin', old)],
      new Map([
        ['dave', pref({ email: false, emailFormat: 'immediate' })],
        ['erin', pref({ categories: { mentions: false } })],
      ]),
      now,
    );
    expect(plan.immediate).toHaveLength(0);
    expect(plan.digests.size).toBe(0);
  });

  it('treats an empty stored categories object as mentions enabled', () => {
    const plan = planMentionEmails(
      [mention('n1', 'fay', ago(1))],
      new Map([['fay', pref({ emailFormat: 'immediate', categories: {} })]]),
      now,
    );
    expect(plan.immediate).toHaveLength(1);
  });
});
