'use client';

import * as React from 'react';
import { ArrowRight, Check, Copy, Link as LinkIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { buildInviteCodeUrl } from '@/lib/workspace-invitation';
import { toast } from 'sonner';

interface StepShareLinkProps {
   workspaceName: string;
   inviteCode: string;
   onContinue: () => void;
}

/** Shown once the workspace exists, because its invite code is only issued then. */
export function StepShareLink({ workspaceName, inviteCode, onContinue }: StepShareLinkProps) {
   const [copied, setCopied] = React.useState(false);
   const inviteUrl = buildInviteCodeUrl(window.location.origin, inviteCode);

   const copyInviteLink = async () => {
      try {
         await navigator.clipboard.writeText(inviteUrl);
         setCopied(true);
         toast.success('Invite link copied to clipboard!');
         setTimeout(() => setCopied(false), 2000);
      } catch {
         toast.error('Could not copy the link. Select it and copy it manually.');
      }
   };

   return (
      <div className="space-y-6">
         <div className="space-y-1 text-center sm:text-left">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
               {workspaceName} is ready
            </h2>
            <p className="text-xs text-muted-foreground">
               Share this link with teammates so they can join your workspace.
            </p>
         </div>

         <div className="p-3.5 rounded-xl border border-border/80 bg-muted/20 space-y-2">
            <div className="flex items-center justify-between text-xs">
               <span className="font-medium text-foreground flex items-center gap-1.5">
                  <LinkIcon className="size-3.5 text-primary" />
                  1-Click Invite Link
               </span>
               <span className="text-[11px] text-muted-foreground">Anyone with link can join</span>
            </div>
            <div className="flex items-center gap-2">
               <div className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-input bg-background/70 font-mono text-xs text-muted-foreground truncate select-all">
                  {inviteUrl}
               </div>
               <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={copyInviteLink}
                  className="h-8.5 px-3 text-xs shrink-0"
               >
                  {copied ? (
                     <Check className="size-3.5 mr-1.5 text-emerald-500" />
                  ) : (
                     <Copy className="size-3.5 mr-1.5" />
                  )}
                  {copied ? 'Copied' : 'Copy'}
               </Button>
            </div>
         </div>

         <div className="pt-2 flex justify-end">
            <Button
               type="button"
               size="sm"
               onClick={onContinue}
               className="h-9 px-5 text-xs font-medium"
            >
               Go to workspace
               <ArrowRight className="size-3.5 ml-1.5" />
            </Button>
         </div>
      </div>
   );
}
