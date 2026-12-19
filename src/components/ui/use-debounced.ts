// Runs a callback only after the calls stop for `ms` milliseconds (typing, dragging a slider).
import { useCallback, useEffect, useRef } from "react";

export function useDebouncedCallback<A extends unknown[]>(callback: (...args: A) => void, ms: number) {
  const latest = useRef(callback);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    latest.current = callback;
  }, [callback]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const run = useCallback((...args: A) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => latest.current(...args), ms);
  }, [ms]);
  const cancel = useCallback(() => clearTimeout(timer.current), []);
  return { run, cancel };
}
