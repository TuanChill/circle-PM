/** HTML + subject builders for @mention notification emails. All user content is escaped. */

export interface MentionEmailItem {
  actorName: string;
  issueIdentifier: string;
  issueTitle: string;
  issueUrl: string;
  /** Plain-text comment excerpt; omitted when the comment can't be found. */
  commentExcerpt?: string;
}

export const COMMENT_EXCERPT_MAX_LENGTH = 500;

/**
 * Turns raw comment text into a short excerpt: `@memberId` tokens become `@Name`
 * when the member is known, and long text is cut at the max length with an ellipsis.
 */
export function formatCommentExcerpt(
  text: string,
  nameByMemberId: ReadonlyMap<string, string>,
): string {
  const readable = text
    .replace(/@([a-z0-9_.-]+)/g, (token, id: string) => {
      const name = nameByMemberId.get(id);
      return name ? `@${name}` : token;
    })
    .trim();
  return readable.length > COMMENT_EXCERPT_MAX_LENGTH
    ? `${readable.slice(0, COMMENT_EXCERPT_MAX_LENGTH).trimEnd()}…`
    : readable;
}

function renderExcerpt(excerpt?: string): string {
  return excerpt ? `<div class="quote">${escapeHtml(excerpt)}</div>` : '';
}

export interface RenderedEmail {
  subject: string;
  html: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderLayout(heading: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0c0d0e; color: #f4f4f5; margin: 0; padding: 40px 20px; }
    .container { max-width: 540px; margin: 0 auto; background-color: #141517; border: 1px solid #27272a; border-radius: 12px; padding: 36px; }
    .logo { font-size: 20px; font-weight: 700; color: #5E6AD2; margin-bottom: 24px; display: inline-block; }
    h1 { font-size: 22px; font-weight: 600; margin-top: 0; color: #ffffff; line-height: 1.3; }
    p { font-size: 14px; line-height: 1.6; color: #a1a1aa; margin: 16px 0; }
    .item { border-top: 1px solid #27272a; padding: 12px 0; font-size: 14px; color: #a1a1aa; }
    .item a { color: #e4e4e7; text-decoration: none; font-weight: 500; }
    .quote { border-left: 3px solid #5E6AD2; background-color: #1c1d20; color: #e4e4e7; font-size: 14px; line-height: 1.6; padding: 10px 14px; margin: 12px 0; border-radius: 4px; white-space: pre-wrap; word-break: break-word; }
    .btn { display: inline-block; background-color: #5E6AD2; color: #ffffff !important; text-decoration: none; font-weight: 500; font-size: 14px; padding: 12px 24px; border-radius: 6px; margin: 24px 0; }
    .footer { border-top: 1px solid #27272a; margin-top: 32px; padding-top: 16px; font-size: 12px; color: #71717a; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">◉ Circle</div>
    <h1>${heading}</h1>
    ${bodyHtml}
    <div class="footer">
      You received this because someone mentioned you on Circle. Change this in Settings → Notifications.
    </div>
  </div>
</body>
</html>`;
}

export function renderMentionEmail(
  recipientName: string,
  item: MentionEmailItem,
): RenderedEmail {
  const actor = escapeHtml(item.actorName);
  const identifier = escapeHtml(item.issueIdentifier);
  const title = escapeHtml(item.issueTitle);
  const url = escapeHtml(item.issueUrl);
  return {
    subject: `${item.actorName} mentioned you in ${item.issueIdentifier}`,
    html: renderLayout(
      `${actor} mentioned you`,
      `<p>Hi <strong>${escapeHtml(recipientName)}</strong>,</p>
    <p><strong>${actor}</strong> mentioned you in a comment on <strong>${identifier} ${title}</strong>.</p>
    ${renderExcerpt(item.commentExcerpt)}
    <div><a href="${url}" class="btn">View comment</a></div>`,
    ),
  };
}

export function renderMentionDigestEmail(
  recipientName: string,
  items: MentionEmailItem[],
): RenderedEmail {
  const count = items.length;
  const rows = items
    .map(
      (item) =>
        `<div class="item"><strong>${escapeHtml(item.actorName)}</strong> mentioned you in <a href="${escapeHtml(item.issueUrl)}">${escapeHtml(item.issueIdentifier)} ${escapeHtml(item.issueTitle)}</a>${renderExcerpt(item.commentExcerpt)}</div>`,
    )
    .join('\n    ');
  const noun = count === 1 ? 'mention' : 'mentions';
  return {
    subject: `You have ${count} new ${noun} on Circle`,
    html: renderLayout(
      `${count} new ${noun}`,
      `<p>Hi <strong>${escapeHtml(recipientName)}</strong>, here is what you missed:</p>
    ${rows}`,
    ),
  };
}
