import { useState, useEffect } from 'react';

/**
 * useDebounce hook
 * Debounces a value by specified delay (default 300ms).
 * Prevents firing API requests on every keystroke.
 */
export function useDebounce<T>(value: T, delay = 350): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);

  return debouncedValue;
}

