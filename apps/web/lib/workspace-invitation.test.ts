import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
   buildInvitationAuthUrl,
   buildInviteCodeUrl,
   readWorkspaceInvitation,
} from './workspace-invitation';

const read = (query: string) => readWorkspaceInvitation(new URLSearchParams(query));

describe('workspace invitation links', () => {
   it('reads emailed tokens and reusable invite codes', () => {
      assert.deepEqual(read('token=abc'), { invitationToken: 'abc' });
      assert.deepEqual(read('invite=abc'), { invitationToken: 'abc' });
      assert.deepEqual(read('code=CIR-8F2A'), { inviteCode: 'CIR-8F2A' });
   });

   it('never treats a workspace slug or an empty value as an invitation', () => {
      assert.equal(read('org=acme'), null);
      assert.equal(read('invite=&code='), null);
   });

   it('keeps the invitation when handing off to an auth page', () => {
      const url = buildInvitationAuthUrl('/signup', { inviteCode: 'CIR-8F2A' });
      assert.equal(url, '/signup?code=CIR-8F2A');
      assert.equal(
         buildInvitationAuthUrl('/login', { invitationToken: 'abc' }, 'a@b.test'),
         '/login?invite=abc&email=a%40b.test'
      );
   });

   it('builds a shareable link that reads back to the same code', () => {
      const url = new URL(buildInviteCodeUrl('https://app.example.test', 'CIR-8F2A'));
      assert.equal(url.pathname, '/invite');
      assert.deepEqual(readWorkspaceInvitation(url.searchParams), { inviteCode: 'CIR-8F2A' });
   });
});
