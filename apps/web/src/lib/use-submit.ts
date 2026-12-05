'use client';

import { useState } from 'react';
import type { z } from 'zod';
import { ApiError } from './api-client';

export type FieldErrors = Record<string, string[] | undefined>;

/**
 * Form submission in one place. Validates with the SAME zod schema the API uses
 * (instant feedback), then calls the API and collects any errors it returns.
 */
export function useSubmit<S extends z.ZodType>(schema: S) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function submit(values: unknown, action: (data: z.output<S>) => Promise<void>) {
    setError(null);
    setFieldErrors({});
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      const errors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        (errors[String(issue.path[0])] ??= []).push(issue.message);
      }
      setFieldErrors(errors);
      return;
    }
    setPending(true);
    try {
      // Send what the user typed; the API validates and cleans it again.
      await action(values as z.output<S>);
    } catch (err) {
      setError(
        err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN_ERROR', 'Something went wrong'),
      );
    } finally {
      setPending(false);
    }
  }

  return { submit, pending, error, fieldErrors };
}

export const formValues = (form: HTMLFormElement) => Object.fromEntries(new FormData(form));
