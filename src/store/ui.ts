import { create } from 'zustand';
import type { NodeId } from '@/simulation/engine/types';

export type CameraCommand = 'overview' | 'reset' | 'zoom-in' | 'zoom-out' | 'top' | 'left' | 'right';

interface UiStore {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  selected: NodeId | null;
  hovered: NodeId | null;
  showInfo: boolean;
  showFunds: boolean;
  tourStep: number | null;
  /** Step of the classroom lesson, or null when it is closed. */
  lessonStep: number | null;
  command: { type: CameraCommand; n: number } | null;
  set: (p: Partial<Omit<UiStore, 'set' | 'select' | 'send'>>) => void;
  select: (id: NodeId | null) => void;
  send: (type: CameraCommand) => void;
}

export const useUi = create<UiStore>()((set, get) => ({
  sidebarCollapsed: false,
  mobileNavOpen: false,
  selected: null,
  hovered: null,
  showInfo: true,
  showFunds: true,
  tourStep: null,
  lessonStep: null,
  command: null,
  set: (p) => set(p),
  select: (selected) => set({ selected }),
  send: (type) => set({ command: { type, n: (get().command?.n ?? 0) + 1 } }),
}));
