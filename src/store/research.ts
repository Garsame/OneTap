import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type QuestionStatus = 'open' | 'asked' | 'answered';
export const QUESTION_STATUS: Record<QuestionStatus, string> = { open: 'Not asked yet', asked: 'Asked, waiting', answered: 'Answered' };
interface ResearchStore {
  status: Record<string, QuestionStatus>;
  notes: Record<string, string>;
  setStatus: (id: string, s: QuestionStatus) => void;
  setNote: (id: string, n: string) => void;
}
/** The person's own progress on the open questions. Stays in this browser. */
export const useResearch = create<ResearchStore>()(
  persist(
    (set, get) => ({
      status: {}, notes: {},
      setStatus: (id, s) => set({ status: { ...get().status, [id]: s } }),
      setNote: (id, n) => set({ notes: { ...get().notes, [id]: n } }),
    }),
    { name: 'onetap-research', version: 1 },
  ),
);
