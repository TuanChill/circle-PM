import { MentionEmailScheduler } from './mention-email-scheduler';
import {
  Issue,
  IssueComment,
  Member,
  Notification,
  NotificationPreference,
  Team,
  Workspace,
} from '../../data-access';

jest.mock('@mikro-orm/core', () => ({
  EntityManager: class EntityManager {},
  RequestContext: { create: jest.fn() },
}));

jest.mock('../../data-access', () => {
  const createEntity = () => class EntityDouble {};
  return {
    Issue: createEntity(),
    IssueComment: createEntity(),
    Member: createEntity(),
    Notification: createEntity(),
    NotificationPreference: createEntity(),
    Team: createEntity(),
    Workspace: createEntity(),
  };
});

describe('MentionEmailScheduler.dispatchPending', () => {
  const now = new Date('2026-12-01T12:00:00Z');
  const originalFrontendUrl = process.env.FRONTEND_URL;

  beforeEach(() => {
    process.env.FRONTEND_URL = 'https://app.example.com/';
  });
  afterAll(() => {
    process.env.FRONTEND_URL = originalFrontendUrl;
  });

  function build(options: {
    pending: Array<Record<string, unknown>>;
    preferences?: Array<Record<string, unknown>>;
    claimCount?: number;
    sendResult?: boolean;
  }) {
    const rows = new Map<unknown, unknown[]>([
      [Notification, options.pending],
      [NotificationPreference, options.preferences ?? []],
      [
        Member,
        [
          { id: 'alice', name: 'Alice', email: 'alice@example.com' },
          { id: 'bob', name: 'Bob', email: 'bob@example.com' },
        ],
      ],
      [Issue, [{ identifier: 'ENG-1', title: 'Login bug', teamId: 'team-1' }]],
      [IssueComment, [{ id: 'c1', text: '@bob can you check the <form>?' }]],
      [Team, [{ id: 'team-1', workspaceId: 'ws-1' }]],
      [Workspace, [{ id: 'ws-1', slug: 'acme' }]],
    ]);
    const em = {
      find: jest.fn(async (entity: unknown) => rows.get(entity) ?? []),
      nativeUpdate: jest.fn(async () => options.claimCount ?? 1),
    };
    const mailer = {
      isConfigured: jest.fn(() => true),
      sendMentionEmail: jest.fn(async () => options.sendResult ?? true),
      sendMentionDigestEmail: jest.fn(async () => options.sendResult ?? true),
    };
    return {
      em,
      mailer,
      scheduler: new MentionEmailScheduler(em as never, mailer as never),
    };
  }

  const mention = {
    id: 'n1',
    userId: 'bob',
    actorId: 'alice',
    issueIdentifier: 'ENG-1',
    commentId: 'c1',
  };

  it('sends an immediate email with a deep link and claims the row', async () => {
    const { em, mailer, scheduler } = build({
      pending: [{ ...mention, createdAt: new Date(now.getTime() - 5_000) }],
      preferences: [
        { memberId: 'bob', email: true, emailFormat: 'immediate', categories: {} },
      ],
    });

    await scheduler.dispatchPending(now);

    expect(em.nativeUpdate).toHaveBeenCalledWith(
      Notification,
      { id: 'n1', emailedAt: null },
      { emailedAt: now },
    );
    expect(mailer.sendMentionEmail).toHaveBeenCalledWith('bob@example.com', 'Bob', {
      actorName: 'Alice',
      issueIdentifier: 'ENG-1',
      issueTitle: 'Login bug',
      issueUrl: 'https://app.example.com/acme/issue/ENG-1',
      commentExcerpt: '@Bob can you check the <form>?',
    });
  });

  it('sends one digest for a default-preference recipient once it is due', async () => {
    const old = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const { mailer, scheduler } = build({
      pending: [
        { ...mention, createdAt: old },
        { ...mention, id: 'n2', createdAt: old },
      ],
    });

    await scheduler.dispatchPending(now);

    expect(mailer.sendMentionEmail).not.toHaveBeenCalled();
    expect(mailer.sendMentionDigestEmail).toHaveBeenCalledTimes(1);
    const [, , items] = mailer.sendMentionDigestEmail.mock.calls[0] as unknown as [
      string,
      string,
      unknown[],
    ];
    expect(items).toHaveLength(2);
  });

  it('omits the excerpt when the notification has no linked comment', async () => {
    const { mailer, scheduler } = build({
      pending: [
        { ...mention, commentId: null, createdAt: new Date(now.getTime() - 5_000) },
      ],
      preferences: [{ memberId: 'bob', email: true, emailFormat: 'immediate' }],
    });

    await scheduler.dispatchPending(now);

    const [, , item] = mailer.sendMentionEmail.mock.calls[0] as unknown as [
      string,
      string,
      Record<string, unknown>,
    ];
    expect(item).not.toHaveProperty('commentExcerpt');
  });

  it('does not send when another instance already claimed the row', async () => {
    const { mailer, scheduler } = build({
      pending: [{ ...mention, createdAt: new Date(now.getTime() - 5_000) }],
      preferences: [{ memberId: 'bob', email: true, emailFormat: 'immediate' }],
      claimCount: 0,
    });

    await scheduler.dispatchPending(now);

    expect(mailer.sendMentionEmail).not.toHaveBeenCalled();
  });

  it('releases the claim so the mention is retried when sending fails', async () => {
    const { em, scheduler } = build({
      pending: [{ ...mention, createdAt: new Date(now.getTime() - 5_000) }],
      preferences: [{ memberId: 'bob', email: true, emailFormat: 'immediate' }],
      sendResult: false,
    });

    await scheduler.dispatchPending(now);

    expect(em.nativeUpdate).toHaveBeenLastCalledWith(
      Notification,
      { id: { $in: ['n1'] } },
      { emailedAt: null },
    );
  });

  it('does nothing when SES is not configured', async () => {
    const { em, mailer, scheduler } = build({ pending: [] });
    mailer.isConfigured.mockReturnValue(false);

    await scheduler.dispatchPending(now);

    expect(em.find).not.toHaveBeenCalled();
  });
});
