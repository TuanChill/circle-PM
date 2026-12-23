import type { JoinWorkspacePayload } from '../services/workspaces.service';

type InvitationAuthPath = '/signup' | '/login';

/**
 * Reads the invitation carried by a URL: a single-use emailed token (`token` on
 * /invite, `invite` on auth pages) or a reusable workspace invite code (`code`).
 * A bare workspace slug never counts, because it is guessable.
 */
export function readWorkspaceInvitation(
   params: Pick<URLSearchParams, 'get'>
): JoinWorkspacePayload | null {
   const invitationToken = params.get('invite') || params.get('token');
   if (invitationToken) return { invitationToken };
   const inviteCode = params.get('code');
   return inviteCode ? { inviteCode } : null;
}

/** Auth page URL that keeps the invitation, so it is accepted after signing in. */
export function buildInvitationAuthUrl(
   path: InvitationAuthPath,
   invitation: JoinWorkspacePayload,
   email?: string
): string {
   const params = new URLSearchParams();
   if (invitation.invitationToken) params.set('invite', invitation.invitationToken);
   else if (invitation.inviteCode) params.set('code', invitation.inviteCode);
   if (email) params.set('email', email);
   return `${path}?${params.toString()}`;
}

/** Shareable link that lets anyone join until the workspace invite code is regenerated. */
export function buildInviteCodeUrl(origin: string, inviteCode: string): string {
   return `${origin}/invite?${new URLSearchParams({ code: inviteCode }).toString()}`;
}
