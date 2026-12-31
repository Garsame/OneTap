import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { type Criterion, PRIORITIES, type Rating, type Ratings, RATINGS, type Weights } from '@/data/models';
import type { ModelId } from '@/features/business-model/model';

interface CompareStore {
  ratings: Ratings;
  weights: Weights;
  setRating: (m: ModelId, c: Criterion, r: Rating) => void;
  setWeight: (c: Criterion, w: number) => void;
  setWeights: (w: Weights) => void;
  reset: () => void;
}
export const useCompare = create<CompareStore>()(
  persist(
    (set, get) => ({
      ratings: RATINGS, weights: PRIORITIES[0].weights,
      setRating: (m, c, r) => set({ ratings: { ...get().ratings, [m]: { ...get().ratings[m], [c]: r } } }),
      setWeight: (c, w) => set({ weights: { ...get().weights, [c]: w } }),
      setWeights: (weights) => set({ weights }),
      reset: () => set({ ratings: RATINGS, weights: PRIORITIES[0].weights }),
    }),
    { name: 'onetap-compare', version: 1 },
  ),
);
