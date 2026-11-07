import type { z } from "zod";

// What every Server Action returns. `error` and fieldErrors values are keys under `errors.*` in the messages.
export type Result<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const ok = <T = undefined>(data?: T): Result<T> => ({ ok: true, data: data as T });

export const fail = (error: string, field?: string): Result<never> => ({
  ok: false,
  error,
  fieldErrors: field ? { [field]: error } : undefined,
});

export function invalid(error: z.ZodError): Result<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) fieldErrors[issue.path.join(".")] ??= issue.message;
  return { ok: false, error: "invalid", fieldErrors };
}
