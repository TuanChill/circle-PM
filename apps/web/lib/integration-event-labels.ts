/** Human-readable labels for integration event types, grouped for the filter editor. */
export const INTEGRATION_EVENT_GROUPS: Array<{
   label: string;
   events: Array<{ type: string; label: string }>;
}> = [
   {
      label: 'Project',
      events: [
         { type: 'project.updated', label: 'Project properties changed' },
         { type: 'project.health_update', label: 'Project update posted' },
         { type: 'project.milestone_added', label: 'Milestone added' },
         { type: 'project.milestone_updated', label: 'Milestone edited' },
         { type: 'project.milestone_deleted', label: 'Milestone deleted' },
         { type: 'project.milestone_toggled', label: 'Milestone completed or reopened' },
         { type: 'project.deleted', label: 'Project deleted' },
      ],
   },
   {
      label: 'Issues',
      events: [
         { type: 'issue.created', label: 'Issue created' },
         { type: 'issue.status_changed', label: 'Status changed' },
         { type: 'issue.assigned', label: 'Assignee changed' },
         { type: 'issue.commented', label: 'New comment' },
         { type: 'issue.priority_changed', label: 'Priority changed' },
         { type: 'issue.title_changed', label: 'Title changed' },
         { type: 'issue.description_changed', label: 'Description changed' },
         { type: 'issue.estimate_changed', label: 'Estimate changed' },
      ],
   },
];

/** Explains `lastErrorCode` values reported by the Telegram adapter. */
export function describeTelegramError(code: string | null): string | null {
   if (!code) return null;
   if (code === 'bot_removed' || code === 'telegram_403') {
      return 'The bot was removed from the group or cannot post there. Add it back, then re-enable.';
   }
   if (code === 'telegram_no_rights') {
      return 'The bot is not allowed to post in this group. Let members (or the bot) send messages, then re-enable.';
   }
   if (code === 'telegram_chat_not_found') {
      return 'Telegram cannot find this group anymore. Link the group again.';
   }
   return `Delivery problem (${code}).`;
}
