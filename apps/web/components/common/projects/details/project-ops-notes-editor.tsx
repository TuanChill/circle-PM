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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAddProjectOpsNote, useRemoveProjectOpsNote } from '@/hooks/queries/use-projects-query';
import type { ProjectOpsNote } from '@/mock-data/project-details';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';

interface ProjectOpsNotesEditorProps {
   projectId: string;
   opsNotes: ProjectOpsNote[];
}

/** Hosting costs, account names and domains. Visible to the whole workspace, so no passwords. */
export function ProjectOpsNotesEditor({ projectId, opsNotes }: ProjectOpsNotesEditorProps) {
   const [open, setOpen] = useState(false);
   const [label, setLabel] = useState('');
   const [value, setValue] = useState('');
   const [noteToRemove, setNoteToRemove] = useState<ProjectOpsNote | null>(null);
   const addNote = useAddProjectOpsNote(projectId);
   const removeNote = useRemoveProjectOpsNote(projectId);

   const handleAdd = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      addNote.mutate(
         { label: label.trim(), value: value.trim() },
         {
            onSuccess: () => {
               setLabel('');
               setValue('');
               setOpen(false);
            },
         }
      );
   };

   return (
      <>
         {opsNotes.length > 0 && (
            <dl className="flex flex-col gap-1 text-sm">
               {opsNotes.map((note) => (
                  <div key={note.id} className="flex items-start gap-2">
                     <dt className="text-muted-foreground w-24 shrink-0 break-words">
                        {note.label}
                     </dt>
                     <dd className="min-w-0 whitespace-pre-wrap break-words">{note.value}</dd>
                     <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-6 shrink-0 text-muted-foreground hover:text-destructive"
                        aria-label={`Xoá ${note.label}`}
                        title={`Xoá ${note.label}`}
                        onClick={() => setNoteToRemove(note)}
                        disabled={removeNote.isPending}
                     >
                        <Trash2 className="size-3" />
                     </Button>
                  </div>
               ))}
            </dl>
         )}
         <div>
            <Button
               type="button"
               variant="ghost"
               size="sm"
               className="h-7 px-2 text-xs"
               onClick={() => setOpen(true)}
            >
               <Plus className="size-3.5" />
               Thêm chi phí / tài khoản
            </Button>
         </div>

         <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent>
               <form onSubmit={handleAdd}>
                  <DialogHeader>
                     <DialogTitle>Thêm ghi chú vận hành</DialogTitle>
                     <DialogDescription>
                        Mọi thành viên workspace đều xem được. Không nhập mật khẩu; hãy ghi tên tài
                        khoản và link tới trình quản lý mật khẩu.
                     </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                     <div className="space-y-2">
                        <Label htmlFor="ops-note-label">Tên mục</Label>
                        <Input
                           id="ops-note-label"
                           value={label}
                           onChange={(event) => setLabel(event.target.value)}
                           placeholder="VPS, tên miền, tài khoản admin"
                           maxLength={100}
                           autoFocus
                           disabled={addNote.isPending}
                        />
                     </div>
                     <div className="space-y-2">
                        <Label htmlFor="ops-note-value">Nội dung</Label>
                        <Input
                           id="ops-note-value"
                           value={value}
                           onChange={(event) => setValue(event.target.value)}
                           placeholder="200k/tháng · user@mail.com"
                           maxLength={1000}
                           disabled={addNote.isPending}
                        />
                     </div>
                  </div>
                  <DialogFooter>
                     <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                        Huỷ
                     </Button>
                     <Button
                        type="submit"
                        disabled={addNote.isPending || !label.trim() || !value.trim()}
                     >
                        {addNote.isPending && <Loader2 className="size-3.5 animate-spin" />}
                        Lưu
                     </Button>
                  </DialogFooter>
               </form>
            </DialogContent>
         </Dialog>

         <AlertDialog
            open={Boolean(noteToRemove)}
            onOpenChange={(isOpen) => !isOpen && setNoteToRemove(null)}
         >
            <AlertDialogContent>
               <AlertDialogHeader>
                  <AlertDialogTitle>Xoá “{noteToRemove?.label}”?</AlertDialogTitle>
                  <AlertDialogDescription>
                     Ghi chú sẽ bị xoá khỏi project và không khôi phục được.
                  </AlertDialogDescription>
               </AlertDialogHeader>
               <AlertDialogFooter>
                  <AlertDialogCancel>Huỷ</AlertDialogCancel>
                  <AlertDialogAction
                     onClick={() => noteToRemove && removeNote.mutate(noteToRemove.id)}
                  >
                     Xoá
                  </AlertDialogAction>
               </AlertDialogFooter>
            </AlertDialogContent>
         </AlertDialog>
      </>
   );
}
