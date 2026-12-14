'use client';

import { ContentBlocks } from '@/components/common/issues/details/content-blocks';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { projectUpdateHealthColor, projectUpdateHealthLabel } from '@/lib/project-health';
import type { ProjectUpdate } from '@/mock-data/project-details';
import { format, parseISO } from 'date-fns';
import { PenLine } from 'lucide-react';
import Link from 'next/link';

interface ProjectLatestUpdateProps {
   updates: ProjectUpdate[];
   activityHref: string;
}

/** Overview card for the newest project update, or a prompt to write the first one. */
export function ProjectLatestUpdate({ updates, activityHref }: ProjectLatestUpdateProps) {
   const latest = updates.reduce<ProjectUpdate | undefined>(
      (newest, update) => (!newest || update.date > newest.date ? update : newest),
      undefined
   );

   if (!latest) {
      return (
         <Link
            href={activityHref}
            className="flex items-center justify-center gap-2 border rounded-lg py-4 text-sm text-muted-foreground hover:text-foreground hover:bg-foreground/[0.03] transition-colors"
         >
            <PenLine className="size-4" />
            Write first project update
         </Link>
      );
   }

   return (
      <section className="border rounded-lg bg-foreground/[0.02]">
         <div className="flex items-center justify-between px-4 h-10 text-sm">
            <span className="text-muted-foreground font-medium">Latest update</span>
            <Link
               href={activityHref}
               className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
               <PenLine className="size-3.5" />
               Update
            </Link>
         </div>
         <div className="px-4 pb-4">
            <div className="flex items-center gap-2 text-xs">
               <span
                  className="inline-flex items-center gap-1.5 font-medium"
                  style={{ color: projectUpdateHealthColor[latest.health] }}
               >
                  <span
                     className="size-2 rounded-full"
                     style={{ backgroundColor: projectUpdateHealthColor[latest.health] }}
                  />
                  {projectUpdateHealthLabel[latest.health]}
               </span>
               {latest.author && (
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                     <Avatar className="size-4">
                        <AvatarImage src={latest.author.avatarUrl} alt={latest.author.name} />
                        <AvatarFallback className="text-[9px]">
                           {latest.author.name[0]}
                        </AvatarFallback>
                     </Avatar>
                     {latest.author.name}
                  </span>
               )}
               <span className="text-muted-foreground">
                  {format(parseISO(latest.date), 'MMM d, yyyy')}
               </span>
            </div>
            <div className="mt-3 text-sm">
               <ContentBlocks blocks={latest.blocks} />
            </div>
         </div>
      </section>
   );
}
