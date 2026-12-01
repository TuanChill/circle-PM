/**
 * Decides which pending @mention notifications should be emailed now, based on each
 * recipient's notification preferences. Pure: no I/O, so it is unit-testable.
 */

/** Digest recipients get one email once their oldest pending mention reaches this age. */
export const MENTION_DIGEST_DELAY_MS = 60 * 60 * 1000;

export interface PendingMention {
  id: string;
  userId: string;
  createdAt: Date;
}

export interface MentionEmailPreference {
  email: boolean;
  emailFormat: 'digest' | 'immediate';
  categories?: { mentions?: boolean } | null;
}

export interface MentionEmailPlan<T extends PendingMention> {
  /** Each entry is emailed on its own. */
  immediate: T[];
  /** One digest email per recipient. */
  digests: Map<string, T[]>;
}

/** Defaults mirror NotificationPreference: email on, mentions on, digest format. */
const DEFAULT_PREFERENCE: MentionEmailPreference = {
  email: true,
  emailFormat: 'digest',
  categories: { mentions: true },
};

function wantsMentionEmail(preference: MentionEmailPreference): boolean {
  return preference.email && preference.categories?.mentions !== false;
}

export function planMentionEmails<T extends PendingMention>(
  pending: readonly T[],
  preferences: ReadonlyMap<string, MentionEmailPreference>,
  now: Date,
): MentionEmailPlan<T> {
  const immediate: T[] = [];
  const digestCandidates = new Map<string, T[]>();

  for (const mention of pending) {
    const preference = preferences.get(mention.userId) ?? DEFAULT_PREFERENCE;
    if (!wantsMentionEmail(preference)) continue;
    if (preference.emailFormat === 'immediate') {
      immediate.push(mention);
    } else {
      digestCandidates.set(mention.userId, [
        ...(digestCandidates.get(mention.userId) ?? []),
        mention,
      ]);
    }
  }

  const dueBefore = now.getTime() - MENTION_DIGEST_DELAY_MS;
  const digests = new Map<string, T[]>();
  for (const [userId, mentions] of digestCandidates) {
    const oldest = Math.min(...mentions.map((m) => new Date(m.createdAt).getTime()));
    if (oldest <= dueBefore) digests.set(userId, mentions);
  }

  return { immediate, digests };
}
