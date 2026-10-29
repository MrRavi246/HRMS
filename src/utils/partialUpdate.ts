/**
 * Utility for deep comparison, value normalization, and partial diff generation.
 * Used across the system for reliable dirty-field tracking and sending partial update payloads.
 */

export interface DiffOptions {
  /**
   * Keys to completely ignore during diff calculation (e.g. local UI state or read-only IDs).
   */
  ignoreKeys?: string[];

  /**
   * Whether to treat empty strings ('') and null/undefined as equivalent for optional text fields.
   * Default: false (strict comparison).
   */
  normalizeEmptyStrings?: boolean;

  /**
   * Whether to trim strings before comparison.
   * Default: true.
   */
  trimStrings?: boolean;

  /**
   * Whether to parse and compare date strings/objects by their timestamps.
   * Default: true.
   */
  compareDates?: boolean;
}

/**
 * Checks if a value is a plain object (not null, not Date, not Array).
 */
export function isPlainObject(val: unknown): val is Record<string, any> {
  return typeof val === 'object' && val !== null && !Array.isArray(val) && !(val instanceof Date);
}

/**
 * Normalizes date representations (Date instance, ISO string, YYYY-MM-DD) into a timestamp or null.
 */
function tryGetDateTimestamp(val: unknown): number | null {
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val.getTime();
  }
  if (typeof val === 'string' && val.length >= 8) {
    // Check if it matches ISO or YYYY-MM-DD pattern
    const isDateLike = /^\d{4}-\d{2}-\d{2}/.test(val);
    if (isDateLike) {
      // If YYYY-MM-DD only, normalize to date at midnight UTC
      const datePart = val.split('T')[0];
      const parsed = new Date(datePart + 'T00:00:00Z');
      return isNaN(parsed.getTime()) ? null : parsed.getTime();
    }
  }
  return null;
}

/**
 * Deep equality check with semantic normalization.
 */
export function isEqualNormalized(a: unknown, b: unknown, options: DiffOptions = {}): boolean {
  const {
    normalizeEmptyStrings = false,
    trimStrings = true,
    compareDates = true,
  } = options;

  // 1. Identical reference
  if (a === b) return true;

  // 2. Both null or undefined
  if ((a === null || a === undefined) && (b === null || b === undefined)) {
    return true;
  }

  // 3. Optional empty string normalization ('' equals null / undefined)
  if (normalizeEmptyStrings) {
    const isAEmpty = a === null || a === undefined || a === '';
    const isBEmpty = b === null || b === undefined || b === '';
    if (isAEmpty && isBEmpty) return true;
  }

  // If one is null/undefined and the other isn't, they are different
  if (a === null || a === undefined || b === null || b === undefined) {
    return false;
  }

  // 4. Date comparison
  if (compareDates) {
    const timeA = tryGetDateTimestamp(a);
    const timeB = tryGetDateTimestamp(b);
    if (timeA !== null && timeB !== null) {
      return timeA === timeB;
    }
  }

  // 5. String comparison with optional trimming
  if (typeof a === 'string' && typeof b === 'string') {
    const strA = trimStrings ? a.trim() : a;
    const strB = trimStrings ? b.trim() : b;
    return strA === strB;
  }

  // 6. Number comparison
  if (typeof a === 'number' && typeof b === 'number') {
    if (isNaN(a) && isNaN(b)) return true;
    return a === b;
  }

  // 7. Boolean comparison
  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return a === b;
  }

  // 8. Array comparison
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!isEqualNormalized(a[i], b[i], options)) {
        return false;
      }
    }
    return true;
  }

  // 9. Plain object comparison
  if (isPlainObject(a) && isPlainObject(b)) {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);

    const allKeys = Array.from(new Set([...keysA, ...keysB]));
    for (const key of allKeys) {
      if (options.ignoreKeys && options.ignoreKeys.includes(key)) {
        continue;
      }
      if (!isEqualNormalized(a[key], b[key], options)) {
        return false;
      }
    }
    return true;
  }

  return false;
}

/**
 * Computes a partial payload containing ONLY the fields in `current` that differ from `original`.
 * If a field was changed and then restored to its original value, it will be excluded.
 */
export function getDiffPayload<T extends Record<string, any>>(
  current: T,
  original: T,
  options: DiffOptions = {}
): Partial<T> {
  const diff: Partial<T> = {};
  const ignoreSet = new Set(options.ignoreKeys || []);

  const keys = Object.keys(current);
  for (const key of keys) {
    if (ignoreSet.has(key)) continue;

    const currentVal = current[key];
    const originalVal = original ? original[key] : undefined;

    if (!isEqualNormalized(currentVal, originalVal, options)) {
      diff[key as keyof T] = currentVal;
    }
  }

  return diff;
}

/**
 * Returns a map of field names to boolean indicating whether each field has been modified.
 */
export function getDirtyFieldMap<T extends Record<string, any>>(
  current: T,
  original: T,
  options: DiffOptions = {}
): Partial<Record<keyof T, boolean>> {
  const dirtyMap: Partial<Record<keyof T, boolean>> = {};
  const ignoreSet = new Set(options.ignoreKeys || []);

  for (const key of Object.keys(current)) {
    if (ignoreSet.has(key)) continue;

    const currentVal = current[key];
    const originalVal = original ? original[key] : undefined;

    if (!isEqualNormalized(currentVal, originalVal, options)) {
      dirtyMap[key as keyof T] = true;
    }
  }

  return dirtyMap;
}

/**
 * Checks if current values have any modifications compared to the original snapshot.
 */
export function isFormDirty<T extends Record<string, any>>(
  current: T,
  original: T,
  options: DiffOptions = {}
): boolean {
  const diff = getDiffPayload(current, original, options);
  return Object.keys(diff).length > 0;
}

/**
 * Returns an array of keys that have changed between current and original.
 */
export function getChangedKeys<T extends Record<string, any>>(
  current: T,
  original: T,
  options: DiffOptions = {}
): (keyof T)[] {
  const diff = getDiffPayload(current, original, options);
  return Object.keys(diff) as (keyof T)[];
}

