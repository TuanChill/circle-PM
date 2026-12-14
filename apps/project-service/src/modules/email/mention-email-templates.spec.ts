import {
  COMMENT_EXCERPT_MAX_LENGTH,
  formatCommentExcerpt,
  renderMentionDigestEmail,
  renderMentionEmail,
} from './mention-email-templates';

describe('mention email templates', () => {
  const item = {
    actorName: '<script>alert(1)</script>',
    issueIdentifier: 'ENG-1',
    issueTitle: 'Fix "quotes" & <tags>',
    issueUrl: 'https://app.example.com/acme/issue/ENG-1',
    commentExcerpt: 'Please look at <img src=x onerror=alert(1)>',
  };

  it('escapes user-controlled content in the single mention email', () => {
    const { subject, html } = renderMentionEmail('Bob', item);
    expect(subject).toContain('ENG-1');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('Fix &quot;quotes&quot; &amp; &lt;tags&gt;');
    expect(html).toContain('href="https://app.example.com/acme/issue/ENG-1"');
    expect(html).toContain('Please look at &lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<img');
  });

  it('omits the quote block when there is no excerpt', () => {
    const { html } = renderMentionEmail('Bob', { ...item, commentExcerpt: undefined });
    expect(html).not.toContain('class="quote"');
  });

  it('lists every mention in the digest and pluralises the subject', () => {
    const { subject, html } = renderMentionDigestEmail('Bob', [
      item,
      { ...item, issueIdentifier: 'ENG-2' },
    ]);
    expect(subject).toBe('You have 2 new mentions on Circle');
    expect(html).toContain('ENG-1');
    expect(html).toContain('ENG-2');
    expect(html).not.toContain('<script>');
  });
});

describe('formatCommentExcerpt', () => {
  const names = new Map([['bob', 'Bob Nguyen']]);

  it('replaces known @member ids with names and keeps unknown tokens', () => {
    expect(formatCommentExcerpt('  hi @bob and @ghost  ', names)).toBe(
      'hi @Bob Nguyen and @ghost',
    );
  });

  it('truncates long comments with an ellipsis', () => {
    const excerpt = formatCommentExcerpt(
      'a'.repeat(COMMENT_EXCERPT_MAX_LENGTH + 50),
      names,
    );
    expect(excerpt).toHaveLength(COMMENT_EXCERPT_MAX_LENGTH + 1);
    expect(excerpt.endsWith('…')).toBe(true);
  });
});
