import { useCallback, useEffect, useRef } from 'react';

const FAST_MODE_KEY = 'editai_fast_mode_v1';

export function detectDefaultFastMode(): boolean {
  try {
    const saved = localStorage.getItem(FAST_MODE_KEY);
    if (saved === 'true') return true;
    if (saved === 'false') return false;
  } catch {
    // Ignore storage access errors
  }

  if (typeof window === 'undefined') return false;
  const isSmallScreen = window.innerWidth < 900;
  const isTouchDevice =
    'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const isLowRam = typeof mem === 'number' && mem <= 4;
  return isSmallScreen || isTouchDevice || isLowRam;
}

export function saveFastModePreference(enabled: boolean) {
  try {
    localStorage.setItem(FAST_MODE_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Wraps any high-frequency callback (slider drag, timeline scrub, canvas drag)
 * so updates are batched and invoked at most once per animation frame (~16ms).
 */
export function useRafThrottledCallback<T extends unknown[]>(
  callback: (...args: T) => void
): {
  throttled: (...args: T) => void;
  flush: () => void;
  cancel: () => void;
} {
  const cbRef = useRef(callback);
  cbRef.current = callback;

  const rafIdRef = useRef<number | null>(null);
  const latestArgsRef = useRef<T | null>(null);

  const cancel = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    latestArgsRef.current = null;
  }, []);

  const flush = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (latestArgsRef.current !== null) {
      const args = latestArgsRef.current;
      latestArgsRef.current = null;
      cbRef.current(...args);
    }
  }, []);

  const throttled = useCallback((...args: T) => {
    latestArgsRef.current = args;
    if (rafIdRef.current === null) {
      rafIdRef.current = requestAnimationFrame(() => {
        rafIdRef.current = null;
        if (latestArgsRef.current !== null) {
          const pending = latestArgsRef.current;
          latestArgsRef.current = null;
          cbRef.current(...pending);
        }
      });
    }
  }, []);

  useEffect(() => cancel, [cancel]);

  return { throttled, flush, cancel };
}
