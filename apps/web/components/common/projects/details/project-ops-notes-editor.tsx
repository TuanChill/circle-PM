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
import { useUpdateProject } from '@/hooks/queries/use-projects-query';
import type { ProjectOpsNote } from '@/mock-data/project-details';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';

interface ProjectOpsNotesEditorProps {
   projectId: string;
   opsNotes: ProjectOpsNote[];
}

/**
 * Deployment / ops notes on a project: hosting cost, accounts, domains…
 * Each row is free text (label + value) so it can hold both money and logins.
 */
export function ProjectOpsNotesEditor({ projectId, opsNotes }: ProjectOpsNotesEditorProps) {
   const [open, setOpen] = useState(false);
   const [label, setLabel] = useState('');
   const [value, setValue] = useState('');
   const updateProject = useUpdateProject();

   const saveNotes = async (nextNotes: ProjectOpsNote[]) => {
      await updateProject.mutateAsync({
         id: projectId,
         payload: { opsNotes: nextNotes } as unknown as Partial<
            import('@/mock-data/projects').Project
         >,
      });
   };

   const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const trimmedLabel = label.trim();
      const trimmedValue = value.trim();
      if (!trimmedLabel || !trimmedValue) {
         toast.error('Cần nhập cả tên mục và nội dung');
         return;
      }
      try {
         await saveNotes([...opsNotes, { label: trimmedLabel, value: trimmedValue }]);
         setLabel('');
         setValue('');
         setOpen(false);
      } catch (error) {
         toast.error(error instanceof Error ? error.message : 'Không lưu được ghi chú');
      }
   };

   const handleRemove = async (index: number) => {
      try {
         await saveNotes(opsNotes.filter((_, noteIndex) => noteIndex !== index));
      } catch {
         // The mutation hook surfaces the API error; keep the editor open for retry.
      }
   };

   return (
      <>
         {opsNotes.length > 0 && (
            <dl className="flex flex-col gap-1 text-sm">
               {opsNotes.map((note, index) => (
                  <div
                     key={`${note.label}-${index}`}
                     className="group inline-flex items-start gap-2"
                  >
                     <dt className="text-muted-foreground shrink-0 min-w-24">{note.label}</dt>
                     <dd className="whitespace-pre-wrap break-words">{note.value}</dd>
                     <button
                        type="button"
                        aria-label={`Remove ${note.label}`}
                        title={`Remove ${note.label}`}
                        className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => void handleRemove(index)}
                        disabled={updateProject.isPending}
                     >
                        <Trash2 className="size-3" />
                     </button>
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
               disabled={updateProject.isPending}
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
                        Chi phí triển khai, tài khoản dịch vụ, tên miền, hosting… ghi lại để
                        mở project là thấy.
                     </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3 py-4">
                     <Input
                        value={label}
                        onChange={(event) => setLabel(event.target.value)}
                        placeholder="Tên mục — vd: VPS, Tài khoản admin, Tên miền"
                        autoFocus
                        disabled={updateProject.isPending}
                     />
                     <Input
                        value={value}
                        onChange={(event) => setValue(event.target.value)}
                        placeholder="Nội dung — vd: 200k/tháng · user@mail.com"
                        disabled={updateProject.isPending}
                     />
                  </div>
                  <DialogFooter>
                     <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                        Huỷ
                     </Button>
                     <Button type="submit" disabled={updateProject.isPending}>
                        {updateProject.isPending && <Loader2 className="size-3.5 animate-spin" />}
                        Lưu
                     </Button>
                  </DialogFooter>
               </form>
            </DialogContent>
         </Dialog>
      </>
   );
}
