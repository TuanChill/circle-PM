export interface IssueSelectionState {
   selectedIds: string[];
   anchorId: string | null;
   rangeIds: string[];
}

export const initialIssueSelectionState: IssueSelectionState = {
   selectedIds: [],
   anchorId: null,
   rangeIds: [],
};

export type IssueSelectionAction =
   | { type: 'toggle'; issueId: string; orderedIds: string[] }
   | { type: 'extend-range'; issueId: string; orderedIds: string[]; fromId?: string }
   | { type: 'select-all'; issueIds: string[] }
   | { type: 'retain-visible'; issueIds: string[] }
   | { type: 'clear' };

export function getIssueSelectionRange(
   orderedIds: string[],
   anchorId: string | null,
   targetId: string
): string[] {
   if (!anchorId) return [];

   const anchorIndex = orderedIds.indexOf(anchorId);
   const targetIndex = orderedIds.indexOf(targetId);
   if (anchorIndex < 0 || targetIndex < 0) return [];

   const start = Math.min(anchorIndex, targetIndex);
   const end = Math.max(anchorIndex, targetIndex);
   return orderedIds.slice(start, end + 1);
}

/** Move the highlighted issue in a flattened list or board without wrapping. */
export function getNextIssueFocusId(
   orderedIds: string[],
   focusedId: string | null,
   direction: 'up' | 'down'
): string | null {
   if (orderedIds.length === 0) return null;

   const focusedIndex = focusedId === null ? -1 : orderedIds.indexOf(focusedId);
   if (focusedIndex < 0) {
      return direction === 'down' ? orderedIds[0] : orderedIds[orderedIds.length - 1];
   }

   const nextIndex = focusedIndex + (direction === 'down' ? 1 : -1);
   return orderedIds[nextIndex] ?? null;
}

export function issueSelectionReducer(
   state: IssueSelectionState,
   action: IssueSelectionAction
): IssueSelectionState {
   switch (action.type) {
      case 'toggle': {
         if (!action.orderedIds.includes(action.issueId)) return state;
         if (state.selectedIds.includes(action.issueId)) {
            return {
               selectedIds: state.selectedIds.filter((id) => id !== action.issueId),
               anchorId: state.anchorId === action.issueId ? null : state.anchorId,
               rangeIds: state.rangeIds.filter((id) => id !== action.issueId),
            };
         }
         return {
            selectedIds: [...state.selectedIds, action.issueId],
            anchorId: action.issueId,
            rangeIds: [],
         };
      }
      case 'extend-range': {
         const anchorId = state.anchorId ?? action.fromId ?? null;
         const range = getIssueSelectionRange(action.orderedIds, anchorId, action.issueId);
         if (range.length === 0) return state;
         const independentSelection = state.selectedIds.filter(
            (id) => !state.rangeIds.includes(id)
         );
         const selectedIds = new Set([...independentSelection, ...range]);
         return {
            selectedIds: action.orderedIds.filter((id) => selectedIds.has(id)),
            anchorId,
            rangeIds: range,
         };
      }
      case 'select-all': {
         const issueIds = [...new Set(action.issueIds)];
         return {
            selectedIds: issueIds,
            anchorId: issueIds[0] ?? null,
            rangeIds: [],
         };
      }
      case 'retain-visible': {
         const visibleIds = new Set(action.issueIds);
         const selectedIds = state.selectedIds.filter((id) => visibleIds.has(id));
         const rangeIds = state.rangeIds.filter((id) => visibleIds.has(id));
         const anchorId = state.anchorId && visibleIds.has(state.anchorId) ? state.anchorId : null;
         const selectionUnchanged =
            selectedIds.length === state.selectedIds.length &&
            selectedIds.every((id, index) => id === state.selectedIds[index]) &&
            rangeIds.length === state.rangeIds.length &&
            rangeIds.every((id, index) => id === state.rangeIds[index]) &&
            anchorId === state.anchorId;
         return selectionUnchanged ? state : { selectedIds, anchorId, rangeIds };
      }
      case 'clear':
         return initialIssueSelectionState;
   }
}
