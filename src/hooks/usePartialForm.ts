import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  getDiffPayload,
  getDirtyFieldMap,
  isFormDirty,
  getChangedKeys,
  DiffOptions,
} from '../utils/partialUpdate';

export interface UsePartialFormOptions<T extends Record<string, any>, TResponse = any> {
  /**
   * The record identifier (e.g. employeeId, branchId, taskId).
   * Omit or pass null for newly created records.
   */
  recordId?: string | null;

  /**
   * Whether the form / modal is currently open.
   * If provided, fetch is triggered whenever `isOpen` becomes true.
   */
  isOpen?: boolean;

  /**
   * Initial or fallback values for the form.
   */
  initialValues: T;

  /**
   * Optional async function to fetch the latest record from the database.
   * Called automatically when `recordId` is present and form opens.
   */
  fetcher?: (id: string) => Promise<T | null | undefined>;

  /**
   * Async function to perform the partial update on the backend.
   * Receives only the modified fields (diff).
   */
  updater: (id: string, partialPayload: Partial<T>, originalSnapshot: T) => Promise<TResponse>;

  /**
   * Optional validator. Return a string error or object of field errors.
   */
  validate?: (values: T, dirtyFields: Partial<Record<keyof T, boolean>>) => string | null | Record<string, string> | undefined;

  /**
   * Callback fired on successful save.
   */
  onSuccess?: (response: TResponse, updatedSnapshot: T) => void;

  /**
   * Callback fired when save fails.
   */
  onError?: (error: any) => void;

  /**
   * Callback fired when save is requested but no fields have been modified.
   */
  onNoChanges?: () => void;

  /**
   * Custom options for value normalization and comparison.
   */
  diffOptions?: DiffOptions;

  /**
   * Optional transform/mapper when setting fetched data into form state.
   */
  mapFetchedData?: (data: any) => Partial<T>;
}

export interface UsePartialFormReturn<T extends Record<string, any>, TResponse = any> {
  /** Current form values */
  values: T;
  /** Set entire form values */
  setValues: React.Dispatch<React.SetStateAction<T>>;
  /** Helper to set a single field */
  setFieldValue: <K extends keyof T>(field: K, value: T[K]) => void;
  /** Snapshot of record as fetched from database */
  originalSnapshot: T;
  /** Whether any field has been modified */
  isDirty: boolean;
  /** Map of which specific fields are modified */
  dirtyFields: Partial<Record<keyof T, boolean>>;
  /** Payload containing ONLY the modified fields */
  changedPayload: Partial<T>;
  /** Array of changed keys */
  changedKeys: (keyof T)[];
  /** True while fetching fresh record from database */
  isLoading: boolean;
  /** True while submitting partial update */
  isSaving: boolean;
  /** Error message from fetching data */
  fetchError: string | null;
  /** Error message from saving data */
  saveError: string | null;
  /** Clears errors */
  clearErrors: () => void;
  /** Manually reload record from database */
  refetch: () => Promise<void>;
  /** Reset form values back to original database snapshot */
  reset: () => void;
  /** Submit handler: validates -> computes diff -> sends partial update -> updates snapshot */
  handleSubmit: (e?: React.FormEvent) => Promise<boolean>;
}

