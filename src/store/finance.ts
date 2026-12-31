import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { type Inputs, MODEL_DEFAULTS, type ModelId } from '@/features/business-model/model';

interface FinanceStore {
  model: ModelId;
  inputs: Record<ModelId, Inputs>;
  setModel: (m: ModelId) => void;
  setInput: (m: ModelId, p: Partial<Inputs>) => void;
  restore: (m: ModelId) => void;
}
/** One set of assumptions per operating model, shared by every section that shows money. */
export const useFinance = create<FinanceStore>()(
  persist(
    (set, get) => ({
      model: 'partner',
      inputs: MODEL_DEFAULTS,
      setModel: (model) => set({ model }),
      setInput: (m, p) => set({ inputs: { ...get().inputs, [m]: { ...get().inputs[m], ...p } } }),
      restore: (m) => set({ inputs: { ...get().inputs, [m]: MODEL_DEFAULTS[m] } }),
    }),
    { name: 'onetap-finance', version: 1 },
  ),
);
