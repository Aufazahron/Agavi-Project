"use client";

import { useState, type Dispatch, type SetStateAction } from "react";

/**
 * State form yang diisi ulang dari props setiap `key` berubah (mis. dialog dibuka untuk data lain).
 * Mengikuti pola React "menyesuaikan state saat prop berubah" tanpa useEffect.
 */
export function useSyncedState<T>(compute: () => T, key: string | number | boolean | null | undefined): [T, Dispatch<SetStateAction<T>>] {
  const [state, setState] = useState(compute);
  const [prevKey, setPrevKey] = useState(key);
  if (prevKey !== key) {
    setPrevKey(key);
    setState(compute());
  }
  return [state, setState];
}
