import type { Status } from '@/lib/workflow-status';
import type { Project } from '@/mock-data/projects';
import type { Cycle } from '@/mock-data/cycles';
import type { Issue } from '@/mock-data/issues';
import { create } from 'zustand';

export interface CreateIssueOptions {
   status?: Status | null;
   project?: Project | null;
   teamId?: string | null;
   cycle?: Cycle | null;
   milestone?: string | null;
   /** Prefilled draft for "Make a copy"; the dialog saves it as a new issue. */
   copyDraft?: Issue | null;
}

interface CreateIssueState {
   isOpen: boolean;
   defaultStatus: Status | null;
   defaultProject: Project | null;
   defaultTeamId: string | null;
   defaultCycle: Cycle | null;
   defaultMilestone: string | null | undefined;
   copyDraft: Issue | null;

   // Actions
   openModal: (options?: CreateIssueOptions | Status) => void;
   closeModal: () => void;
   setDefaultStatus: (status: Status | null) => void;
   setDefaultProject: (project: Project | null) => void;
}

export const useCreateIssueStore = create<CreateIssueState>((set) => ({
   // Initial state
   isOpen: false,
   defaultStatus: null,
   defaultProject: null,
   defaultTeamId: null,
   defaultCycle: null,
   defaultMilestone: undefined,
   copyDraft: null,

   // Actions
   openModal: (options) => {
      if (!options) {
         set({ isOpen: true });
         return;
      }
      // Check if options is a Status object (has category and id)
      if ('id' in options && 'category' in options) {
         set({
            isOpen: true,
            defaultStatus: options as Status,
         });
         return;
      }
      const opt = options as CreateIssueOptions;
      set({
         isOpen: true,
         defaultStatus: opt.status !== undefined ? opt.status : null,
         defaultProject: opt.project !== undefined ? opt.project : null,
         defaultTeamId: opt.teamId !== undefined ? opt.teamId : null,
         defaultCycle: opt.cycle !== undefined ? opt.cycle : null,
         defaultMilestone: opt.milestone,
         copyDraft: opt.copyDraft ?? null,
      });
   },
   closeModal: () =>
      set({
         isOpen: false,
         defaultStatus: null,
         defaultProject: null,
         defaultTeamId: null,
         defaultCycle: null,
         defaultMilestone: undefined,
         copyDraft: null,
      }),
   setDefaultStatus: (status) => set({ defaultStatus: status }),
   setDefaultProject: (project) => set({ defaultProject: project }),
}));
