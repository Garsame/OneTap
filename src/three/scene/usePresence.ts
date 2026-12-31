import { useEffect, useState } from 'react';

/** Keeps removed items for a moment, so they can leave instead of vanishing. */
export function usePresence<T extends { id: string }>(items: T[], ms: number): { item: T; present: boolean }[] {
  const [shown, setShown] = useState(items);
  if (shown !== items) {
    const now = new Set(items.map((i) => i.id));
    const leaving = shown.filter((i) => !now.has(i.id));
    if (!leaving.length) setShown(items);
  }
  useEffect(() => {
    if (shown === items) return;
    const t = setTimeout(() => setShown(items), ms);
    return () => clearTimeout(t);
  }, [shown, items, ms]);
  const now = new Set(items.map((i) => i.id));
  return [...items.map((item) => ({ item, present: true })), ...shown.filter((i) => !now.has(i.id)).map((item) => ({ item, present: false }))];
}
