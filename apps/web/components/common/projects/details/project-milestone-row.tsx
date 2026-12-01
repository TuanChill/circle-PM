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
import {
   Dialog,
   DialogContent,
   DialogDescription,
   DialogFooter,
   DialogHeader,
   DialogTitle,
} from '@/components/ui/dialog';
import {
   DropdownMenu,
   DropdownMenuContent,
   DropdownMenuItem,
   DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useDeleteMilestone, useUpdateMilestone } from '@/hooks/queries/use-projects-query';
import { buildMilestoneQuickFilterHref } from '@/lib/issue-filter-query';
import type { ProjectMilestone } from '@/mock-data/project-details';
import {
   ArrowDown,
   ArrowUp,
   Check,
   Diamond,
   GripVertical,
   MoreHorizontal,
   Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

interface ProjectMilestoneRowProps {
   orgId: string;
   projectId: string;
   milestone: ProjectMilestone;
   canMoveUp: boolean;
   canMoveDown: boolean;
   onToggle: () => void;
   onMove: (direction: -1 | 1) => void;
   onDragStart: (milestoneId: string) => void;
   onDragEnd: () => void;
   onDrop: () => void;
   isDropTarget: boolean;
}

function formatMilestoneDate(date?: string) {
   if (!date) return 'No date';
   const parsed = new Date(`${date}T00:00:00`);
   return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(parsed);
}

export function ProjectMilestoneRow({
   orgId,
   projectId,
   milestone,
   canMoveUp,
   canMoveDown,
   onToggle,
   onMove,
   onDragStart,
   onDragEnd,
   onDrop,
   isDropTarget,
}: ProjectMilestoneRowProps) {
   const [editOpen, setEditOpen] = useState(false);
   const [deleteOpen, setDeleteOpen] = useState(false);
   const [name, setName] = useState(milestone.name);
   const [description, setDescription] = useState(milestone.description ?? '');
   const [targetDate, setTargetDate] = useState(milestone.targetDate ?? '');
   const { mutate: updateMilestone, isPending: isUpdating } = useUpdateMilestone();
   const { mutate: deleteMilestone, isPending: isDeleting } = useDeleteMilestone();

   const openEdit = () => {
      setName(milestone.name);
      setDescription(milestone.description ?? '');
      setTargetDate(milestone.targetDate ?? '');
      setEditOpen(true);
   };

   const save = () => {
      const trimmedName = name.trim();
      if (!trimmedName) return;
      updateMilestone(
         {
            projectId,
            milestoneId: milestone.id,
            payload: {
               name: trimmedName,
               description: description.trim() || null,
               targetDate: targetDate || null,
            },
         },
         { onSuccess: () => setEditOpen(false) }
      );
   };

   return (
      <div
         className={`flex items-center gap-1 rounded px-1 -mx-1 hover:bg-accent/40 ${
            isDropTarget ? 'border-t-2 border-primary' : ''
         }`}
         onDragOver={(event) => event.preventDefault()}
         onDrop={(event) => {
            event.preventDefault();
            onDrop();
         }}
      >
         <span
            draggable
            aria-label={`Reorder ${milestone.name}`}
            title="Drag to reorder"
            className="cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
            onDragStart={(event) => {
               event.dataTransfer.effectAllowed = 'move';
               event.dataTransfer.setData('text/plain', milestone.id);
               onDragStart(milestone.id);
            }}
            onDragEnd={onDragEnd}
         >
            <GripVertical className="size-3.5" />
         </span>
         <Button
            asChild
            variant="ghost"
            className="h-8 min-w-0 flex-1 justify-start px-1 text-sm font-normal"
         >
            <Link
               href={buildMilestoneQuickFilterHref(orgId, projectId, milestone.name)}
               aria-label={`Filter project issues by milestone ${milestone.name}`}
               title={`View issues in ${milestone.name}`}
            >
               <span className="flex min-w-0 items-center gap-2">
                  {milestone.completed ? (
                     <span
                        className="flex size-4 shrink-0 items-center justify-center rounded-full bg-violet-500"
                        aria-label="Completed milestone"
                     >
                        <Check className="size-2.5 text-white" />
                     </span>
                  ) : milestone.isFocused ? (
                     <Diamond
                        className="size-4 shrink-0 fill-amber-500/15 text-amber-500"
                        aria-label="Current milestone focus"
                     />
                  ) : (
                     <span
                        className="size-4 shrink-0 rounded-full border border-muted-foreground/40"
                        aria-label="Incomplete milestone"
                     />
                  )}
                  <span
                     className={
                        milestone.completed
                           ? 'truncate line-through text-muted-foreground'
                           : 'truncate'
                     }
                  >
                     {milestone.name}
                  </span>
                  {milestone.progress !== undefined && (
                     <span
                        className="shrink-0 text-xs tabular-nums text-muted-foreground"
                        aria-label={`${milestone.progress}% complete`}
                     >
                        {milestone.progress}%
                     </span>
                  )}
               </span>
            </Link>
         </Button>
         <Button
            type="button"
            variant="ghost"
            className="h-8 shrink-0 px-1 text-xs text-muted-foreground"
            aria-label={`Edit target date for milestone ${milestone.name}`}
            onClick={openEdit}
         >
            {formatMilestoneDate(milestone.targetDate)}
         </Button>
         <DropdownMenu>
            <DropdownMenuTrigger asChild>
               <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7 shrink-0"
                  aria-label={`Milestone actions for ${milestone.name}`}
               >
                  <MoreHorizontal className="size-4" />
               </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
               <DropdownMenuItem onSelect={openEdit}>Edit milestone</DropdownMenuItem>
               <DropdownMenuItem onSelect={onToggle}>
                  {milestone.completed ? 'Reopen milestone' : 'Mark milestone complete'}
               </DropdownMenuItem>
               <DropdownMenuItem disabled={!canMoveUp} onSelect={() => onMove(-1)}>
                  <ArrowUp /> Move up
               </DropdownMenuItem>
               <DropdownMenuItem disabled={!canMoveDown} onSelect={() => onMove(1)}>
                  <ArrowDown /> Move down
               </DropdownMenuItem>
               <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
                  <Trash2 /> Delete milestone
               </DropdownMenuItem>
            </DropdownMenuContent>
         </DropdownMenu>

         <Dialog open={editOpen} onOpenChange={setEditOpen}>
            <DialogContent>
               <DialogHeader>
                  <DialogTitle>Edit milestone</DialogTitle>
                  <DialogDescription>
                     Update its name, description, or target date.
                  </DialogDescription>
               </DialogHeader>
               <div className="flex flex-col gap-3">
                  <Input
                     aria-label="Milestone name"
                     value={name}
                     onChange={(event) => setName(event.target.value)}
                     autoFocus
                  />
                  <Textarea
                     aria-label="Milestone description"
                     placeholder="Description"
                     value={description}
                     onChange={(event) => setDescription(event.target.value)}
                  />
                  <Input
                     aria-label="Milestone target date"
                     type="date"
                     value={targetDate}
                     onChange={(event) => setTargetDate(event.target.value)}
                  />
               </div>
               <DialogFooter>
                  <Button variant="outline" onClick={() => setEditOpen(false)}>
                     Cancel
                  </Button>
                  <Button onClick={save} disabled={!name.trim() || isUpdating}>
                     Save changes
                  </Button>
               </DialogFooter>
            </DialogContent>
         </Dialog>

         <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <AlertDialogContent>
               <AlertDialogHeader>
                  <AlertDialogTitle>Delete milestone?</AlertDialogTitle>
                  <AlertDialogDescription>
                     Issues in this project will remain, but this milestone will be removed from
                     them.
                  </AlertDialogDescription>
               </AlertDialogHeader>
               <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                     disabled={isDeleting}
                     onClick={(event) => {
                        event.preventDefault();
                        deleteMilestone(
                           { projectId, milestoneId: milestone.id },
                           { onSuccess: () => setDeleteOpen(false) }
                        );
                     }}
                  >
                     Delete
                  </AlertDialogAction>
               </AlertDialogFooter>
            </AlertDialogContent>
         </AlertDialog>
      </div>
   );
}
