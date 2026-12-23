'use client';

import { Button } from '@/components/ui/button';
import {
   Dialog,
   DialogContent,
   DialogDescription,
   DialogFooter,
   DialogHeader,
   DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCreateApiKey } from '@/hooks/queries';
import { API_BASE_URL } from '@/lib/api/base-url';
import { Loader2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { CopyField } from './copy-field';

export const MCP_URL = `${API_BASE_URL}/mcp`;

export function CreateApiKeyDialog({ onClose }: { onClose: () => void }) {
   const [name, setName] = useState('');
   const [key, setKey] = useState<string | null>(null);
   const createKey = useCreateApiKey();

   const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      createKey.mutate(name.trim(), { onSuccess: (created) => setKey(created.key) });
   };

   return (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
         <DialogContent
            className="sm:max-w-lg"
            // The key cannot be shown again, so a stray click must not close it.
            onInteractOutside={(event) => key && event.preventDefault()}
         >
            {key ? (
               <>
                  <DialogHeader>
                     <DialogTitle>Copy your API key</DialogTitle>
                     <DialogDescription>
                        This is the only time the key is shown. Treat it like a password: it can do
                        everything your account can.
                     </DialogDescription>
                  </DialogHeader>
                  <div className="min-w-0 space-y-4 py-2">
                     <CopyField label="API key" value={key} />
                     <CopyField
                        label="Claude Code command"
                        value={`claude mcp add --transport http circle ${MCP_URL} --header "Authorization: Bearer ${key}"`}
                     />
                  </div>
                  <DialogFooter>
                     <Button type="button" onClick={onClose}>
                        Done
                     </Button>
                  </DialogFooter>
               </>
            ) : (
               <form onSubmit={handleSubmit}>
                  <DialogHeader>
                     <DialogTitle>Create API key</DialogTitle>
                     <DialogDescription>
                        Use one key per device or app so you can revoke them separately.
                     </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-2 py-4">
                     <Label htmlFor="api-key-name">Name</Label>
                     <Input
                        id="api-key-name"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Claude Code on my laptop"
                        maxLength={100}
                        autoFocus
                        disabled={createKey.isPending}
                     />
                  </div>
                  <DialogFooter>
                     <Button type="button" variant="ghost" onClick={onClose}>
                        Cancel
                     </Button>
                     <Button type="submit" disabled={createKey.isPending || !name.trim()}>
                        {createKey.isPending && <Loader2 className="size-3.5 animate-spin" />}
                        Create
                     </Button>
                  </DialogFooter>
               </form>
            )}
         </DialogContent>
      </Dialog>
   );
}
