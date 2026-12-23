'use client';

import {
   AlertDialog,
   AlertDialogAction,
   AlertDialogCancel,
   AlertDialogContent,
   AlertDialogDescription,
   AlertDialogFooter,
   AlertDialogHeader,
   AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants/routes';
import { useApiKeys, useRevokeApiKey } from '@/hooks/queries';
import type { ApiKey } from '@/services/api-keys.service';
import { format, parseISO } from 'date-fns';
import { KeyRound, Plus } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { CopyField } from './copy-field';
import { CreateApiKeyDialog, MCP_URL } from './create-api-key-dialog';
import { SettingsCard, SettingsRow, SettingsSection, SettingsShell } from './shared';

const formatDate = (value: string) => format(parseISO(value), 'MMM d, yyyy');

function ApiKeyList({ onRevoke }: { onRevoke: (key: ApiKey) => void }) {
   const { data: keys, isError, refetch } = useApiKeys();

   if (isError) {
      return (
         <SettingsRow
            title="Could not load API keys"
            trailing={
               <Button size="xs" variant="outline" onClick={() => void refetch()}>
                  Retry
               </Button>
            }
         />
      );
   }
   if (!keys) return <SettingsRow title="Loading API keys…" muted />;
   if (keys.length === 0) {
      return (
         <SettingsRow
            title="No API keys"
            description="Create a key to connect an AI client to your workspaces."
         />
      );
   }
   return keys.map((key) => (
      <SettingsRow
         key={key.id}
         icon={<KeyRound className="size-4" />}
         title={<span className="truncate">{key.name}</span>}
         description={
            <>
               <span className="font-mono">{key.keyPrefix}…</span> · Created{' '}
               {formatDate(key.createdAt)} ·{' '}
               {key.lastUsedAt ? `Last used ${formatDate(key.lastUsedAt)}` : 'Never used'}
            </>
         }
         trailing={
            <Button
               size="xs"
               variant="ghost"
               className="hover:text-destructive"
               aria-label={`Revoke ${key.name}`}
               onClick={() => onRevoke(key)}
            >
               Revoke
            </Button>
         }
      />
   ));
}

export default function AccountSecurity() {
   const { orgId } = useParams<{ orgId: string }>();
   const [creating, setCreating] = useState(false);
   const [keyToRevoke, setKeyToRevoke] = useState<ApiKey | null>(null);
   const revokeKey = useRevokeApiKey();

   return (
      <SettingsShell title="Security & access">
         <SettingsSection
            title="Personal API keys"
            description="Let AI clients such as Claude Code or Cursor work in Circle as you, with your permissions."
            action={
               <Button size="xs" onClick={() => setCreating(true)}>
                  <Plus className="size-3.5" />
                  Create key
               </Button>
            }
         >
            <SettingsCard>
               <ApiKeyList onRevoke={setKeyToRevoke} />
            </SettingsCard>
         </SettingsSection>

         <SettingsSection
            title="MCP server"
            description="Add this URL to your AI client and send your API key as a Bearer token."
            action={
               <Button size="xs" variant="outline" asChild>
                  <Link href={ROUTES.WORKSPACE.SETTINGS_MCP(orgId)}>Setup guide</Link>
               </Button>
            }
         >
            <CopyField label="Server URL" value={MCP_URL} />
         </SettingsSection>

         {creating && <CreateApiKeyDialog onClose={() => setCreating(false)} />}

         <AlertDialog
            open={Boolean(keyToRevoke)}
            onOpenChange={(open) => !open && setKeyToRevoke(null)}
         >
            <AlertDialogContent>
               <AlertDialogHeader>
                  <AlertDialogTitle>Revoke “{keyToRevoke?.name}”?</AlertDialogTitle>
                  <AlertDialogDescription>
                     Apps using this key lose access immediately. This cannot be undone.
                  </AlertDialogDescription>
               </AlertDialogHeader>
               <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                     onClick={() => keyToRevoke && revokeKey.mutate(keyToRevoke.id)}
                  >
                     Revoke key
                  </AlertDialogAction>
               </AlertDialogFooter>
            </AlertDialogContent>
         </AlertDialog>
      </SettingsShell>
   );
}