export function usePartialForm<T extends Record<string, any>, TResponse = any>({
  recordId,
  isOpen = true,
  initialValues,
  fetcher,
  updater,
  validate,
  onSuccess,
  onError,
  onNoChanges,
  diffOptions,
  mapFetchedData,
}: UsePartialFormOptions<T, TResponse>): UsePartialFormReturn<T, TResponse> {
  const [values, setValues] = useState<T>(initialValues);
  const [originalSnapshot, setOriginalSnapshot] = useState<T>(initialValues);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Active request race-condition guard
  const activeRequestIdRef = useRef<number>(0);

  // Reset or fetch when recordId or isOpen changes
  useEffect(() => {
    if (!isOpen) {
      setFetchError(null);
      setSaveError(null);
      return;
    }

    if (!recordId || recordId === 'new') {
      // New record: initialize with defaults and empty snapshot
      setValues(initialValues);
      setOriginalSnapshot(initialValues);
      setIsLoading(false);
      setFetchError(null);
      return;
    }

    if (fetcher) {
      const currentReqId = ++activeRequestIdRef.current;
      setIsLoading(true);
      setFetchError(null);

      fetcher(recordId)
        .then((data) => {
          // Guard against stale response if recordId changed in the meantime
          if (currentReqId !== activeRequestIdRef.current) return;

          if (data) {
            const mapped = mapFetchedData ? mapFetchedData(data) : data;
            const merged = { ...initialValues, ...mapped } as T;
            setValues(merged);
            setOriginalSnapshot(merged);
          } else {
            setValues(initialValues);
            setOriginalSnapshot(initialValues);
          }
        })
        .catch((err: any) => {
          if (currentReqId !== activeRequestIdRef.current) return;
          console.warn(`[usePartialForm] Failed to fetch record ${recordId}:`, err);
          setFetchError(err.message || 'Failed to load latest record from server');
          // Fall back to initialValues
          setValues(initialValues);
          setOriginalSnapshot(initialValues);
        })
        .finally(() => {
          if (currentReqId === activeRequestIdRef.current) {
            setIsLoading(false);
          }
        });
    } else {
      // No fetcher provided: initialize snapshot from current initialValues
      setValues(initialValues);
      setOriginalSnapshot(initialValues);
    }
  }, [recordId, isOpen]);

  // Compute dirty state
  const isDirty = useMemo(() => {
    return isFormDirty(values, originalSnapshot, diffOptions);
  }, [values, originalSnapshot, diffOptions]);

  const dirtyFields = useMemo(() => {
    return getDirtyFieldMap(values, originalSnapshot, diffOptions);
  }, [values, originalSnapshot, diffOptions]);

  const changedPayload = useMemo(() => {
    return getDiffPayload(values, originalSnapshot, diffOptions);
  }, [values, originalSnapshot, diffOptions]);

  const changedKeys = useMemo(() => {
    return getChangedKeys(values, originalSnapshot, diffOptions);
  }, [values, originalSnapshot, diffOptions]);

  const setFieldValue = useCallback(<K extends keyof T>(field: K, value: T[K]) => {
    setValues((prev) => ({
      ...prev,
      [field]: value,
    }));
  }, []);

  const reset = useCallback(() => {
    setValues(originalSnapshot);
    setSaveError(null);
  }, [originalSnapshot]);

  const clearErrors = useCallback(() => {
    setFetchError(null);
    setSaveError(null);
  }, []);

  const refetch = useCallback(async () => {
    if (!recordId || !fetcher) return;
    setIsLoading(true);
    setFetchError(null);
    try {
      const data = await fetcher(recordId);
      if (data) {
        const mapped = mapFetchedData ? mapFetchedData(data) : data;
        const merged = { ...values, ...mapped } as T;
        setValues(merged);
        setOriginalSnapshot(merged);
      }
    } catch (err: any) {
      setFetchError(err.message || 'Failed to reload record');
    } finally {
      setIsLoading(false);
    }
  }, [recordId, fetcher, mapFetchedData, values]);

  const handleSubmit = useCallback(
    async (e?: React.FormEvent): Promise<boolean> => {
      if (e) {
        e.preventDefault();
      }

      setSaveError(null);

      // 1. Validation check
      if (validate) {
        const validationResult = validate(values, dirtyFields);
        if (validationResult) {
          const errMsg =
            typeof validationResult === 'string'
              ? validationResult
              : Object.values(validationResult)[0] || 'Please correct the form errors.';
          setSaveError(errMsg);
          return false;
        }
      }

      // 2. Identify modified fields
      const diff = getDiffPayload(values, originalSnapshot, diffOptions);

      // If no fields modified, perform no-op save
      if (Object.keys(diff).length === 0) {
        if (onNoChanges) {
          onNoChanges();
        }
        return true;
      }

      // 3. Submit partial update to backend API
      setIsSaving(true);
      try {
        const targetId = recordId || '';
        const response = await updater(targetId, diff, originalSnapshot);

        // 4. On success: merge diff into originalSnapshot to reset dirty state
        const updatedSnapshot: T = {
          ...originalSnapshot,
          ...diff,
        };

        // If backend returned updated record, merge returned fields as authoritative
        if (response && typeof response === 'object' && (response as any).data) {
          const backendData = (response as any).data;
          const mapped = mapFetchedData ? mapFetchedData(backendData) : backendData;
          Object.assign(updatedSnapshot, mapped);
        }

        setOriginalSnapshot(updatedSnapshot);
        setValues((prev) => ({
          ...prev,
          ...updatedSnapshot,
        }));

        if (onSuccess) {
          onSuccess(response, updatedSnapshot);
        }
        return true;
      } catch (err: any) {
        console.error('[usePartialForm] Save failed:', err);
        const errMsg = err?.response?.data?.message || err?.message || 'Failed to save changes';
        setSaveError(errMsg);
        if (onError) {
          onError(err);
        }
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [
      values,
      originalSnapshot,
      diffOptions,
      validate,
      dirtyFields,
      recordId,
      updater,
      mapFetchedData,
      onSuccess,
      onNoChanges,
      onError,
    ]
  );

  return {
    values,
    setValues,
    setFieldValue,
    originalSnapshot,
    isDirty,
    dirtyFields,
    changedPayload,
    changedKeys,
    isLoading,
    isSaving,
    fetchError,
    saveError,
    clearErrors,
    refetch,
    reset,
    handleSubmit,
  };
}

