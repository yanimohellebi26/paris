import { useEffect, useState } from "react";

/** A note the visitor wrote. It never leaves their browser. */
export interface Note {
  id: number;
  barId: number;
  rating: number;
  comment: string;
  date: string;
}

function read<T>(key: string): T[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

/** List kept in localStorage; still works, without memory, when storage is blocked. */
export function useStoredList<T>(key: string) {
  const [list, setList] = useState<T[]>(() => read<T>(key));
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch {
      // storage blocked or full: the list lives until the page is closed
    }
  }, [key, list]);
  return [list, setList] as const;
}
