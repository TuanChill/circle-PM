import {
  ActivityPayload,
  escapeHtml,
  parseActivityPayload,
  renderActivityMessage,
  visibleLength,
} from './telegram-message-renderer';

const base = 'https://pm.example.test';

function payload(overrides: Partial<ActivityPayload> = {}): ActivityPayload {
  return {
    projectName: 'Launch',
    actorName: 'Lan',
    summary: 'changed status to Done',
    issueIdentifier: 'ENG-1',
    issueTitle: 'Ship it',
    path: '/acme/issue/ENG-1',
    ...overrides,
  };
}

describe('telegram message renderer', () => {
  it('escapes user content for HTML parse mode', () => {
    expect(escapeHtml(`<b>"x" & y</b>`)).toBe('&lt;b&gt;&quot;x&quot; &amp; y&lt;/b&gt;');
    const text = renderActivityMessage(
      [payload({ issueTitle: '<script>alert(1)</script>', summary: 'commented: a & b' })],
      base,
    )!;
    expect(text).not.toContain('<script>');
    expect(text).toContain('&lt;script&gt;');
    expect(text).toContain('commented: a &amp; b');
  });

  it('renders a single issue activity with a link', () => {
    expect(renderActivityMessage([payload()], base)).toBe(
      [
        '<b>Launch</b>',
        'Lan changed status to Done',
        '<a href="https://pm.example.test/acme/issue/ENG-1">ENG-1: Ship it</a>',
      ].join('\n'),
    );
  });

  it('links project activities to the project', () => {
    const text = renderActivityMessage(
      [
        payload({
          issueIdentifier: undefined,
          issueTitle: undefined,
          summary: 'posted a project update',
          path: '/acme/project/p1/overview',
        }),
      ],
      base,
    )!;
    expect(text).toContain(
      '<a href="https://pm.example.test/acme/project/p1/overview">Open project</a>',
    );
  });

  it('summarizes a bulk bundle grouped by change', () => {
    const items = Array.from({ length: 12 }, (_, index) =>
      payload({
        issueIdentifier: `ENG-${index + 1}`,
        path: `/acme/issue/ENG-${index + 1}`,
      }),
    );
    items.push(payload({ issueIdentifier: 'ENG-1', summary: 'set priority to High' }));
    const text = renderActivityMessage(items, base)!;
    expect(text.split('\n')[1]).toBe('Lan updated 12 issues:');
    expect(text).toContain('• changed status to Done: ');
    expect(text).toContain(' and 2 more');
    expect(text).toContain('• set priority to High: <a href=');
  });

  it('stays under the Telegram message limit', () => {
    const items = Array.from({ length: 200 }, (_, index) =>
      payload({
        summary: `change ${index} ${'x'.repeat(200)}`,
        issueIdentifier: `ENG-${index}`,
      }),
    );
    const text = renderActivityMessage(items, base)!;
    expect(visibleLength(text)).toBeLessThanOrEqual(4096);
    expect(text.endsWith('…')).toBe(true);
  });

  it('measures length as Telegram does, after HTML parsing', () => {
    expect(
      visibleLength('<b>a &amp; b</b> <a href="https://x.test/very/long">ENG-1</a>'),
    ).toBe(11);
    const ampersands = renderActivityMessage(
      [payload({ summary: `commented: ${'&'.repeat(290)}` })],
      base,
    );
    expect(ampersands).not.toBeNull();
  });

  it('rejects malformed payloads', () => {
    expect(parseActivityPayload('not json')).toBeNull();
    expect(parseActivityPayload('{"projectName":"x"}')).toBeNull();
    expect(renderActivityMessage([], base)).toBeNull();
  });
});
